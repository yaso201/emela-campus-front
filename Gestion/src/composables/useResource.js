/**
 * useResource — les cinq états, une fois pour toutes.
 *
 * Dans une maquette un état est un dessin ; ici c'est une branche, et c'est la
 * seule branche : vide · chargement · erreur · refus de droit · succès partiel.
 * Aucune vue ne réécrit ce try/catch.
 *
 * ⚠ RÈGLE 5, PORTÉE ICI ET NULLE PART AILLEURS. Un refus de droit ne devient
 * jamais l'état d'erreur d'une vue : il alimente `denial`, et la coquille rend
 * le refus expliqué à la place de la page. Une vue qui oublierait d'y penser
 * l'affiche quand même — c'est tout l'intérêt de le porter dans la couche
 * d'appel plutôt que dans trente écrans.
 */
import { computed, getCurrentScope, onScopeDispose, ref, shallowReactive, shallowRef } from 'vue';
import { isDenied } from '../api/client.js';

/**
 * Le refus courant, partagé. Effacé par la coquille au changement de route —
 * SAUF s'il vient du BOOTSTRAP (session/contexte, stabilisation §6) : ce
 * refus-là n'appartient à aucune page, il appartient à la session ; changer
 * d'écran ne recharge pas le contexte, l'effacer rendait un squelette
 * perpétuel sur les écrans dont le chargement attend `params`.
 */
export const denial = shallowRef(null);
export function clearDenial() {
  if (denial.value && denial.value.globalDenial) return;
  denial.value = null;
}

/**
 * MANDAT-24 (E2, D-GESTION-CONTEXTE-ILLISIBLE-01) : un contexte qui n'a pas pu être lu SE DIT, sur le patron de
 * `denial`. Un échec est `{ title, phrase, retry }` ; la phrase est rédigée par celui qui le pose, jamais tirée d'un
 * message technique.
 *   - `contextFailure` : l'année et le semestre (`useAcademicContext`). Il appartient à la SESSION : il reste jusqu'à
 *     la reprise réussie, quel que soit l'écran.
 *   - `scopeFailure` : la liste des filières (`useProgramScope`). Il appartient à la PAGE : le routeur l'efface au
 *     changement de route (`router.afterEach`), et la page suivante relit la liste.
 * Une ressource JAMAIS CHARGÉE (son `load()` n'a pas été appelé, ou a été court-circuité) rend, tant qu'un échec est
 * posé, l'état `error` avec la phrase de l'échec : l'écran qui attend ses paramètres le dit, au lieu d'un squelette
 * perpétuel. Quand l'échec se lève, elle repasse au squelette, et les vues qui observent `params` relisent.
 */
export const contextFailure = shallowRef(null);
export const scopeFailure = shallowRef(null);
export function clearScopeFailure() {
  scopeFailure.value = null;
}
const failure = () => contextFailure.value || scopeFailure.value;

// Les clés que chaque échec laisse vides : `load(params)` qui les porte VIDES, pendant l'échec, n'appelle pas l'API.
function waitsForFailedContext(params) {
  const keys = [
    ...(contextFailure.value ? ['academic_year', 'term'] : []),
    ...(scopeFailure.value ? ['program'] : []),
  ];
  return keys.some((k) => params && Object.prototype.hasOwnProperty.call(params, k)
    && (params[k] === null || params[k] === undefined || params[k] === ''));
}

/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : l'écran montre-t-il ce que l'acte viserait ? `tenus` sont les paramètres
 * de la donnée affichée (`dataParams` d'une ressource), `attendus` ceux que l'acte enverrait (le contexte, la filière,
 * l'objet choisi). Vrai seulement si chaque clé attendue est renseignée et égale à celle de la donnée : aucun acte sans
 * contexte, aucun acte sur une donnée d'une autre année, d'une autre filière ou d'un autre objet. C'est le patron
 * `detailCorrespond` de `RepartitionValidationView`, rendu commun.
 */
export function memeContexte(tenus, attendus) {
  if (!tenus || !attendus || !Object.keys(attendus).length) return false;
  const vide = (v) => v === null || v === undefined || v === '';
  return Object.keys(attendus).every((k) => !vide(attendus[k]) && tenus[k] === attendus[k]);
}

/**
 * MANDAT-33 (lot E, D-FRONT-RECHARGE-SQUELETTE-01) : l'empreinte des paramètres d'un chargement. Les clés sont triées
 * à toute profondeur (une relecture qui écrit ses filtres dans un autre ordre vise le même objet) ; l'ordre d'un
 * tableau compte, une clé de plus ou de moins fait un autre objet, `null` n'est pas l'absence. Comme en JSON (c'est ce
 * qui part au serveur), une clé à `undefined` vaut l'absence, et un objet qui n'est pas simple (`Date`, `Map`) ne se
 * distingue pas : les paramètres de la gestion sont des chaînes, des nombres, `null`, des tableaux et des objets simples.
 */
function fingerprint(params) {
  const norm = (v) => {
    if (Array.isArray(v)) return v.map(norm);
    if (v && typeof v === 'object') {
      return Object.keys(v).sort().reduce((o, k) => { o[k] = norm(v[k]); return o; }, {});
    }
    return v;
  };
  return JSON.stringify(norm(params ?? {}));
}

/**
 * S1 — MANDAT-39 (D-GESTION-RELECTURE-MUETTE-01) : une relecture qui GARDE l'écran court-elle, où que ce soit ? La coquille
 * le dit, une fois pour toutes. Un écran quitté ne compte plus.
 */
const enRelecture = shallowReactive(new Set());
export const relectureEnCours = computed(() => enRelecture.size > 0);

export function useResource(loader, options = {}) {
  const {
    isEmpty = (data) => !data || (Array.isArray(data.items) && data.items.length === 0),
    expectedCount = null,
    label = 'lignes',
    // MANDAT-14 (lot 7 bis, régression R-1) : un PANNEAU secondaire d'une page garde son refus pour lui — la page qui
    // l'accueille reste lisible. Sans cette option, un refus remonte à la coquille, qui remplace la page entière.
    localDenial = false,
  } = options;

  const own = ref('loading');            // loading | ready | empty | error | denied
  const data = shallowRef(null);
  // MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : les paramètres de la donnée TENUE, posés au succès seulement. `data`
  // n'est jamais vidé (une relecture, ou une relecture en échec, laisse l'ancienne donnée) : c'est `dataParams` qui dit
  // de quelle année, de quelle filière, de quel objet elle est. Lu par `memeContexte`.
  const dataParams = shallowRef(null);
  // MANDAT-33 (lot E) : l'empreinte des paramètres de la donnée tenue, et le drapeau d'une relecture qui GARDE l'écran.
  let heldKey = null;
  const refreshing = ref(false);
  let quittee = false;
  function garder(oui) {
    refreshing.value = oui;
    if (oui && !quittee) enRelecture.add(refreshing); else enRelecture.delete(refreshing);
  }
  if (getCurrentScope()) onScopeDispose(() => { quittee = true; enRelecture.delete(refreshing); });
  const ownError = shallowRef(null);
  const partial = ref('');               // succès partiel : rédigé serveur
  // MANDAT-24 (E2) : `load()` a-t-il été appelé (et non court-circuité) ? Une ressource jamais chargée rend l'échec
  // du contexte tant qu'il est posé ; une ressource déjà chargée garde son état. `state` et `error` sont lus, jamais
  // écrits, par les vues : ils deviennent calculés.
  const called = ref(false);
  const state = computed(() => (!called.value && failure() ? 'error' : own.value));
  const error = computed(() => (!called.value && failure()
    ? { message: failure().phrase, code: 'context' }
    : ownError.value));
  const expected = ref(expectedCount);
  // D-FRONT-REPONSE-PERIMEE-01 (MANDAT-12, course O-5) : chaque chargement
  // porte son numéro ; une réponse — succès OU échec — dont le chargement a été
  // dépassé par un plus récent est IGNORÉE. Sans cette garde, la dernière
  // réponse ARRIVÉE gagnait : une demande lancée sans filtre, revenue après la
  // bonne, réécrivait l'écran (6 groupes au lieu de 0, deux boutons de trop).
  let latest = 0;
  // MANDAT-33 (lot E, G4 constat 1) : la promesse du chargement le plus récent. Un chargement dépassé ne rend la sienne
  // qu'une fois le plus récent fini : qui attend une relecture (`useActe.jouer`) attend que l'écran soit relu. Sans
  // cela, la relecture d'un acte, dépassée par un chargement aux mêmes paramètres (l'étudiant déjà choisi recliqué, un
  // filtre « Toutes » sans filtre posé), rendait sa promesse dès sa propre réponse, ignorée : le drapeau retombait sur
  // l'écran gardé d'avant l'acte, et le bouton de l'acte joué se rallumait.
  let enCours = null;

  async function load(params = {}) {
    const p = charger(params);
    enCours = p;
    let attendu = p;
    await attendu;
    while (enCours !== attendu) {
      attendu = enCours;
      await attendu;
    }
  }

  // `charger` ne rejette jamais : l'échec et le refus deviennent des états.
  async function charger(params) {
    const seq = ++latest;
    // MANDAT-24 (E2) : le court-circuit. Pendant un échec du contexte, un chargement dont les clés du contexte sont
    // présentes et VIDES n'appelle pas l'API (il échouerait, ou lirait sans contexte) : il compte comme jamais appelé,
    // et l'écran dit l'échec. Il couvre le « Réessayer » d'une vue et les observateurs qui partent sans contexte.
    if (waitsForFailedContext(params)) {
      called.value = false;
      own.value = 'loading';
      garder(false);
      ownError.value = null;
      partial.value = '';
      return;
    }
    called.value = true;
    // MANDAT-33 (lot E, D-FRONT-RECHARGE-SQUELETTE-01 ; VERDICT-MANDAT-33-PC1 Q-33-7 (a), qui lève
    // VERDICT-MANDAT-24-STOP-E3, et VERDICT-MANDAT-33-STOP-E) : une relecture AUX MÊMES PARAMÈTRES que la donnée tenue,
    // depuis un écran rendu (`ready` ou `empty`), GARDE l'écran : l'état, la donnée et le succès partiel restent, et
    // `refreshing` le dit le temps de la relecture. Tout le reste repasse au squelette : d'autres paramètres (jamais
    // l'année A sous le contexte B), un premier chargement, une relecture après une erreur ou un refus.
    // Ce qui rend ce choix sûr : les gardes du back sont fermées (un second avertissement, un transfert en double), et
    // chaque acte de la gestion tient son drapeau JUSQU'À LA FIN de sa relecture (`useActe.jouer`) : le bouton d'un acte
    // déjà joué, resté à l'écran pendant la relecture, est inactif. Contrats : tests/l4i-relecture.mjs, tests/leg-acte.mjs.
    const key = fingerprint(params);
    const keep = (own.value === 'ready' || own.value === 'empty') && heldKey === key;
    garder(keep);
    if (!keep) {
      own.value = 'loading';
      partial.value = '';
    }
    ownError.value = null;
    try {
      const result = await loader(params);
      if (seq !== latest) return;      // réponse périmée : un chargement plus récent fait foi
      data.value = result;
      dataParams.value = { ...params };
      heldKey = key;
      // Le décompte avant chargement : « 100 étudiants » annoncé séparément.
      if (result && result.count != null) expected.value = result.count;
      // Succès partiel : le serveur dit ce qui est passé et ce qui ne l'est pas (et rien, s'il ne dit rien).
      partial.value = (result && result.partial_message) || '';
      own.value = isEmpty(result) ? 'empty' : 'ready';
      garder(false);
    } catch (err) {
      if (seq !== latest) return;      // l'échec d'un chargement dépassé n'efface pas le récent
      garder(false);
      partial.value = '';
      if (isDenied(err)) {
        // Règle 5 — la coquille prend la suite (sauf refus local). MANDAT-33 (D-GESTION-CONTEXTE-REFUS-SESSION-01) : un
        // refus de PAGE ne remplace jamais un refus GLOBAL (session, contexte) ; avant, il le remplaçait, la coquille
        // l'effaçait au changement de route, et le refus global ne se disait plus.
        if (!localDenial && !denial.value?.globalDenial) denial.value = err;
        own.value = 'denied';
      } else {
        ownError.value = err;
        own.value = 'error';
      }
    }
  }

  return { state, data, dataParams, refreshing, error, partial, expected, label, load };
}

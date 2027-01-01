/**
 * Contexte académique — année et semestre, permanents, hérités par toute vue.
 * Persistés dans l'URL (partageable, et survit au rechargement) ; les vues les
 * lisent, elles ne les stockent pas.
 *
 * La filière n'est PAS un contexte : c'est un filtre d'écran (lot 1 §1).
 */
import { computed, readonly, ref, shallowRef } from 'vue';
import { academicContext } from '../api/session.js';
import { isDenied } from '../api/client.js';
import { contextFailure, denial } from './useResource.js';

/**
 * MANDAT-24 (E2) : la phrase d'un contexte illisible, rédigée ICI d'après le statut, jamais d'après `err.message` —
 * `client.js` laisse passer le `TypeError` anglais du navigateur (« Failed to fetch ») et l'`exception` Python.
 */
export function contextFailurePhrase(err) {
  const status = Number(err?.status) || 0;
  if (!status) return 'Le serveur ne répond pas : vérifiez votre connexion, puis réessayez.';
  if (status >= 500) return 'Le serveur n’a pas pu lire l’année et le semestre en cours : réessayez dans un instant.';
  return 'L’année et le semestre en cours n’ont pas pu être lus : réessayez.';
}

const years = shallowRef([]);
const terms = shallowRef([]);
const note = ref('');
const yearId = ref(null);
const termId = ref(null);
const ready = ref(false);
const candidates = shallowRef([]);
// MANDAT-24 (E2) : le contexte a été REFUSÉ (la coquille dit le refus) : le bandeau ne montre plus de squelette.
const denied = ref(false);

// Le semestre courant que le serveur a rendu (`current.term`) : celui de l'année courante.
let courant = null;

let started = null;

/** Les semestres d'une année. Un semestre sans année (le simulacre) vaut pour toutes. */
export const semestresDe = (tous, annee) => (tous || []).filter((t) => !t.academic_year || t.academic_year === annee);

/**
 * D-GESTION-SEMESTRE-AUTRE-ANNEE-01 : le semestre à prendre pour une année, ou `null` s'il faut le choisir. Il est
 * toujours DE cette année : celui demandé (l'adresse), sinon le semestre courant, sinon le seul qui couvre aujourd'hui,
 * sinon le seul de l'année. Jamais « le premier de la liste ».
 */
export function semestreParDefaut({ terms: tous, annee, demande = null, courant: enCours = null, candidats = [] }) {
  const ids = semestresDe(tous, annee).map((t) => t.id);
  for (const id of [demande, enCours]) if (id && ids.includes(id)) return id;
  const possibles = candidats.filter((id) => ids.includes(id));
  if (possibles.length) return possibles.length === 1 ? possibles[0] : null;
  return ids.length === 1 ? ids[0] : null;
}

function fromUrl() {
  const q = new URLSearchParams(location.search);
  return { year: q.get('year'), term: q.get('term') };
}
function toUrl() {
  const url = new URL(location.href);
  if (yearId.value) url.searchParams.set('year', yearId.value);
  if (termId.value) url.searchParams.set('term', termId.value); else url.searchParams.delete('term');
  history.replaceState(null, '', url);
}

async function load() {
  if (started) return started;
  started = (async () => {
    /**
     * ⚠️ RÈGLE 5, AUSSI POUR LE CONTEXTE (stabilisation §6). Un refus GLOBAL
     * refusait aussi cet appel : la promesse rejetait sans être captée, les
     * écrans dont le chargement attend `params` (/planning, /groupes) ne
     * partaient jamais — squelette perpétuel, qui laisse croire que ça charge.
     * Le refus alimente `denial` : la coquille rend le refus EXPLIQUÉ à la
     * place de la page, comme pour toute ressource (useResource).
     */
    let ctx;
    try {
      ctx = await academicContext();
    } catch (err) {
      started = null;
      if (isDenied(err)) { err.globalDenial = true; denial.value = err; denied.value = true; return; }
      // MANDAT-24 (E2, D-GESTION-CONTEXTE-ILLISIBLE-01) : un échec qui n'est pas un refus SE DIT — le bandeau et
      // l'écran qui attend ses paramètres le disent (`contextFailure`) — et ne se relance plus : `load()` ne rejette
      // plus (avant : une promesse rejetée sans être captée, et un squelette perpétuel). L'échec reste jusqu'à la
      // reprise réussie (`retry`).
      contextFailure.value = { title: 'Contexte illisible', phrase: contextFailurePhrase(err), retry };
      return;
    }
    contextFailure.value = null;
    denied.value = false;
    years.value = ctx.years || [];
    terms.value = ctx.terms || [];
    note.value = ctx.note || '';
    const url = fromUrl();
    candidates.value = ctx.candidates || [];
    yearId.value = url.year || ctx.current?.year || years.value[0]?.id || null;
    // MANDAT-12 (D-CONTEXTE-SEMESTRE-DEFAUT-01, Q8 b) : quand le serveur rend plusieurs candidats sans
    // semestre courant, AUCUN n'est pris par défaut — ni le premier de la liste, ni le premier candidat.
    courant = ctx.current?.term || null;
    termId.value = semestreParDefaut({ terms: terms.value, annee: yearId.value, demande: url.term, courant,
      candidats: candidates.value });
    toUrl();
    ready.value = true;
  })();
  return started;
}

/**
 * S2 — MANDAT-41, lot 31 : une année ouverte, un semestre ajouté, l'année courante changée. Le bandeau ne les montrait qu'au rechargement de la
 * page. Le choix déjà fait ne bouge pas ; une lecture en échec laisse le bandeau tel quel.
 */
async function relire() {
  if (!ready.value) return;   // rien n'a encore été lu : `load()` s'en charge
  let ctx;
  try { ctx = await academicContext(); } catch { return; }
  years.value = ctx.years || [];
  terms.value = ctx.terms || [];
  note.value = ctx.note || '';
  candidates.value = ctx.candidates || [];
  courant = ctx.current?.term || null;
  if (!yearId.value) yearId.value = ctx.current?.year || years.value[0]?.id || null;   // la toute première année d'un site neuf
  if (!termId.value) termId.value = semestreParDefaut({ terms: terms.value, annee: yearId.value, courant, candidats: candidates.value });
  toUrl();
}

/** MANDAT-24 (E2) : relit le contexte après un échec ; l'échec reste posé jusqu'à la reprise réussie. */
function retry() {
  return load();
}

/**
 * MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : la coquille ne rend la vue qu'une fois la session ET le contexte
 * RÉGLÉS — lus, en échec dit, ou refusés. Avant, la vue était montée avant que la coquille ait lu l'un ou l'autre : son
 * premier `onMounted` voyait `params` vides, `can()` faux et la portée du RF absente, et partait sans année ou sans
 * filière. Fonction pure : la coquille lui passe ses drapeaux.
 */
export function coquilleReglee({ sessionPrete, sessionEchec, contextePret, contexteEchec, contexteRefuse }) {
  return Boolean((sessionPrete || sessionEchec) && (contextePret || contexteEchec || contexteRefuse));
}

/**
 * MANDAT-33 (relecture du lot A) : la phrase d'une session qui n'a pas pu s'ouvrir, rédigée d'après le statut, jamais
 * d'après le message technique (même règle que `contextFailurePhrase`). Un refus n'en passe pas par là : il se dit par
 * le refus expliqué de la coquille.
 */
export function sessionFailurePhrase(err) {
  const status = Number(err?.status) || 0;
  if (!status) return 'Le serveur ne répond pas : votre session n’a pas pu être ouverte. Vérifiez votre connexion, puis réessayez.';
  if (status >= 500) return 'Le serveur n’a pas pu ouvrir votre session : réessayez dans un instant.';
  return 'Votre session n’a pas pu être ouverte : réessayez.';
}

/**
 * MANDAT-33 (D-GESTION-CONTEXTE-REFUS-SESSION-01) : après un refus GLOBAL au démarrage (session ou contexte refusés :
 * une session absente ou expirée à l'ouverture de l'onglet), personne ne relisait : le refus tenait pour la vie de
 * l'onglet, même après une reconnexion ailleurs. La coquille appelle ceci au changement de route, et par « Relire la
 * session » : la session et le contexte sont relus ; tous deux lus, le refus d'avant tombe et la vue revient ; encore
 * refusés, le refus neuf est posé et la coquille le dit toujours. C'est ICI, et seulement ici, que le refus tombe : une
 * lecture du contexte réussie avant celle de la session ne le retire pas (la vue monterait, puis serait retirée).
 * (Une session qui expire PENDANT l'usage ne passe pas par là : les pages reçoivent leurs propres refus, qui tombent au
 * changement de route.)
 */
export async function relireApresRefus(ouvrirSession, sessionPrete) {
  const refus = denial.value;
  if (!refus?.globalDenial) return false;
  await Promise.allSettled([ouvrirSession(), load()]);
  if (sessionPrete() && ready.value && !denied.value && denial.value === refus) denial.value = null;
  return !denial.value;
}

const year = computed(() => years.value.find((y) => y.id === yearId.value) || null);
const term = computed(() => terms.value.find((t) => t.id === termId.value) || null);

/** Changer d'année reprend le semestre courant de cette année, ou aucun : le bandeau fait alors choisir. */
function setYear(id) {
  if (!id || id === yearId.value) return;
  yearId.value = id;
  termId.value = semestreParDefaut({ terms: terms.value, annee: id, courant, candidats: candidates.value });
  toUrl();
}
function setTerm(id) { termId.value = id; toUrl(); }

const yearTerms = computed(() => semestresDe(terms.value, yearId.value));
const enCours = computed(() => yearTerms.value.filter((t) => candidates.value.includes(t.id)));

/**
 * S2 — MANDAT-41, lot 19 : la phrase du serveur parle de SON semestre courant. Elle restait affichée sous un autre semestre (« semestre S1 »
 * quand on lit S2), et « choisissez celui de votre travail » une fois le choix fait. Elle ne s'affiche que si elle est vraie ici.
 */
const noteUtile = computed(() => (!years.value.some((y) => y.current) || (termId.value && termId.value === courant) ? note.value : ''));

/** Le couple transmis à chaque appel : une vue ne fabrique pas ces clés. */
const params = computed(() => ({ academic_year: yearId.value, term: termId.value }));

export function useAcademicContext() {
  return {
    years: readonly(years), terms: readonly(terms),
    year, term, note: noteUtile, params,
    // MANDAT-12 (Q8 b) : les semestres candidats, quand le serveur n'a pas pu en choisir un.
    // Sans semestre courant (une année à venir, ou passée), tous ceux de l'année se proposent.
    candidateTerms: computed(() => (enCours.value.length ? enCours.value : yearTerms.value)),
    needsTermChoice: computed(() => !termId.value && yearTerms.value.length > 0),
    plusieursEnCours: computed(() => enCours.value.length > 1),
    // Les semestres de l'année choisie ; `terms` les porte tous (une décision peut viser l'année suivante).
    yearTerms,
    ready: readonly(ready),
    // MANDAT-24 (E2) : l'échec de la lecture (`{ title, phrase, retry }` ou null) et le refus, lus par le bandeau.
    failure: computed(() => contextFailure.value),
    denied: readonly(denied),
    load, retry, relire, setYear, setTerm,
  };
}

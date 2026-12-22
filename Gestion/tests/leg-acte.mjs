// tests/leg-acte.mjs — LEG (MANDAT-33) · lot B : l'acte tient son drapeau jusqu'à la fin de sa relecture
// (D-FRONT-ACTE-AVANT-RELECTURE-01).
//
// `useActe.jouer` sous node (le vrai module) ; les douze fichiers de la famille 1 lus par leur script et l'arbre de
// leur gabarit (`@vue/compiler-sfc`), jamais par un numéro de ligne (V-LEARN-M24-08). Modules importés entiers, et
// importés sans faire tomber le fichier : chaque test échoue seul sur `main` (`07eac1b`), où `useActe` n'existe pas,
// où le drapeau retombe dans un `finally` pendant que la relecture court, et où « Publier », « Reprendre les lignes
// de… », les deux « Retirer », « Rejouer… » et la barre de maquette n'ont aucun drapeau.
// Lot E (tests « E : ») : la relecture qui garde l'écran, tenue par ce drapeau ; les deux écrans du conseil (Q-33-10) et
// le grisé du bouton secondaire (Q-33-11), accordés par VERDICT-MANDAT-33-STOP-E. Rouges sur `main` et sur `a121f9c`.
//   Exécution : `node --test tests/leg-acte.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';
import { ref } from 'vue';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const A = await import('../src/composables/useActe.js').catch(() => ({}));
const tick = () => new Promise((r) => setTimeout(r, 0));

/** Les éléments d'un arbre de gabarit, à plat. */
function elements(node, out = []) {
  for (const child of node.children || []) {
    if (child.type === 1) { out.push(child); elements(child, out); }
  }
  return out;
}
/** Le texte STATIQUE d'un élément et de ses descendants, espaces resserrés. */
function texte(node) {
  let t = '';
  for (const c of node.children || []) {
    if (c.type === 2) t += c.content;
    else if (c.type === 1) t += ' ' + texte(c) + ' ';
  }
  return t.replace(/\s+/g, ' ').trim();
}
/** L'expression d'une liaison `:nom`, ou null. */
function liaison(el, nom) {
  const p = (el.props || []).find((x) => x.type === 7 && x.name === 'bind' && x.arg && x.arg.content === nom);
  return p && p.exp ? p.exp.content : null;
}
const gabarit = (rel) => parse(src(rel)).descriptor.template.ast;
const script = (rel) => {
  const d = parse(src(rel)).descriptor;
  return (d.scriptSetup || d.script).content;
};
/** Le gestionnaire `@click` d'un élément, ou ''. */
function clic(el) {
  const p = (el.props || []).find((x) => x.type === 7 && x.name === 'on' && x.arg && x.arg.content === 'click');
  return p && p.exp ? p.exp.content : '';
}
/** Les boutons du gabarit dont le texte statique est `libelle` (exact) ou commence par lui ; `geste` : leur clic. */
function boutons(rel, libelle, { exact = false, geste = null } = {}) {
  return elements(gabarit(rel)).filter((el) => el.tag === 'button'
    && (exact ? texte(el) === libelle : texte(el).startsWith(libelle))
    && (!geste || clic(el).includes(geste)));
}

test('B : jouer tient le drapeau jusqu\'à la fin de la RELECTURE, et ignore un second appel', async () => {
  assert.equal(typeof A.useActe, 'function', 'useActe manque');
  const busy = ref(false);
  const { jouer } = A.useActe(busy);
  let finirActe; let finirRelecture; let actes = 0; let relectures = 0;
  const acte = () => { actes += 1; return new Promise((r) => { finirActe = r; }); };
  const relire = (out) => { relectures += 1; assert.equal(out, 'fait', 'la relecture reçoit le rendu de l\'acte'); return new Promise((r) => { finirRelecture = r; }); };
  const enCours = jouer(acte, relire);
  assert.equal(busy.value, true, 'le drapeau se lève avec l\'acte');
  assert.equal(await jouer(acte, relire), undefined, 'un second appel pendant l\'acte est ignoré');
  assert.equal(actes, 1, 'l\'acte n\'est pas rejoué');
  finirActe('fait');
  await tick();
  assert.equal(relectures, 1);
  assert.equal(busy.value, true, 'la relecture court : le drapeau tient (il retombait ici)');
  finirRelecture();
  assert.equal(await enCours, 'fait', 'jouer rend le rendu de l\'acte');
  assert.equal(busy.value, false, 'la relecture finie, le drapeau retombe');
});

test('B : un acte refusé rend son erreur, sans relecture, et le drapeau retombe ; l\'échec d\'une relecture ne masque pas l\'acte', async () => {
  assert.equal(typeof A.useActe, 'function', 'useActe manque');
  const busy = ref(false);
  const { jouer } = A.useActe(busy);
  let relu = false;
  await assert.rejects(jouer(() => Promise.reject(new Error('Refusé.')), () => { relu = true; }), /Refusé\./);
  assert.equal(relu, false, 'un acte refusé ne relit pas');
  assert.equal(busy.value, false);
  const out = await jouer(() => Promise.resolve(7), () => Promise.reject(new Error('relecture en panne')));
  assert.equal(out, 7, 'l\'acte a eu lieu : son rendu est rendu, la panne de relecture se dit par l\'écran qui relit');
  assert.equal(busy.value, false);
});

// Les 11 fichiers de la famille 1 et `EnrollmentView` (RAPPORT-MANDAT-33 § 1.5).
const FAMILLE = [
  'views/GradeControlView.vue', 'views/notes/CohortResultsPanel.vue', 'views/CalendarView.vue', 'views/CatalogueView.vue',
  'views/RepartitionView.vue', 'views/StructureView.vue', 'views/PlanningView.vue', 'views/ReliquatsView.vue',
  'views/GroupsView.vue', 'views/ExamView.vue', 'views/DeliberationView.vue', 'views/EnrollmentView.vue',
];

test('B : dans les 12 fichiers, chaque acte passe par jouer — aucun drapeau levé à la main', () => {
  const fautifs = [];
  for (const rel of FAMILLE) {
    const s = script(rel);
    if (!/\buseActe\(/.test(s)) fautifs.push(rel + ' : n\'emploie pas useActe');
    if (/busy\.value\s*=\s*true/.test(s)) fautifs.push(rel + ' : lève le drapeau à la main (il retombe avant la relecture)');
  }
  assert.deepEqual(fautifs, []);
});

test('B : les boutons d\'acte hors des corps sont tenus par le drapeau', () => {
  const ATTENDUS = [
    ['views/PlanningView.vue', 'Publier la semaine'],
    ['views/PlanningView.vue', 'Publier', { exact: true }],
    ['views/PlanningView.vue', 'Modifier…', { exact: true }],
    ['views/PlanningView.vue', 'Annuler la séance…', { exact: true }],
    ['views/RepartitionView.vue', 'Reprendre les lignes de'],
    ['views/RepartitionView.vue', '+ Ajouter une ligne', { exact: true }],
    ['views/RepartitionView.vue', 'Supprimer…', { exact: true }],
    ['views/GroupsView.vue', 'Retirer', { exact: true }],
    ['views/ExamView.vue', 'Retirer', { exact: true }],
    // Le rejeu d'un journal d'inscription (`runReplay`) ; celui du pont d'admission vit dans un corps de table.
    ['views/EnrollmentView.vue', 'Rejouer…', { exact: true, geste: 'runReplay' }],
    ['views/CalendarView.vue', 'Désigner comme année courante…', { exact: true }],
    ['views/DeliberationView.vue', 'Clore la délibération…', { exact: true }],
  ];
  const fautifs = [];
  for (const [rel, libelle, opts] of ATTENDUS) {
    const trouves = boutons(rel, libelle, opts);
    if (!trouves.length) { fautifs.push(`${rel} : aucun bouton « ${libelle} »`); continue; }
    for (const el of trouves) {
      const d = liaison(el, 'disabled');
      if (!d || !/\bbusy\b/.test(d)) fautifs.push(`${rel} : « ${libelle} » sans drapeau (:disabled = ${d || 'absent'})`);
    }
  }
  assert.deepEqual(fautifs, []);
});

// Lot E (D-FRONT-RECHARGE-SQUELETTE-01 ; Q-33-10 (a), VERDICT-MANDAT-33-STOP-E) : la relecture aux mêmes paramètres
// garde l'écran, donc les boutons d'un acte déjà joué y restent. Ce qui les rend sûrs : le drapeau de l'acte les tient
// jusqu'à la fin de la relecture. Les deux écrans du conseil levaient le drapeau à la main et ne l'attendaient pas.
const R = await import('../src/composables/useResource.js');
const CONSEIL = ['views/CouncilAbsenceView.vue', 'views/CouncilRecommendationsView.vue'];

test('E : l\'écran reste pendant la relecture d\'un acte, et le drapeau de l\'acte le tient jusqu\'à la relecture finie', async () => {
  assert.equal(typeof A.useActe, 'function', 'useActe manque');
  const appels = [];
  const r = R.useResource((p) => new Promise((resolve) => appels.push(resolve)));
  const busy = ref(false);
  const { jouer } = A.useActe(busy);
  r.load({ academic_year: 'A', term: 'S1' });
  appels[0]({ items: [{ name: 'avant' }] });
  await tick();
  let finirActe;
  const enCours = jouer(() => new Promise((ok) => { finirActe = ok; }), () => r.load({ term: 'S1', academic_year: 'A' }));
  finirActe();
  await tick();
  assert.equal(appels.length, 2, 'l\'acte n\'a pas relu');
  assert.equal(r.state.value, 'ready', 'la relecture de l\'acte est repassée au squelette : l\'écran n\'est pas gardé');
  assert.equal(r.data.value.items[0].name, 'avant', 'la donnée tenue a quitté l\'écran pendant la relecture');
  assert.equal(r.refreshing?.value, true, 'la relecture qui garde l\'écran ne se dit pas');
  assert.equal(busy.value, true, 'l\'écran est gardé et le drapeau est retombé : le bouton de l\'acte joué est cliquable');
  appels[1]({ items: [{ name: 'apres' }] });
  await enCours;
  assert.equal(busy.value, false, 'la relecture finie, le drapeau retombe');
  assert.equal(r.data.value.items[0].name, 'apres');
  assert.equal(r.refreshing.value, false);
});

test('E (G4, constat 1) : une relecture d\'acte dépassée par un chargement de même clé tient le drapeau jusqu\'à l\'écran relu', async () => {
  assert.equal(typeof A.useActe, 'function', 'useActe manque');
  const appels = [];
  const r = R.useResource((p) => new Promise((resolve) => appels.push(resolve)));
  const busy = ref(false);
  const { jouer } = A.useActe(busy);
  r.load({ k: 1 });
  appels[0]({ items: [{ name: 'avant' }] });
  await tick();
  let finirActe;
  const enCours = jouer(() => new Promise((ok) => { finirActe = ok; }), () => r.load({ k: 1 }));
  finirActe();
  await tick();
  assert.equal(appels.length, 2, 'l\'acte n\'a pas relu');
  r.load({ k: 1 });                                   // un geste aux mêmes paramètres, pendant la relecture de l'acte
  appels[1]({ items: [{ name: 'relecture dépassée' }] });
  await tick();
  assert.equal(r.data.value.items[0].name, 'avant', 'la réponse dépassée a gagné');
  assert.equal(busy.value, true,
    'la relecture de l\'acte, dépassée, a rendu sa promesse : le drapeau est retombé sur l\'écran d\'avant l\'acte');
  appels[2]({ items: [{ name: 'apres' }] });
  await enCours;
  assert.equal(busy.value, false);
  assert.equal(r.data.value.items[0].name, 'apres');
});

test('E (G4, constats 2 à 5) : ce que l\'écran gardé laisse voir pendant la relecture est tenu par le drapeau', () => {
  const ATTENDUS = [
    ['views/DeliberationView.vue', 'les unités non acquises (openUe)', (el) => el.tag === 'button' && clic(el).startsWith('openUe(')],
    ['views/EnrollmentView.vue', '« Compléter… »', (el) => el.tag === 'button' && texte(el) === 'Compléter…'],
    ['views/GroupsView.vue', 'les cases du peuplement', (el) => el.tag === 'input' && /togglePick\(/.test(
      ((el.props || []).find((x) => x.type === 7 && x.name === 'on' && x.arg && x.arg.content === 'change') || {}).exp?.content || '')],
    ['views/CouncilRecommendationsView.vue', 'le verdict du constat', (el) => el.tag === 'input'
      && (el.props || []).some((x) => x.type === 6 && x.name === 'name' && x.value && x.value.content === 'verdict')],
    ['views/CouncilRecommendationsView.vue', 'l\'appréciation du constat', (el) => el.tag === 'textarea'
      && (el.props || []).some((x) => x.type === 6 && x.name === 'id' && x.value && x.value.content === 'appreciation')],
  ];
  const fautifs = [];
  for (const [rel, nom, choisit] of ATTENDUS) {
    const trouves = elements(gabarit(rel)).filter(choisit);
    if (!trouves.length) { fautifs.push(`${rel} : rien pour ${nom}`); continue; }
    for (const el of trouves) {
      const d = liaison(el, 'disabled');
      if (!d || !/\bbusy\b/.test(d)) fautifs.push(`${rel} : ${nom} sans drapeau (:disabled = ${d || 'absent'})`);
    }
  }
  assert.deepEqual(fautifs, []);
});

test('E : les deux écrans du conseil jouent leurs actes par jouer, et leur relecture rend sa promesse', () => {
  const fautifs = [];
  for (const rel of CONSEIL) {
    const s = script(rel);
    if (!/\buseActe\(/.test(s)) fautifs.push(rel + ' : n\'emploie pas useActe');
    if (/busy\.value\s*=\s*true/.test(s)) fautifs.push(rel + ' : lève le drapeau à la main (il retombe avant la relecture)');
    if (!/function reload\(\)\s*\{\s*return\s+res\.load\(/.test(s)) {
      fautifs.push(rel + ' : la relecture ne rend pas sa promesse (jouer ne peut pas l\'attendre)');
    }
  }
  assert.deepEqual(fautifs, []);
});

test('E : leurs boutons d\'acte, restés à l\'écran pendant la relecture, sont tenus par le drapeau', () => {
  const ATTENDUS = [
    ['views/CouncilAbsenceView.vue', 'les actes d\'une ligne de seuil (doAct)', (el) => clic(el).startsWith('doAct(')],
    ['views/CouncilAbsenceView.vue', '« Prononcer »', (el) => clic(el) === 'submitPronounce'],
    ['views/CouncilRecommendationsView.vue', '« Clôturer… »', (el) => texte(el) === 'Clôturer…'],
    ['views/CouncilRecommendationsView.vue', '« Poser le constat »', (el) => clic(el) === 'postFinding'],
    ['views/CouncilRecommendationsView.vue', '« Clôturer » (le dialogue)', (el) => clic(el).startsWith('submitClose(')],
  ];
  const fautifs = [];
  for (const [rel, nom, choisit] of ATTENDUS) {
    const trouves = elements(gabarit(rel)).filter((el) => el.tag === 'button' && choisit(el));
    if (!trouves.length) { fautifs.push(`${rel} : aucun bouton ${nom}`); continue; }
    for (const el of trouves) {
      const d = liaison(el, 'disabled');
      if (!d || !/\bbusy\b/.test(d)) fautifs.push(`${rel} : ${nom} sans drapeau (:disabled = ${d || 'absent'})`);
    }
  }
  assert.deepEqual(fautifs, []);
});

test('E : le bouton secondaire désactivé se voit (Q-33-11), aux jetons ln-gray comme les deux autres', () => {
  const css = src('assets/buttons.css');
  const regle = css.match(/\.ln-btn-secondary:disabled\s*\{([^}]*)\}/);
  assert.ok(regle, '.ln-btn-secondary:disabled n\'a aucune règle : un secondaire tenu par le drapeau paraît actif');
  assert.match(regle[1], /cursor-not-allowed/);
  assert.match(regle[1], /\btext-ln-gray-400\b/);
  assert.ok(css.indexOf('.ln-btn-secondary:disabled') > css.indexOf('.ln-btn-secondary {'),
    'la règle précède celle du survol, qui la défait');
});

test('B : la barre de maquette (ActionBar) reçoit ses trois actions grisées par le drapeau', () => {
  const s = script('views/StructureView.vue');
  const debut = s.search(/const actions = computed\(/);
  assert.ok(debut >= 0, 'les actions de la barre ne sont plus calculées');
  const bloc = s.slice(debut, s.indexOf(']);', debut));
  for (const cle of ['propose', 'validate', 'draft']) {
    const ligne = bloc.slice(bloc.indexOf(`key: '${cle}'`), bloc.indexOf('}', bloc.indexOf(`key: '${cle}'`)));
    assert.match(ligne, /disabled:\s*busy\.value/, `l'action « ${cle} » n'est pas grisée pendant l'acte`);
  }
});

test('B : « Rejouer » dit la phrase juste — « Rien n\'a été modifié » pour un refus du serveur seulement (T9)', () => {
  const s = script('views/EnrollmentView.vue');
  assert.match(s, /L’issue n’est pas connue|L'issue n'est pas connue/, 'aucune phrase pour une issue inconnue (panne, 5xx)');
});

// ── Q-33-12 (T23, VERDICT-MANDAT-33-PC2) : « + Affecter » sur un groupe sans enseignant ──────────────────────────
/** Le chemin de la racine à l'élément visé (lui compris) : chaque pas avec son parent, ou null. */
function chemin(node, vise, acc = []) {
  for (const c of node.children || []) {
    if (c.type !== 1) continue;
    const suite = [...acc, { el: c, parent: node }];
    if (vise(c)) return suite;
    const r = chemin(c, vise, suite);
    if (r) return r;
  }
  return null;
}
/** La directive conditionnelle d'un élément : [« if » | « else-if » | « else », expression], ou null. */
function condition(el) {
  const p = (el.props || []).find((x) => x.type === 7 && ['if', 'else-if', 'else'].includes(x.name));
  return p ? [p.name, p.exp ? p.exp.content : 'true'] : null;
}
/** Une expression du gabarit, lue dans le `.vue` du dépôt (pas une entrée extérieure), évaluée sur une portée donnée.
 *  Un nom absent de la portée lève une erreur qui le nomme : une condition ajoutée plus tard ne passe pas en silence. */
function vaut(expr, portee) {
  const s = new Proxy(portee, {
    has: () => true,
    get: (o, k) => {
      if (k === Symbol.unscopables) return undefined;
      if (!(k in o)) throw new ReferenceError(`« ${String(k)} » (dans « ${expr} ») manque à la portée du test`);
      return o[k];
    },
  });
  // eslint-disable-next-line no-new-func
  return new Function('s', `with (s) { return (${expr}); }`)(s);
}
/** Vrai si le chemin est rendu sous la portée : chaque `v-if` ; pour un `v-else-if` / `v-else`, les branches d'avant
 *  de sa chaîne toutes fausses ; pour un `v-for`, une source non vide. */
function rendu(pas, portee) {
  for (const { el, parent } of pas) {
    const boucle = (el.props || []).find((x) => x.type === 7 && x.name === 'for');
    if (boucle) {
      const source = (boucle.exp ? boucle.exp.content : '').match(/\s(?:in|of)\s+(.+)$/);
      assert.ok(source, `v-for illisible : « ${boucle.exp && boucle.exp.content} »`);
      const v = vaut(source[1], portee);
      if (!(typeof v === 'number' ? v > 0 : v && v.length > 0)) return false;
    }
    const c = condition(el);
    if (!c) continue;
    if (c[0] !== 'if') {
      const freres = (parent.children || []).filter((x) => x.type === 1);
      for (let i = freres.indexOf(el) - 1; i >= 0; i -= 1) {
        const avant = condition(freres[i]);
        if (!avant) break;
        if (vaut(avant[1], portee)) return false;
        if (avant[0] === 'if') break;
      }
    }
    if (!vaut(c[1], portee)) return false;
  }
  return true;
}

test('Q-33-12 (T23) : « + Affecter » est offert à un groupe sans enseignant, sous l\'avertissement qui reste', () => {
  const racine = gabarit('views/GroupsView.vue');
  const affecter = chemin(racine, (el) => el.tag === 'button' && texte(el) === '+ Affecter');
  const alerte = chemin(racine, (el) => el.tag === 'b' && texte(el).startsWith('Aucun enseignant n'));
  assert.ok(affecter, '« + Affecter » absent du gabarit');
  assert.ok(alerte, 'l\'avertissement « Aucun enseignant n\'est affecté à ce groupe » absent du gabarit');
  const bouton = affecter.at(-1).el;
  assert.match(clic(bouton), /\bopenAssign\b/, '« + Affecter » n\'ouvre plus « Affecter un enseignant »');
  const ordre = elements(racine);
  assert.ok(ordre.indexOf(bouton) > ordre.indexOf(alerte.at(-1).el), '« + Affecter » n\'est pas sous l\'avertissement');
  const ecrit = (d) => d === 'write:groups';
  const base = { selected: { name: 'GRP-1' }, detailState: 'ready', can: ecrit, busy: false, confirm: null, assignOpen: false };
  const vide = { ...base, instructors: [] };
  const un = { ...base, instructors: [{ instructor: 'INS-1', instructor_name: 'Un enseignant' }] };
  assert.ok(rendu(affecter, vide), 'groupe sans enseignant : « + Affecter » n\'est pas rendu — il n\'en recevra jamais');
  assert.ok(rendu(alerte, vide), 'groupe sans enseignant : l\'avertissement n\'est plus dit');
  assert.ok(rendu(affecter, un), 'groupe avec un enseignant : « + Affecter » n\'est plus rendu');
  assert.ok(!rendu(alerte, un), 'groupe avec un enseignant : l\'avertissement est dit à tort');
  for (const etat of ['loading', 'error', 'denied', 'empty']) {
    assert.ok(!rendu(affecter, { ...vide, detailState: etat }), `« + Affecter » rendu sans détail lu (état « ${etat} »)`);
  }
  assert.ok(!rendu(affecter, { ...vide, can: (d) => d === 'read:groups' }), '« + Affecter » rendu sans write:groups');
});

// tests/leg-contexte.mjs — LEG (MANDAT-33) · lot D : un acte vise le contexte de la donnée MONTRÉE, et aucun appel ne
// part sans son contexte (D-FRONT-CONTEXTE-RELECTURE-01, D-GESTION-APPEL-SANS-CONTEXTE-01).
//
// `useResource` ne vide jamais `data` : après un changement d'année, de semestre ou de filière, ou après une relecture
// en échec, l'écran gardait la donnée d'avant, et ses actes partaient avec le contexte neuf sur les lignes de l'ancien.
// `memeContexte(dataParams, attendus)` dit si la donnée montrée est celle du contexte ; chaque écran du lot D s'y tient.
// La fonction et la ressource jouées sous node ; les écrans lus par leur script et le gabarit de leurs boutons
// (`@vue/compiler-sfc`), jamais par un numéro de ligne (V-LEARN-M24-08). Modules importés entiers : chaque test échoue
// seul sur `main` (`07eac1b`).
//   Exécution : `node --test tests/leg-contexte.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

globalThis.location = { search: '', href: 'http://gestion.test/' };
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const R = await import('../src/composables/useResource.js');

function elements(node, out = []) {
  for (const child of node.children || []) {
    if (child.type === 1) { out.push(child); elements(child, out); }
  }
  return out;
}
function texte(node) {
  let t = '';
  for (const c of node.children || []) {
    if (c.type === 2) t += c.content;
    else if (c.type === 1) t += ' ' + texte(c) + ' ';
  }
  return t.replace(/\s+/g, ' ').trim();
}
const liaison = (el, nom) => {
  const p = (el.props || []).find((x) => x.type === 7 && x.name === 'bind' && x.arg && x.arg.content === nom);
  return p && p.exp ? p.exp.content : '';
};
const condition = (el) => { const p = (el.props || []).find((x) => x.type === 7 && x.name === 'if'); return p ? p.exp.content : ''; };
const sfc = (rel) => parse(src(rel)).descriptor;
const script = (rel) => { const d = sfc(rel); return (d.scriptSetup || d.script).content; };
const boutons = (rel, debut, exact = false) => elements(sfc(rel).template.ast)
  .filter((el) => el.tag === 'button' && (exact ? texte(el) === debut : texte(el).startsWith(debut)));
function corps(s, nom) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + nom + '\\s*\\(').exec(s);
  if (!m) return '';
  const reste = s.slice(m.index);
  const fin = reste.slice(1).search(/\n(?=[^\s}])/);
  return fin < 0 ? reste : reste.slice(0, fin + 1);
}
/** Le premier `watch(<source>, …)` dont la source commence par `source`, jusqu'à sa fermeture de premier niveau. */
function observateur(s, source) {
  const i = s.indexOf('watch(' + source);
  if (i < 0) return '';
  let n = 0;
  for (let j = i + 5; j < s.length; j += 1) {
    if (s[j] === '(') n += 1;
    else if (s[j] === ')') { n -= 1; if (n === 0) return s.slice(i, j + 1); }
  }
  return s.slice(i);
}

test('D : memeContexte — chaque clé attendue, non vide, égale à celle de la donnée montrée', () => {
  assert.equal(typeof R.memeContexte, 'function', 'memeContexte manque');
  const tenus = { academic_year: 'AY-2026', term: 'T-1', program: 'LIC-INFO' };
  assert.equal(R.memeContexte(tenus, { academic_year: 'AY-2026', term: 'T-1' }), true);
  assert.equal(R.memeContexte(tenus, { academic_year: 'AY-2026', term: 'T-2' }), false, 'un autre semestre');
  assert.equal(R.memeContexte(tenus, { program: 'LIC-ECO' }), false, 'une autre filière');
  assert.equal(R.memeContexte(tenus, { academic_year: '' }), false, 'un contexte sans année ne vaut rien');
  assert.equal(R.memeContexte(tenus, { academic_year: null }), false);
  assert.equal(R.memeContexte(null, { academic_year: 'AY-2026' }), false, 'rien de lu : rien de montré');
  assert.equal(R.memeContexte(tenus, {}), false, 'aucune clé attendue : rien à prouver');
  assert.equal(R.memeContexte(tenus, null), false);
});

test('D : dataParams dit le contexte de la donnée LUE — une relecture en échec ne le déplace pas', async () => {
  let echoue = false;
  const res = R.useResource(async (p) => {
    if (echoue) throw Object.assign(new Error('panne'), { status: 500 });
    return { items: [{ annee: p.academic_year }] };
  });
  assert.ok(res.dataParams, 'la ressource ne rend pas dataParams');
  assert.equal(res.dataParams.value, null, 'rien de lu : aucun contexte');
  await res.load({ academic_year: 'AY-2026' });
  assert.deepEqual(res.dataParams.value, { academic_year: 'AY-2026' });
  echoue = true;
  await res.load({ academic_year: 'AY-2027' });
  assert.equal(res.state.value, 'error');
  assert.equal(res.data.value.items[0].annee, 'AY-2026', 'la donnée d\'avant reste affichée');
  assert.deepEqual(res.dataParams.value, { academic_year: 'AY-2026' }, 'la relecture en échec a déplacé le contexte montré');
  assert.equal(R.memeContexte(res.dataParams.value, { academic_year: 'AY-2027' }), false);
});

// Chaque écran : la garde (`memeContexte` sur la ressource montrée), et ce qu'elle tient.
const GARDES = [
  ['views/PlanningView.vue', 'semaineDuContexte', 'weekRes'],
  ['views/RepartitionView.vue', 'planDuContexte', 'planRes'],
  ['views/StructureView.vue', 'arbreDuContexte', 'tree'],
  ['views/CouncilCandidatesView.vue', 'listeDuContexte', 'res'],
  ['views/CouncilSessionView.vue', 'seanceDuContexte', 'res'],
  ['views/GradeControlView.vue', 'fileDuContexte', 'res'],
  ['views/notes/CohortResultsPanel.vue', 'cohorteDuContexte', 'res'],
  ['views/groupes/MhcPanel.vue', 'listeDuSemestre', 'res'],
];
test('D : huit écrans comparent le contexte de la donnée montrée à celui du contexte, et s\'y tiennent', () => {
  const manque = [];
  for (const [rel, nom, ressource] of GARDES) {
    const s = script(rel);
    const decl = new RegExp('const\\s+' + nom + '\\s*=\\s*computed\\(\\(\\)\\s*=>\\s*memeContexte\\(\\s*' + ressource + '\\.dataParams\\.value');
    if (!decl.test(s)) { manque.push(`${rel} : ${nom} absent`); continue; }
    // Tenue : un acte qui s'arrête (`if (!nom.value`), un bouton grisé ou caché par elle.
    const g = src(rel);
    const tenue = new RegExp('if\\s*\\(!' + nom + '\\.value|!' + nom + '\\b|&&\\s*' + nom + '\\b|' + nom + '\\s*&&');
    if (!tenue.test(g.replace(decl, ''))) manque.push(`${rel} : ${nom} ne tient aucun acte`);
  }
  assert.deepEqual(manque, []);
});

// « Publier en dérogation » (une séance nommée) et « Publier avec dérogation » (les refus du rapport, nommés) ne
// visent pas la semaine : le changement de contexte ferme le détail, le rapport et la dérogation (`closePublish`).
test('D : les boutons d\'acte sont grisés hors du contexte montré — planning, répartition, conseil', () => {
  const cas = [
    ['views/PlanningView.vue', 'Publier la semaine', 'semaineDuContexte'],
    ['views/PlanningView.vue', 'Publier', 'semaineDuContexte', true],
    ['views/RepartitionView.vue', '+ Ajouter une ligne', 'planDuContexte'],
    ['views/RepartitionView.vue', 'Proposer', 'planDuContexte'],
    ['views/CouncilCandidatesView.vue', 'Préparer', 'listeDuContexte'],
    ['views/CouncilSessionView.vue', 'Convoquer', 'seanceDuContexte'],
    ['views/CouncilSessionView.vue', 'Tenir la séance', 'seanceDuContexte'],
  ];
  const manque = [];
  for (const [rel, libelle, garde, exact] of cas) {
    const b = boutons(rel, libelle, exact);
    if (!b.length) { manque.push(`${rel} : « ${libelle} » introuvable`); continue; }
    for (const el of b) {
      if (!new RegExp('!' + garde + '\\b').test(liaison(el, 'disabled'))) manque.push(`${rel} : « ${texte(el)} » sans ${garde}`);
    }
  }
  // « Reprendre les lignes de … » n'existe que sur le plan du contexte.
  for (const el of boutons('views/RepartitionView.vue', 'Reprendre les lignes de')) {
    if (!/planDuContexte/.test(condition(el))) manque.push('répartition : « Reprendre » rendu sur un autre plan');
  }
  assert.deepEqual(manque, []);
});

test('D : clôture — sans année au contexte, ou sur l\'année d\'avant, aucune action ne s\'offre ni ne part', () => {
  const s = script('views/ClosureView.vue');
  assert.match(s, /const anneeMontree = computed\(\(\) => !!params\.value\?\.academic_year\s*&& memeContexte\(res\.dataParams\.value/,
    'l\'année montrée n\'est pas comparée à celle du contexte (sans année, les actes partaient avec une année nulle)');
  assert.match(s, /if \(!anneeMontree\.value\) return \[\];/, 'les actions s\'offrent hors de l\'année montrée');
  assert.match(corps(s, 'reload'), /academic_year \? res\.load/, 'la lecture part sans année');
});

test('D (D-GESTION-APPEL-SANS-CONTEXTE-01) : aucune lecture ne part sans son contexte', () => {
  const cas = [
    ['views/PlanningView.vue', 'reload', /if \(!contextePret\(\)\) return/],
    ['views/PlanningView.vue', 'loadExams', /if \(!contextePret\(\)\) return/],
    ['views/RepartitionView.vue', 'loadAll', /if \(!params\.value\.academic_year \|\| !program\.value\) return/],
    ['views/StructureView.vue', 'loadTree', /if \(!program\.value \|\| !params\.value\.academic_year\) return/],
    ['views/CouncilCandidatesView.vue', 'reload', /if \(!params\.value\.term\) return/],
    ['views/CouncilSessionView.vue', 'reload', /if \(!params\.value\.term\) return/],
    ['views/CouncilSessionView.vue', 'loadForContext', /if \(!params\.value\.term\) return/],
    ['views/groupes/MhcPanel.vue', 'reload', /params\.value\?\.term \? res\.load/],
    ['views/notes/RetakePanel.vue', 'reload', /!term\.value\) return/],
    ['views/RepartitionValidationView.vue', 'loadQueue', /params\.value\.academic_year \? queueRes\.load/],
  ];
  const manque = cas.filter(([rel, fn, garde]) => !garde.test(corps(script(rel), fn))).map(([rel, fn]) => `${rel} : ${fn}`);
  assert.deepEqual(manque, []);
});

test('D : un changement de contexte ferme ce qui visait l\'autre, et relit', () => {
  const manque = [];
  const veut = (rel, source, motifs) => {
    const w = observateur(script(rel), source);
    if (!w) { manque.push(`${rel} : aucun watch(${source}…)`); return; }
    for (const m of motifs) if (!m.test(w)) manque.push(`${rel} : watch(${source}…) sans ${m}`);
  };
  veut('views/PlanningView.vue', '[params, program]', [/selectedId\.value = null/, /closePublish\(\)/, /reload\(\)/]);
  veut('views/RepartitionView.vue', '[params, program]', [/loadAll\(\)/]);
  veut('views/StructureView.vue', '[params, program]', [/selectedId\.value = null/, /reasonOpen\.value = false/, /moduleForm\.value = null/]);
  veut('views/CouncilCandidatesView.vue', 'params', [/prepareOpen\.value = false/]);
  veut('views/RepartitionValidationView.vue', 'params', [/selectedId\.value = null/, /report\.value = null/, /loadQueue\(\)/]);
  veut('views/notes/RetakePanel.vue', 'term', [/confirmer\.value = ''/, /reload\(\)/]);
  veut('views/groupes/MhcPanel.vue', '() => params.value?.term', [/reload\(\)/]);
  assert.match(script('views/CouncilSessionView.vue'), /watch\(params, loadForContext\)/, 'la séance ne se relit pas au changement de contexte');
  assert.match(corps(script('views/CouncilSessionView.vue'), 'loadForContext'), /confirming\.value = ''/,
    'une confirmation de séance survit au changement de contexte');
  assert.deepEqual(manque, []);
});

// Relecture G4 du lot D (constat haut) : une séance se relit par son NOM, quel que soit le semestre envoyé. Les
// paramètres envoyés ne prouvent donc rien : la garde compare le semestre de la séance LUE, et aucune relecture ne
// passe le nom d'une séance hors du contexte (« Réessayer », choix d'un sujet, relecture d'un acte).
test('D : la séance montrée est celle du contexte — par son propre semestre, pas par les paramètres envoyés', () => {
  const s = script('views/CouncilSessionView.vue');
  assert.match(s, /const seanceDuContexte = computed\(\(\) => memeContexte\(res\.dataParams\.value, contexteCourant\(\)\)\s*&& !!res\.data\.value && res\.data\.value\.academic_term === params\.value\.term\)/,
    'la garde se fie aux paramètres envoyés : « Réessayer » sous un semestre neuf montrait la séance d\'avant, actes ouverts');
  assert.match(corps(s, 'reload'), /if \(!seanceDuContexte\.value\) return loadForContext\(\);/,
    'la relecture passe le nom d\'une séance hors du contexte');
  assert.match(corps(s, 'select'), /if \(!seanceDuContexte\.value\) \{ loadForContext\(\); return; \}/,
    'le choix d\'un sujet relit par son nom une séance hors du contexte');
});

test('D : la séance relue après un acte est celle du contexte d\'APRÈS l\'acte, et la même séance', () => {
  const s = script('views/CouncilSessionView.vue');
  assert.match(s, /memeContexte\(avant, contexteCourant\(\)\) && data\.value\.name === seance \? reload\(\) : loadForContext\(\)/,
    'après un acte, la relecture reprend une séance par son nom sous un contexte qui a bougé');
});

test('D : un acte de dossier ne garde pas un semestre absent de la nouvelle liste', () => {
  const s = script('views/dossiers/ActsPanel.vue');
  const w = observateur(s, '() => props.choices.target_terms');
  assert.ok(w, 'ActsPanel ne suit pas la liste des semestres');
  assert.match(w, /values\.covers_academic_term\s*=/, 'le semestre choisi survit à un changement de liste');
});

test('D : l\'examen montré est celui de la ligne choisie', () => {
  assert.match(script('views/ExamView.vue'), /memeContexte\(examRes\.dataParams\.value,\s*\{\s*name:\s*selectedId\.value\s*\}\)/,
    'l\'examen d\'avant reste montré (et visé) pendant la lecture du suivant');
});

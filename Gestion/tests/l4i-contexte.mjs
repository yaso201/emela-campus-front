// tests/l4i-contexte.mjs — L4I (MANDAT-24) · E2 : un contexte illisible se dit, et l'écran qui l'attend aussi
// (D-GESTION-CONTEXTE-ILLISIBLE-01).
//
// Les vrais modules, sous node, sur le simulacre de l'application (`?simulate=error|denied`, la bascule de mise au point
// que lit `api/mock/index.js`) :
//   - la lecture de l'année et du semestre qui échoue ne rejette plus ; elle pose `contextFailure`, avec une phrase
//     rédigée d'après le statut (jamais « Failed to fetch », jamais l'exception Python) ; `retry()` réussi l'efface ;
//   - une ressource jamais chargée rend l'erreur avec la phrase ; une ressource déjà chargée garde son état ;
//   - le court-circuit : un chargement aux clés du contexte vides n'appelle pas le chargeur ;
//   - un refus reste un refus (la coquille le dit ; le bandeau n'a plus de squelette) ;
//   - la liste des filières (Q-24-2) pose `scopeFailure` ET rejette toujours (`ExamView` compte sur ce rejet) ;
//     le routeur l'efface au changement de route ;
//   - les sources du bandeau et de `BlockState` (Q-24-8 : un état de plus ; les trois d'origine ne bougent pas).
//   Exécution : `node --test tests/l4i-contexte.mjs` (rouge sur `ddf71fd` : `load()` rejette, les exports manquent).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Le navigateur que le contexte et le simulacre lisent : l'adresse (`?simulate=`) et l'historique.
globalThis.location = { search: '', href: 'http://gestion.test/' };
globalThis.history = { replaceState() {} };
const simuler = (etat) => { globalThis.location.search = etat ? `?simulate=${etat}` : ''; };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');

const R = await import('../src/composables/useResource.js');
const { useResource, denial } = R;

const TECHNIQUE = /Failed|Error|Traceback|exception|: \(|undefined|null/;
const settle = () => new Promise((r) => setTimeout(r, 0));

test('E2 : la phrase se rédige d\'après le statut, jamais d\'après le message technique', async () => {
  const { contextFailurePhrase } = await import('../src/composables/useAcademicContext.js?phrase');
  assert.equal(typeof contextFailurePhrase, 'function', 'useAcademicContext.js n\'exporte pas contextFailurePhrase');
  const reseau = contextFailurePhrase(new TypeError('Failed to fetch'));
  const panne = contextFailurePhrase(Object.assign(new Error('frappe.exceptions.ValidationError: (1054, "Unknown column")'), { status: 500 }));
  const autre = contextFailurePhrase(Object.assign(new Error('Expectation Failed'), { status: 417 }));
  for (const p of [reseau, panne, autre]) {
    assert.ok(p && p.length > 30, `phrase trop courte : ${p}`);
    assert.ok(!TECHNIQUE.test(p), `phrase technique : ${p}`);
  }
  assert.match(reseau, /ne répond pas/);
  assert.match(panne, /n’a pas pu lire l’année et le semestre/);
  assert.notEqual(autre, panne);
});

test('E2 : un refus du contexte reste un refus — la coquille le dit, le bandeau n\'a plus de squelette', async () => {
  const C = await import('../src/composables/useAcademicContext.js?refus');
  simuler('denied');
  const ctx = C.useAcademicContext();
  await ctx.load();
  assert.ok(denial.value?.globalDenial, 'le refus du contexte n\'alimente plus `denial`');
  assert.equal(R.contextFailure.value, null, 'un refus n\'est pas un échec de lecture');
  assert.equal(ctx.denied.value, true);
  denial.value = null;
  simuler('');
});

test('E2 : l\'échec de la lecture ne rejette plus ; il se dit, l\'écran qui attend le dit, retry() l\'efface', async () => {
  const C = await import('../src/composables/useAcademicContext.js');
  const ctx = C.useAcademicContext();

  // Une ressource déjà chargée (hors contexte) avant l'échec : elle garde son état.
  const chargee = useResource(async () => ({ items: [{ name: 'x' }] }));
  await chargee.load({ k: 1 });
  assert.equal(chargee.state.value, 'ready');

  simuler('error');
  await assert.doesNotReject(ctx.load(), 'load() rejette encore');
  const echec = R.contextFailure.value;
  assert.ok(echec, '`contextFailure` n\'est pas posé');
  assert.equal(echec.title, 'Contexte illisible');
  assert.ok(!TECHNIQUE.test(echec.phrase), `phrase technique : ${echec.phrase}`);
  assert.equal(ctx.failure.value, echec, 'le bandeau ne lit pas l\'échec');
  assert.equal(ctx.ready.value, false);

  // Une ressource jamais chargée dit l'échec ; une ressource déjà chargée garde son état.
  const jamais = useResource(async () => ({ items: [] }));
  assert.equal(jamais.state.value, 'error');
  assert.deepEqual(jamais.error.value, { message: echec.phrase, code: 'context' });
  assert.equal(chargee.state.value, 'ready');

  // Le court-circuit : les clés du contexte présentes et vides n'appellent pas le chargeur.
  let appels = 0;
  const attend = useResource(async () => { appels += 1; return { items: [] }; });
  await attend.load(ctx.params.value);
  await attend.load({ academic_year: null, term: '' });
  assert.equal(appels, 0, 'le chargeur a été appelé sans contexte');
  assert.equal(attend.state.value, 'error');

  // La reprise : réussie, elle efface l'échec ; les ressources jamais chargées repassent au squelette.
  simuler('');
  await ctx.retry();
  assert.equal(R.contextFailure.value, null, 'retry() réussi n\'efface pas l\'échec');
  assert.equal(ctx.ready.value, true);
  assert.equal(jamais.state.value, 'loading');
  assert.equal(attend.state.value, 'loading');
  await attend.load(ctx.params.value);
  assert.equal(appels, 1, 'le contexte revenu, la vue relit');
  await settle();
});

test('E2 (Q-24-2) : la liste des filières illisible pose `scopeFailure` et rejette toujours ; le routeur l\'efface', async () => {
  const { useProgramScope } = await import('../src/composables/useProgramScope.js');
  const scope = useProgramScope();
  simuler('error');
  await assert.rejects(scope.load(), 'useProgramScope.load() ne rejette plus : ExamView ne dirait plus son erreur');
  const echec = R.scopeFailure.value;
  assert.ok(echec, '`scopeFailure` n\'est pas posé');
  assert.ok(!TECHNIQUE.test(echec.phrase), echec.phrase);

  let appels = 0;
  const parFiliere = useResource(async () => { appels += 1; return { items: [] }; });
  await parFiliere.load({ program: scope.program.value });
  assert.equal(appels, 0, 'le chargeur a été appelé sans filière');
  assert.equal(parFiliere.state.value, 'error');
  assert.equal(parFiliere.error.value.message, echec.phrase);

  simuler('');
  await echec.retry();
  assert.equal(R.scopeFailure.value, null, 'la reprise réussie n\'efface pas l\'échec');

  R.scopeFailure.value = { title: 't', phrase: 'p', retry() {} };
  R.clearScopeFailure();
  assert.equal(R.scopeFailure.value, null);
  // Le geste exact (une navigation réussie vers une autre page, audit G4 M1) est contrôlé par `l4i-reprise.mjs`.
  assert.match(src('router.js'), /router\.afterEach\([^\n]*clearScopeFailure\(\)/,
    'le routeur n\'efface pas l\'échec des filières au changement de route');
});

test('E2 : le bandeau dit l\'échec (role="alert", « Réessayer ») et n\'a pas de squelette sur un refus', () => {
  const s = src('components/ContextBar.vue');
  assert.match(s, /useAcademicContext\(\)/, 'le bandeau ne lit pas le module partagé');
  assert.match(s, /<template v-if="failure">[\s\S]*?role="alert"[\s\S]*?Réessayer[\s\S]*?<\/template>/);
  assert.match(s, /v-else-if="denied"[\s\S]*?v-else-if="loading"/, 'le refus passe avant le squelette');
  assert.match(s, /min-h-\[44px\]/, 'le bouton « Réessayer » fait 44 px');
});

test('E2 (Q-24-8) : BlockState a un état de plus ; ses trois états d\'origine ne bougent pas', () => {
  const s = src('components/internal/BlockState.vue');
  assert.match(s, /v-else-if="state === 'error' && failure" data-etat="erreur" data-contexte="illisible"/);
  // Audit G4 (H1, M2) : la reprise passe par `reprendre`, qui appelle `retry()` de l'échec puis relance la vue
  // (comportement contrôlé par `l4i-reprise.mjs`). Revue du 17/12 (F1) : chaque panne posée, l'une après l'autre.
  assert.match(s, /@click="reprendre"/, 'la reprise n\'a pas de gestionnaire');
  assert.match(s, /await failure\.value\.retry\(\)/, 'la reprise n\'appelle pas retry() de l\'échec');
  // Les trois états d'origine, leurs repères et leur reprise : inchangés.
  assert.match(s, /<div v-if="state === 'loading'" data-etat="chargement"/);
  assert.match(s, /<div v-else-if="state === 'empty'" data-etat="vide"/);
  assert.match(s, /<div v-else-if="state === 'error'" data-etat="erreur"[^>]*>\s*<h4 class="text-h3 text-ln-error">\{\{ title \}\}<\/h4>/);
  assert.match(s, /@click="emit\('retry'\)"/);
  // G3 (jetons `ln-*` seuls) : la branche de plus n'écrit aucune couleur brute. Celles de la branche d'origine (`#F3C6C6`,
  // `#7A2020`, seize fois dans la gestion, sans jeton) n'y sont pas recopiées. Rouge sur `79e2279`.
  const branche = s.slice(s.indexOf('data-contexte="illisible"'), s.indexOf('<div v-else-if="state === \'error\'" data-etat="erreur"'));
  assert.ok(!/\[#[0-9A-Fa-f]{3,8}\]/.test(branche), 'la branche de plus écrit une couleur brute, hors des jetons ln-*');
  // L'état de plus passe AVANT l'erreur d'origine (sinon il ne s'afficherait jamais).
  assert.ok(s.indexOf('data-contexte="illisible"') < s.indexOf('<div v-else-if="state === \'error\'" data-etat="erreur"'));
  const props = [...(s.match(/defineProps\(\{([\s\S]*?)\n\}\);/)?.[1] || '').matchAll(/^\s*(\w+):/gm)].map((m) => m[1]);
  assert.deepEqual(props, ['state', 'title', 'message', 'safeguard', 'rows', 'skeletonWidths', 'rowHeight', 'expectedCount', 'expectedLabel']);
});

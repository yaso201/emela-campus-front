// tests/l4i-reprise.mjs — L4I (MANDAT-24) · E2, constats de l'audit G4 : la reprise d'une panne du contexte relance
// la lecture de l'écran qui l'attendait.
//
// H1 : une vue qui ne lit qu'au montage (Documents, le panneau des résultats de cohorte) restait au squelette pour
// toujours après un « Réessayer » réussi — sa lecture, court-circuitée pendant la panne, n'était jamais rejouée.
// M2 : une ressource en échec pour SA raison, pendant une panne du contexte, ne pouvait plus se relire.
// A2 : une nouvelle tentative sans réponse ne se disait pas (le texte de l'alerte ne changeait pas).
// M1 : le routeur effaçait la panne des filières sur une navigation dupliquée (le même menu recliqué), sans relecture.
//
// `BlockState.vue` est compilé par `@vue/compiler-sfc` (une dépendance de `vue`, déjà là) et monté par
// `createRenderer` sur un arbre minimal : aucun DOM, aucune dépendance ajoutée. Le module compilé est écrit hors du
// dépôt (`os.tmpdir()`), ses imports réécrits vers les vrais modules du dépôt.
//   Exécution : `node --test tests/l4i-reprise.mjs` (rouge sur `ce33aef` : aucune relance après la reprise).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, compileScript } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, '..', 'src');
const VUE = pathToFileURL(path.resolve(__dirname, '..', 'node_modules', 'vue', 'index.mjs')).href;
const RESOURCE = pathToFileURL(path.join(SRC, 'composables', 'useResource.js')).href;

const vue = await import(VUE);
const { h, ref, nextTick, createRenderer } = vue;
const R = await import(RESOURCE);

async function compiler(fichier) {
  const code = readFileSync(fichier, 'utf8');
  const { descriptor } = parse(code, { filename: fichier });
  const out = compileScript(descriptor, { id: 'l4i', inlineTemplate: true });
  const js = out.content
    .replace(/from ['"]vue['"]/g, `from '${VUE}'`)
    .replace(/from ['"]\.\.\/\.\.\/composables\/useResource\.js['"]/g, `from '${RESOURCE}'`);
  const f = path.join(mkdtempSync(path.join(tmpdir(), 'l4i-reprise-')), 'BlockState.mjs');
  writeFileSync(f, js);
  return (await import(pathToFileURL(f).href)).default;
}
const BlockState = await compiler(path.join(SRC, 'components', 'internal', 'BlockState.vue'));

// Un arbre minimal : assez pour monter, lire le texte et cliquer.
function noeud(tag) { return { tag, children: [], props: {}, parent: null, text: '' }; }
const ops = {
  createElement: noeud,
  createText: (text) => ({ ...noeud('#text'), text }),
  createComment: (text) => ({ ...noeud('#comment'), text }),
  setText: (n, text) => { n.text = text; },
  setElementText: (n, text) => { n.children = [{ ...noeud('#text'), text, parent: n }]; },
  insert(child, parent, anchor) {
    if (child.parent) ops.remove(child);
    const i = anchor ? parent.children.indexOf(anchor) : -1;
    if (i >= 0) parent.children.splice(i, 0, child); else parent.children.push(child);
    child.parent = parent;
  },
  remove(child) {
    const p = child.parent;
    if (p) { p.children.splice(p.children.indexOf(child), 1); child.parent = null; }
  },
  parentNode: (n) => n.parent,
  nextSibling: (n) => (n.parent ? n.parent.children[n.parent.children.indexOf(n) + 1] || null : null),
  patchProp(n, key, _prev, next) { n.props[key] = next; },
};
const { createApp } = createRenderer(ops);
const texte = (n) => (n.tag === '#text' ? n.text : n.tag === '#comment' ? '' : n.children.map(texte).join(''));
function trouver(n, pred) {
  if (pred(n)) return n;
  for (const c of n.children) { const r = trouver(c, pred); if (r) return r; }
  return null;
}
const bouton = (racine, libelle) => trouver(racine, (n) => n.tag === 'button' && texte(n).trim().startsWith(libelle));
const attendre = async () => { await nextTick(); await new Promise((r) => setTimeout(r, 0)); await nextTick(); };

function monter(etatInitial) {
  const etat = ref(etatInitial);
  const relances = [];
  const racine = noeud('racine');
  const app = createApp({ render: () => h(BlockState, { state: etat.value, title: 'Aucune donnée', onRetry: () => relances.push(etat.value) }) });
  app.mount(racine);
  return { etat, relances, racine, demonter: () => app.unmount() };
}
const panne = (retry) => ({ title: 'Contexte illisible', phrase: 'Le serveur ne répond pas : vérifiez votre connexion, puis réessayez.', retry });

test('H1 : la panne levée par le bandeau relance la lecture de l\'écran qui l\'attendait', async () => {
  R.contextFailure.value = panne(async () => {});
  const m = monter('error');
  await attendre();
  assert.match(texte(m.racine), /Contexte illisible/);
  // Le bandeau reprend le contexte : l'échec tombe, la ressource court-circuitée repasse à « loading » sans appel.
  R.contextFailure.value = null;
  m.etat.value = 'loading';
  await attendre();
  assert.equal(m.relances.length, 1, 'la lecture de l\'écran n\'est pas relancée : squelette perpétuel');
  m.demonter();
});

test('H1 : le « Réessayer » du bloc, réussi, relance la lecture une seule fois', async () => {
  const m = monter('error');
  R.contextFailure.value = panne(async () => { R.contextFailure.value = null; m.etat.value = 'loading'; });
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  assert.equal(m.relances.length, 1, `relances : ${m.relances.length}`);
  m.demonter();
});

test('M2 et A2 : une tentative sans réponse relance la lecture propre de l\'écran, et se dit', async () => {
  R.contextFailure.value = panne(async () => {});
  const m = monter('error');
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  assert.equal(m.relances.length, 1, 'une ressource en échec pour sa raison ne se relit pas pendant la panne');
  assert.match(texte(m.racine), /Nouvelle tentative à \d{1,2} h \d{2} : toujours sans réponse\./);
  R.contextFailure.value = null;
  m.etat.value = 'loading';
  await attendre();
  assert.equal(m.relances.length, 2, 'la reprise suivante relance encore');
  m.demonter();
});

test('A1 : « Réessayer » garde le focus pendant la tentative (aria-disabled, jamais disabled)', async () => {
  let fin;
  R.contextFailure.value = panne(() => new Promise((r) => { fin = r; }));
  const m = monter('error');
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  const b = bouton(m.racine, 'Nouvelle tentative');
  assert.ok(b, 'le bouton ne dit pas la tentative en cours');
  assert.equal(b.props['aria-disabled'], 'true');
  assert.ok(!b.props.disabled, 'disabled renvoie le focus au corps de la page');
  fin();
  await attendre();
  R.contextFailure.value = null;
  m.demonter();
});

test('la panne qui passe du contexte aux filières ne relance rien ; l\'erreur propre garde sa branche', async () => {
  R.contextFailure.value = panne(async () => {});
  const m = monter('error');
  await attendre();
  R.contextFailure.value = null;
  R.scopeFailure.value = { title: 'Filières illisibles', phrase: 'La liste des filières n’a pas pu être lue : réessayez.', retry: async () => {} };
  await attendre();
  assert.equal(m.relances.length, 0);
  assert.match(texte(m.racine), /Filières illisibles/);
  R.scopeFailure.value = null;
  m.etat.value = 'error';
  await attendre();
  assert.match(texte(m.racine), /Aucune donnée/, 'sans panne, la branche d\'origine de l\'erreur');
  m.demonter();
});

// Revue des commits d'après l'audit (17/12, F1) : avec deux pannes posées, la reprise réussie du contexte laissait la
// panne des filières se dire « toujours sans réponse » alors que le serveur avait répondu, sans que la liste soit relue ;
// et la phrase d'une tentative manquée passait d'une panne à la suivante. La panne se nomme par sa SOURCE (le contexte,
// la liste des filières), jamais par son objet : une tentative manquée en pose un neuf.
//   Rouges sur `4df1109` : F1-a, F1-b, F1-d. F1-c garde la forme juste (elle tombe si l'on compare les objets).
const panneFilieres = (retry) => ({ title: 'Filières illisibles', phrase: 'La liste des filières n’a pas pu être lue : réessayez.', retry });

test('F1-a : deux pannes, le serveur revient — un clic relit le contexte PUIS la liste, rien ne se dit « sans réponse »', async () => {
  const m = monter('error');
  const appels = [];
  R.scopeFailure.value = panneFilieres(async () => { appels.push('filieres'); R.scopeFailure.value = null; });
  R.contextFailure.value = panne(async () => { appels.push('contexte'); R.contextFailure.value = null; });
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  m.etat.value = 'loading';
  await attendre();
  assert.deepEqual(appels, ['contexte', 'filieres'], 'la liste des filières n’est pas relue dans le même clic');
  assert.doesNotMatch(texte(m.racine), /toujours sans réponse/);
  assert.equal(m.relances.length, 1, `relances : ${m.relances.length}`);
  R.contextFailure.value = null; R.scopeFailure.value = null;
  m.demonter();
});

test('F1-b : le contexte revient, la liste reste illisible — « toujours sans réponse » se dit de la liste, relue', async () => {
  const m = monter('error');
  const appels = [];
  const relireFilieres = async () => { appels.push('filieres'); R.scopeFailure.value = panneFilieres(relireFilieres); };
  R.scopeFailure.value = panneFilieres(relireFilieres);
  R.contextFailure.value = panne(async () => { appels.push('contexte'); R.contextFailure.value = null; });
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  assert.deepEqual(appels, ['contexte', 'filieres']);
  assert.match(texte(m.racine), /Filières illisibles.*Nouvelle tentative à \d{1,2} h \d{2} : toujours sans réponse\./s);
  R.scopeFailure.value = null;
  m.demonter();
});

test('F1-c : une tentative manquée pose une panne NEUVE (un autre objet) — elle se dit toujours « sans réponse »', async () => {
  const m = monter('error');
  let appels = 0;
  const relire = async () => { appels += 1; R.contextFailure.value = panne(relire); };
  R.contextFailure.value = panne(relire);
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  assert.equal(appels, 1, 'la même panne est reprise une seule fois par clic');
  assert.match(texte(m.racine), /Contexte illisible.*toujours sans réponse\./s);
  assert.equal(m.relances.length, 1);
  R.contextFailure.value = null;
  m.demonter();
});

test('F1-d : la phrase d’une tentative manquée ne passe pas à la panne suivante', async () => {
  const m = monter('error');
  R.scopeFailure.value = panneFilieres(async () => {});
  R.contextFailure.value = panne(async () => {});
  await attendre();
  bouton(m.racine, 'Réessayer').props.onClick();
  await attendre();
  assert.match(texte(m.racine), /Contexte illisible.*toujours sans réponse/s);
  // Le bandeau reprend le contexte ; la liste des filières, elle, n'a pas été relue.
  R.contextFailure.value = null;
  await attendre();
  assert.match(texte(m.racine), /Filières illisibles/);
  assert.doesNotMatch(texte(m.racine), /toujours sans réponse/, 'la liste n’a pas été relue : rien ne dit qu’elle est sans réponse');
  R.scopeFailure.value = null;
  m.demonter();
});

// Revue (17/12) : une alerte se relit ENTIÈRE à chaque changement (`role="alert"` vaut `aria-atomic="true"`). Le libellé
// du bouton change pendant la tentative : dans la région, il faisait relire toute l'alerte au clic, puis au retour.
// Rouge sur `5265d48`.
test('Revue (A1, A2) : seule la phrase de la panne est annoncée ; le bouton reste hors de la région', async () => {
  R.contextFailure.value = panne(async () => {});
  const m = monter('error');
  await attendre();
  const b = bouton(m.racine, 'Réessayer');
  assert.ok(b);
  for (let n = b.parent; n; n = n.parent) assert.notEqual(n.props.role, 'alert', 'le bouton est dans la région annoncée');
  const alerte = trouver(m.racine, (n) => n.props && n.props.role === 'alert');
  assert.ok(alerte, 'la panne n’est plus annoncée');
  assert.match(texte(alerte), /Contexte illisible.*Le serveur ne répond pas/s);
  R.contextFailure.value = null;
  m.demonter();
});

test('M1 : le routeur n\'efface la panne des filières que sur une navigation réussie vers une autre page', () => {
  const routeur = readFileSync(path.join(SRC, 'router.js'), 'utf8').replace(/\/\/.*$/gm, '');
  const m = /router\.afterEach\(\(([^)]*)\)\s*=>\s*\{?([^;]*clearScopeFailure\(\)[^;]*)/.exec(routeur);
  assert.ok(m, 'afterEach n\'efface plus la panne des filières');
  const [, args, corps] = m;
  assert.match(args, /failure/, 'afterEach ne lit pas l\'échec de la navigation');
  assert.match(corps, /!\s*failure/, 'une navigation échouée ou dupliquée efface la panne');
  assert.match(corps, /to\.path\s*!==\s*from\.path/, 'le même écran (requête ou ancre) efface la panne');
});

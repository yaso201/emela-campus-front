// tests/leg-coquille.mjs — LEG (MANDAT-33) · lot A : la coquille attend la session et le contexte ; un refus global
// tient, puis tombe quand on peut relire (D-GESTION-APPEL-SANS-CONTEXTE-01, D-GESTION-CONTEXTE-REFUS-SESSION-01).
//
// Les vrais modules, sous node, sur le simulacre (`?simulate=denied`, comme `l4i-contexte.mjs`) ; la coquille lue par
// l'arbre de son gabarit (`@vue/compiler-sfc`), jamais par un numéro de ligne (V-LEARN-M24-08). Modules importés
// entiers : chaque test échoue seul sur `main` (`07eac1b`), où les exports manquent et le refus de page remplace le
// refus global.
//   Exécution : `node --test tests/leg-coquille.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

globalThis.location = { search: '', href: 'http://gestion.test/' };
globalThis.history = { replaceState() {} };
const simuler = (etat) => { globalThis.location.search = etat ? `?simulate=${etat}` : ''; };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');

const R = await import('../src/composables/useResource.js');
const C = await import('../src/composables/useAcademicContext.js?leg-coquille');
const { denied } = await import('../src/api/client.js');

/** Les éléments d'un arbre de gabarit, à plat, avec leur parent. */
function elements(node, parent = null, out = []) {
  for (const child of node.children || []) {
    if (child.type === 1) { out.push({ el: child, parent }); elements(child, child, out); }
  }
  return out;
}
const directive = (el, nom) => (el.props || []).find((p) => p.type === 7 && p.name === nom);

test('A1 : coquilleReglee — ni session ni contexte : pas de vue ; lus, en échec ou refusés : la vue', () => {
  assert.equal(typeof C.coquilleReglee, 'function', 'coquilleReglee manque');
  const base = { sessionPrete: false, sessionEchec: false, contextePret: false, contexteEchec: false, contexteRefuse: false };
  assert.equal(C.coquilleReglee(base), false);
  assert.equal(C.coquilleReglee({ ...base, sessionPrete: true }), false, 'session lue, contexte pas encore');
  assert.equal(C.coquilleReglee({ ...base, contextePret: true }), false, 'contexte lu, session pas encore');
  assert.equal(C.coquilleReglee({ ...base, sessionPrete: true, contextePret: true }), true);
  assert.equal(C.coquilleReglee({ ...base, sessionPrete: true, contexteEchec: true }), true, 'un échec dit règle');
  assert.equal(C.coquilleReglee({ ...base, sessionEchec: true, contexteRefuse: true }), true, 'un refus règle');
});

test('A1 : la coquille ne rend <router-view> qu\'après la session et le contexte (arbre du gabarit)', () => {
  const sfc = parse(src('App.vue'));
  const tous = elements(sfc.descriptor.template.ast);
  const vue = tous.find(({ el }) => el.tag === 'router-view');
  assert.ok(vue, 'aucun <router-view>');
  assert.ok(directive(vue.el, 'else'), '<router-view> n\'est plus la branche v-else');
  // Les branches qui précèdent <router-view> dans la même chaîne v-if / v-else-if.
  const freres = (vue.parent || sfc.descriptor.template.ast).children.filter((c) => c.type === 1);
  const chaine = [];
  for (let i = freres.indexOf(vue.el) - 1; i >= 0; i -= 1) {
    const d = directive(freres[i], 'else-if') || directive(freres[i], 'if');
    if (!d) break;
    chaine.push(d.exp.content);
    if (d.name === 'if') break;
  }
  assert.ok(chaine.some((e) => /!\s*coquillePrete/.test(e)), 'aucune branche d\'attente sur coquillePrete avant la vue');
  assert.ok(chaine.some((e) => /sessionEnEchec/.test(e)), 'l\'échec de la session ne se dit pas avant la vue');
  assert.match(sfc.descriptor.scriptSetup.content, /coquilleReglee\(/, 'coquillePrete n\'est pas calculée par coquilleReglee');
});

test('A1 : la phrase d\'une session qui n\'a pas pu s\'ouvrir se rédige d\'après le statut', () => {
  assert.equal(typeof C.sessionFailurePhrase, 'function', 'sessionFailurePhrase manque');
  const TECHNIQUE = /Failed|Error|Traceback|exception|undefined|null/;
  for (const err of [new TypeError('Failed to fetch'), { status: 502, message: 'Traceback…' }, { status: 417 }]) {
    const p = C.sessionFailurePhrase(err);
    assert.ok(p && !TECHNIQUE.test(p), `phrase technique ou vide : ${p}`);
  }
});

test('A2 : un refus de PAGE ne remplace pas un refus GLOBAL', async () => {
  const global = Object.assign(new Error('Session requise.'), { code: 'PERMISSION_DENIED', globalDenial: true });
  R.denial.value = global;
  try {
    const page = R.useResource(async () => { throw denied('Refusé sur cette page.'); });
    await page.load({ academic_year: 'AY-1' });
    assert.equal(page.state.value, 'denied', 'la ressource reste refusée');
    assert.equal(R.denial.value, global, 'le refus de page a remplacé le refus global');
  } finally { R.denial.value = null; }
});

test('A2 : un contexte refusé est relu ; lu, le refus tombe ; encore refusé, il tient', async () => {
  assert.equal(typeof C.relireApresRefus, 'function', 'relireApresRefus manque');
  R.denial.value = null;
  try {
    const ctx = C.useAcademicContext();
    simuler('denied');
    await ctx.load();
    assert.ok(R.denial.value?.globalDenial, 'le refus du contexte n\'est pas global');
    assert.equal(ctx.denied.value, true);

    // Toujours refusé : la relecture pose le refus neuf, la coquille le dit encore.
    let ouvertures = 0;
    const ouvrir = async () => { ouvertures += 1; };
    assert.equal(await C.relireApresRefus(ouvrir, () => true), false);
    assert.ok(R.denial.value?.globalDenial, 'le refus a disparu alors que le serveur refuse toujours');
    assert.equal(ouvertures, 1, 'la session n\'a pas été relue');

    // Reconnecté : la relecture lit le contexte, le refus tombe, le contexte est prêt.
    simuler('');
    assert.equal(await C.relireApresRefus(ouvrir, () => true), true);
    assert.equal(R.denial.value, null, 'le refus global tient encore après une lecture réussie');
    assert.equal(ctx.denied.value, false);
    assert.equal(ctx.ready.value, true);

    // Sans refus global, rien n'est relu.
    assert.equal(await C.relireApresRefus(ouvrir, () => true), false);
    assert.equal(ouvertures, 2, 'une relecture sans refus global');
  } finally { simuler(''); R.denial.value = null; }
});

test('A2 : un refus de la SESSION tient tant que la session est refusée, contexte lu ou non', async () => {
  R.denial.value = null;
  const refusSession = () => Object.assign(new Error('Session requise.'), { code: 'PERMISSION_DENIED', globalDenial: true });
  try {
    R.denial.value = refusSession();
    // La session est encore refusée : l'ouverture pose un refus neuf (comme `useSession.open`).
    const toujoursRefusee = async () => { R.denial.value = refusSession(); };
    assert.equal(await C.relireApresRefus(toujoursRefusee, () => false), false);
    assert.ok(R.denial.value?.globalDenial, 'le refus de la session est tombé alors qu\'elle est refusée');
    // Reconnecté : l'ouverture réussit ; le refus d'avant tombe, et lui seul.
    let prete = false;
    const ouvre = async () => { prete = true; };
    assert.equal(await C.relireApresRefus(ouvre, () => prete), true);
    assert.equal(R.denial.value, null, 'le refus de la session tient après une ouverture réussie');
  } finally { R.denial.value = null; }
});

test('A2 : la coquille relit après un refus au changement de route', () => {
  const s = parse(src('App.vue')).descriptor.scriptSetup.content;
  const montre = s.match(/watch\(\(\) => route\.fullPath,[\s\S]*?\n\}\);/);
  assert.ok(montre, 'l\'observateur de route manque');
  assert.match(montre[0], /relireApresRefus\(open,/, 'le changement de route ne relit pas après un refus');
  assert.match(montre[0], /clearDenial\(\)/, 'le refus de page ne tombe plus au changement de route');
});

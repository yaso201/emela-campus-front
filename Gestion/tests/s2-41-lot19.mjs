// tests/s2-41-lot19.mjs — S2, MANDAT-41, lot 19 : l'année et le semestre se choisissent dans une liste ; la phrase du bandeau est vraie ou se tait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

globalThis.location = new URL('http://gestion.test/');
globalThis.history = { replaceState: (_, __, u) => { globalThis.location = new URL(u); } };
const { jouerEcran, texteRendu, calme } = await import('./s1-structure-ecran.mjs');
const C = await import('../src/composables/useAcademicContext.js');
const { adaptContext } = await import('../src/api/session.js');

const SEMESTRES = [['S1', 'S1'], ['LIS', 'LIS-S6-STAGE'], ['S2', 'S2']].map(([id, label]) => ({ id, label }));
async function bandeau({ term = null, enCours = [], yearTerms = SEMESTRES } = {}) {
  const choix = [];
  const e = await jouerEcran('components/ContextBar.vue', { 'useAcademicContext.js': { useAcademicContext: () => ({
    failure: Vue.ref(null), denied: Vue.ref(false), retry() {}, years: Vue.ref([{ id: 'A', label: '2026-2027' }, { id: 'B', label: '2025-2026' }]), yearTerms: Vue.ref(yearTerms),
    candidateTerms: Vue.ref(enCours.length ? enCours : yearTerms), plusieursEnCours: Vue.ref(enCours.length > 1), setYear: (v) => choix.push(['année', v]), setTerm: (v) => choix.push(['semestre', v]),
  }) } });
  return { e, choix, texte: await texteRendu('components/ContextBar.vue', { ...e.l, loading: false, note: '', year: { id: 'A', label: '2026-2027' }, term }) };
}

test('le bandeau propose les deux listes ; sans semestre, il le demande et met devant ceux qui sont en cours', async () => {
  const sans = await bandeau({ enCours: SEMESTRES.slice(0, 2) });
  assert.match(sans.texte, /Année 2026-2027 Année 2025-2026 Choisir le semestre… S1 LIS-S6-STAGE S2/);
  assert.deepEqual(sans.e.lire('enCours').map((t) => t.id), ['S1', 'LIS']);
  assert.deepEqual(sans.e.lire('autres').map((t) => t.id), ['S2']);
  const avec = await bandeau({ term: SEMESTRES[2] });
  assert.doesNotMatch(avec.texte, /Choisir/);
  assert.deepEqual(avec.e.lire('enCours'), [], 'une année sans semestre en cours n’en annonce pas');
  assert.doesNotMatch((await bandeau({ yearTerms: [] })).texte, /semestre/i);
  avec.e.l.setTerm('S1'); avec.e.l.setYear('B');
  assert.deepEqual(avec.choix, [['semestre', 'S1'], ['année', 'B']]);
});

test('la phrase du semestre courant ne s’affiche pas sous un autre semestre', async () => {
  const c = C.useAcademicContext();
  await c.load();
  assert.match(c.note.value, /10 septembre/);
  c.setTerm('T-2'); await calme();
  assert.equal(c.note.value, '');
  c.setTerm('T-1'); await calme();
  assert.match(c.note.value, /10 septembre/);
});

test('sans année courante désignée, le bandeau le dit sans vocabulaire d’installation', () => {
  const rendu = { years: [], terms: [], current_academic_year: null, current_term: null, context_phrase: 'Aucune année n’est DÉSIGNÉE (runbook : Education Settings).' };
  assert.match(adaptContext({ ...rendu, current_year_designated: false }).note, /^Aucune année courante n’est désignée : vérifiez l’année choisie\./);
  assert.equal(adaptContext({ ...rendu, current_year_designated: true, context_phrase: 'Année académique 2026-2027.' }).note, 'Année académique 2026-2027.');
});

test('un jury ne s’ouvre pas sans semestre, et la page dit où le choisir', async () => {
  const page = async (term) => {
    const params = Vue.ref({ academic_year: '2026-2027', term });
    const { l } = await jouerEcran('views/DeliberationView.vue', { 'useSession.js': { useSession: () => ({ can: () => true }) }, 'vue-router': { useRoute: () => ({ query: {} }), useRouter: () => ({ push() {}, replace() {} }) },
      'useAcademicContext.js': { useAcademicContext: () => ({ params, terms: Vue.ref([{ id: '2026-2027 (S1)', label: 'S1' }]) }) },
      'deliberation.js': { ...await import('../src/api/deliberation.js'), listDeliberations: async () => ({ items: [] }) } });
    await calme();
    return { l, texte: await texteRendu('views/DeliberationView.vue', { ...l, params }) };
  };
  assert.match((await page(null)).texte, /Ouvrir une délibération… Un jury porte sur un semestre : choisissez-le en haut de la page\./);
  const avec = await page('2026-2027 (S1)');
  assert.doesNotMatch(avec.texte, /choisissez-le en haut/);
  assert.equal(avec.l.termLabel('2026-2027 (S1)'), 'Semestre 1');
});

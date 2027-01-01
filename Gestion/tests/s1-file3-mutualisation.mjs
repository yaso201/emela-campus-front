// S1 — MANDAT-40, lot 16 (T4-46) : le taux de mutualisation se lit dans le dossier de réorientation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

const contexte = (id = 'S1-26') => ({ useAcademicContext: () => ({ params: Vue.ref({}), years: Vue.ref([]),
  terms: Vue.ref([{ id: 'S1-26', label: 'Semestre 1' }, { id: 'S2-26', label: 'Semestre 2' }]), term: Vue.ref({ id }) }) });
const rendu = (p) => ({ rate: 50, total_ects: 12, shared_ects: 6, semestre: p.semestre, note: '',
  ues: [{ ue: 'A', label: 'Algèbre', ects: 6, shared: false }, { ue: 'B', label: 'Bases', ects: 6, shared: true }] });
const jouer = (lecture, props = {}) => {
  const appels = [];
  return jouerEcran('views/dossiers/MutualisationPanel.vue', {
    'useAcademicContext.js': contexte(),
    'dossiers-read.js': { getMutualizationRate: async (p) => { appels.push(p); return lecture(p); } },
  }, { origine: 'LIS', visee: 'LRC', ...props }).then((r) => ({ ...r, appels }));
};

test('le taux du couple de filières se lit au semestre du contexte, unités communes d’abord', async () => {
  const { lire, appels } = await jouer(rendu);
  assert.deepEqual(appels, [{ origin_program: 'LIS', target_program: 'LRC', semestre: 'S1-26' }]);
  assert.equal(lire('etat'), 'ready');
  assert.deepEqual(lire('unites').map((u) => u.ue), ['B', 'A']);
});

test('un taux déjà constaté ouvre son semestre, même hors de l’année du bandeau', async () => {
  const { lire, appels } = await jouer(rendu, { constat: 'S2-25' });
  assert.equal(appels[0].semestre, 'S2-25');
  assert.equal(lire('semestres')[0].id, 'S2-25');
});

test('changer de semestre relit, et la réponse en retard ne s’affiche pas', async () => {
  const attente = {};
  const { l, lire } = await jouer((p) => new Promise((r) => { attente[p.semestre] = () => r(rendu(p)); }));
  l.semestre.value = 'S2-26';
  await calme();
  attente['S2-26'](); await calme();
  attente['S1-26'](); await calme();
  assert.equal(lire('taux').semestre, 'S2-26');
});

test('hors de la commission, le panneau n’existe pas ; une panne, elle, se dit', async () => {
  const refus = await jouer(() => { throw Object.assign(new Error('Réservé.'), { code: 'PERMISSION_DENIED' }); });
  assert.equal(refus.lire('refuse'), true);
  const panne = await jouer(() => { throw new Error('Coupure.'); });
  assert.equal(panne.lire('refuse'), false);
  assert.equal(panne.lire('erreur'), 'Coupure.');
});

test('le constat rangé en JSON s’écrit en clair dans les faits du dossier', async () => {
  const constat = JSON.stringify({ rate: 50, ues: rendu({}).ues, note: 'x' });
  const { lire } = await jouerEcran('views/dossiers/FactsPanel.vue', {}, { detail: { mutualization_detail: constat }, labels: {} });
  assert.deepEqual(lire('filled')[0].value, ['Bases · 6 ECTS · en commun', 'Algèbre · 6 ECTS · origine seule']);
  const sans = await jouerEcran('views/dossiers/FactsPanel.vue', {}, { detail: { mutualization_detail: '{"rate": null, "note": "Taux non calculable."}' }, labels: {} });
  assert.equal(sans.lire('filled')[0].value, 'Taux non calculable.');
});

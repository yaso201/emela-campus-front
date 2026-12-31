// S1 — MANDAT-40, lot 60 : l'année d'accueil d'une réorientation est une année ouverte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

globalThis.location = { search: '', hash: '#/dossiers' }; // la vue lit l'adresse de la page

test('la décision ne propose pas une année close', async () => {
  const { lire } = await jouerEcran('views/DossiersView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}), terms: Vue.ref([]), term: Vue.ref(null),
      years: Vue.ref([{ id: '2027-2028', label: '2027-2028', closed: false }, { id: '2026-2027', label: '2026-2027', closed: true }]) }) },
    'useResource.js': { useResource: () => ({ state: Vue.ref('empty'), data: Vue.ref(null), error: Vue.ref(null), load: async () => {}, reload: () => {} }) },
    'useSession.js': { useSession: () => ({ can: () => true, me: Vue.ref({}), user: Vue.ref(null) }) },
  });
  assert.deepEqual(lire('choices').years, [{ value: '2027-2028', label: '2027-2028' }]);
});

test('sans semestre offert, l’écran dit pourquoi la liste est vide', async () => {
  const { lire, l } = await jouerEcran('views/dossiers/ActsPanel.vue', {
    'dossiers.js': { listTargetTerms: async () => ({ terms: [] }) },
  }, { kind: 'reorientation', acts: [], choices: { years: [], levels: [], target_program: 'LRC' } });
  await calme();
  const champs = (lire('FIELDS') || l.FIELDS || {}).decideReorientation;
  assert.match(champs.find((f) => f.key === 'target_academic_term').empty, /n’offre aucun semestre/);
});

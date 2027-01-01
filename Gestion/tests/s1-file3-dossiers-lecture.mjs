// S1 — MANDAT-40, lot 61 : un dossier nomme les personnes et les rôles, et l'issue se choisit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';
import { nomDuRole } from '../src/views/dossiers/roles.js';

globalThis.location = { search: '', hash: '#/dossiers' }; // la vue lit l'adresse de la page

test('le fil porte le nom et la date, pas l’adresse électronique', async () => {
  const dossier = { name: 'COA-1', detail: { instructed_by: 'em@lanem.test' }, detail_labels: { instructed_by: 'Awa Dossou' },
    chain: [{ key: 'depot', label: 'Déposée', status: 'done', actor: null, date: '2026-12-31' },
      { key: 'instruction', label: 'Instruite', status: 'done', actor: 'em@lanem.test', date: '2027-01-04' }] };
  const lectures = [{ items: [{ name: 'COA-1', kind: 'conge', chain: [] }] }, dossier];
  const { lire, l } = await jouerEcran('views/DossiersView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}), terms: Vue.ref([]), term: Vue.ref(null), years: Vue.ref([]) }) },
    'useResource.js': { useResource: (f) => ({ state: Vue.ref('ready'), data: Vue.ref(f.name === 'getDossier' ? lectures[1] : lectures[0]),
      error: Vue.ref(null), load: async () => {}, reload: () => {} }) },
    'dossiers-read.js': { listDossiers: function listDossiers() {}, getDossier: function getDossier() {} },
    'useSession.js': { useSession: () => ({ can: () => true, me: Vue.ref({}), user: Vue.ref(null) }) },
  });
  l.selectedId.value = 'COA-1';
  const [depot, instruction] = lire('fil');
  assert.equal(instruction.actor, 'Awa Dossou');
  assert.match(instruction.date, /4 janv/);
  assert.ok(depot.date);
});

test('une décision à plusieurs issues n’en choisit aucune d’avance', async () => {
  const { lire, l } = await jouerEcran('views/dossiers/ActsPanel.vue', {}, { available: [], blocked: [], waitingRoles: ['Education Manager'] });
  const decider = { act: 'decideCoaRequest', outcomes: ['Approuvée', 'Rejetée'], requires_reason: false };
  l.start(decider);
  assert.equal(lire('outcome'), '');
  assert.equal(l.sansIssue(decider), true, 'le bouton attend');
  l.outcome.value = 'Rejetée';
  assert.equal(l.sansIssue(decider), false);
  l.start({ ...decider, outcomes: ['Approuvée'] });
  assert.equal(lire('outcome'), 'Approuvée', 'une seule issue : rien à choisir');
  assert.equal(lire('waiting'), 'Le dossier attend : Responsable de la scolarité.');
});

test('DEC-367 : un rôle se lit par son nom d’usage, dans l’en-tête aussi', () => {
  assert.deepEqual(['Education Manager', 'Program Manager', 'Directeur des Études'].map(nomDuRole),
    ['Responsable de la scolarité', 'Responsable de programme', 'Directeur des Études']);
  assert.match(readFileSync(path.join(racine, 'App.vue'), 'utf8'), /:roles="roles\.map\(nomDuRole\)"/);
});

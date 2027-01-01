// S1 — MANDAT-40, lot 63 (E-42) : la file « À traiter » lit la forme du serveur. Vu au vrai serveur : une ligne sans acte ni
// personne, le bouton d'ouverture sans effet, et les actes attendus des autres rôles comptés pour soi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { FILE_DOMAINES, adresseDe, ligneDeFile } from '../src/api/queues.js';
import { NAV_ITEMS } from '../src/nav.js';

// Relevé du serveur, le 31/12.
const LIGNE = { domain: 'reorientation', doctype: 'Reorientation Request', name: 'REOR-2026-00003', student: 'E261100010', student_name: 'Ama K.',
  status: 'En commission', act: 'statuer en commission de réorientation', waiting_for_roles: ['Directeur des Études'], instructed_by: null, deadline: null,
  created: '2026-12-31 06:55:27.534875' };
const CONGE = { ...LIGNE, domain: 'coa', doctype: 'Academic Leave Request', name: 'COA-1', act: 'instruire la demande', status: 'Soumise',
  deadline: { due_on: '2026-12-01', state: 'échue' } };

async function file(droits, pousses = []) {
  const { l, lire } = await jouerEcran('views/WorkQueueView.vue', {
    'useSession.js': { useSession: () => ({ can: (k) => droits.includes(k) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}) }) },
    'vue-router': { useRouter: () => ({ push: (r) => pousses.push(r) }) },
    'queues.js': { FILE_DOMAINES, adresseDe, listWorkQueue: async () => ({ items: [LIGNE, CONGE].map(ligneDeFile) }) } });
  await calme();
  return { l, lire };
}

test('chaque ligne dit l’acte, la personne et l’échéance', async () => {
  const { l, lire } = await file(['read:dossiers']);
  assert.deepEqual(lire('affiches').map((i) => [i.title, i.subtitle, i.statusLabel, i.due, i.overdue]), [
    ['Statuer en commission de réorientation', 'Ama K. · REOR-2026-00003', 'En commission', 'depuis le 31/12/2026', false],
    ['Instruire la demande', 'Ama K. · COA-1', 'Soumise', 'échéance le 01/12/2026', true]]);
  lire('select')(lire('items')[0].id);
  assert.match(await texteRendu('views/WorkQueueView.vue', l), /Statuer en commission de réorientation Ama K\. · REOR-2026-00003/);
});

test('ouvrir mène au dossier ; sans droit sur l’écran, on le dit', async () => {
  const pousses = [];
  const { l, lire } = await file(['read:dossiers'], pousses);
  lire('openDomain')(lire('items')[0]);
  assert.deepEqual(pousses, [{ path: '/dossiers', query: { numero: 'REOR-2026-00003' } }]);
  lire('select')(lire('items')[0].id);
  assert.match(await texteRendu('views/WorkQueueView.vue', l), /Ouvrir dans « Dossiers »/);
  const ferme = await file([]);
  ferme.lire('select')(ferme.lire('items')[0].id);
  assert.match(await texteRendu('views/WorkQueueView.vue', ferme.l), /pas ouvert à votre rôle/);
});

test('un filtre garde le compte des autres domaines', async () => {
  const { lire } = await file(['read:dossiers']);
  lire('setDomain')('coa');
  assert.deepEqual(lire('affiches').map((i) => i.name), ['COA-1']);
  assert.deepEqual(lire('filters').map((f) => [f.key, f.count]), [['all', 2], ['coa', 1], ['reorientation', 1]]);
});

test('chaque domaine du serveur a son écran dans la navigation', () => {
  const serveur = ['corrections_notes', 'reliquats', 'coa', // S2 — MANDAT-41, lot 33 : corrections_notes
     // S2 — MANDAT-41, lot 8 (DEC-370) : reliquats
    'retour_conge', 'releves', 'notes', 'reorientation', 'demission', 'abandon', 'justificatifs', 'modifications_note', 'discipline',
    'maquettes', 'service', 'diplomation', 'deliberations', 'verifications', // S2 — MANDAT-42 (E-42-5) : verifications
    'groupes_departs', 'support']; // S2 — MANDAT-41, lot 6 (DEC-394)
  assert.deepEqual(Object.keys(FILE_DOMAINES).sort(), serveur.sort());
  for (const d of serveur) assert.ok(NAV_ITEMS.some((n) => n.key === FILE_DOMAINES[d].ecran), d);
});

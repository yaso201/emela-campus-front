// S2 — MANDAT-41, lot 29 : qui instruit ou décide un congé ouvre le justificatif, et le refus porte un motif que l'étudiant lit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

globalThis.location = { search: '', hash: '#/dossiers' }; // la vue lit l'adresse de la page

const faits = async (detail, labels = {}) => (await jouerEcran('views/dossiers/FactsPanel.vue', {}, { detail, labels })).l;
const actes = (available) => jouerEcran('views/dossiers/ActsPanel.vue', { 'dossiers.js': {} }, { available, blocked: [], waitingRoles: [], busy: false, choices: {} });

test('le justificatif se montre sous son nom, et la pièce absente se dit', async () => {
  const l = await faits({ attachment: '/private/files/certificat.pdf' }, { attachment: 'certificat.pdf' });
  assert.match(await texteRendu('views/dossiers/FactsPanel.vue', l), /Pièce jointe certificat\.pdf/);
  const vide = await faits({ attachment: null, reason: 'Santé' });
  assert.match(await texteRendu('views/dossiers/FactsPanel.vue', vide), /Non renseignés : pièce jointe/);
});

test('décider un congé ou un retour : le motif s’écrit, sans être exigé', async () => {
  for (const act of ['decideCoaRequest', 'decideLeaveReturnRequest']) {
    const acte = { act, outcomes: ['Approuvée', 'Rejetée'], requires_reason: false };
    const { l } = await actes([acte]);
    l.start(acte);
    await calme();
    assert.match(await texteRendu('views/dossiers/ActsPanel.vue', { ...l, available: [acte], blocked: [] }), /Motif \(facultatif, l’étudiant le lit\)/);
  }
});

test('seul un fichier de l’institut devient un lien : une adresse saisie autrefois reste du texte', () => {
  const vue = readFileSync(new URL('../src/views/dossiers/FactsPanel.vue', import.meta.url), 'utf8');
  assert.match(vue, /<a v-if="row\.key === 'attachment' && row\.value\.startsWith\('\/private\/files\/'\)"/);
});

test('un acte enregistré se dit, et son formulaire se referme', async () => {
  const dossier = { name: 'REOR-1', domain: 'reorientation', kind_label: 'Réorientations', student_name: 'Awa Sossa', status: 'En commission', detail: {}, detail_labels: {}, machine: {}, chain: [],
    available_acts: [{ act: 'addCommissionMember', outcomes: null, requires_reason: false }], blocked_acts: [], waiting_for_roles: [] };
  const recus = [];
  const { l, lire } = await jouerEcran('views/DossiersView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}), terms: Vue.ref([]), term: Vue.ref(null), years: Vue.ref([]) }) },
    'useSession.js': { useSession: () => ({ can: () => true, me: Vue.ref({}), user: Vue.ref(null) }) },
    'dossiers-read.js': { listDossiers: async () => ({ items: [{ ...dossier, kind: 'reorientation' }], kinds: ['reorientation'] }), getDossier: async () => dossier },
    'dossiers.js': { addCommissionMember: async (p) => { recus.push(p); if (p.member_user === 'refus') throw new Error('Siège déjà pourvu.'); } } });
  await calme();
  l.selectedId.value = 'REOR-1';
  await calme();
  const poser = async (member_user) => { await l.onAct({ act: dossier.available_acts[0], libelle: 'Ajouter un membre de la commission', outcome: '', reason: '', values: { member_role: 'X', member_user } }); await calme(); };
  await poser('a');
  assert.deepEqual([recus.length, lire('faits'), lire('fait')], [1, 1, 'Ajouter un membre de la commission (REOR-1).']);
  await poser('refus');
  assert.deepEqual([lire('faits'), lire('fait'), lire('actError')], [1, '', 'Siège déjà pourvu.'], 'refusé : la saisie reste, et rien ne se dit enregistré');
  const vue = readFileSync(new URL('../src/views/DossiersView.vue', import.meta.url), 'utf8');
  assert.match(vue, /<ActsPanel [^>]*:key="detailOf\.name \+ '·' \+ faits"/);
});

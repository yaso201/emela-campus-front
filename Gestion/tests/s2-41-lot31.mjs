// S2 — MANDAT-41, lot 31 : la diplomation jouée à l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran, calme, texteRendu } from './s1-structure-ecran.mjs';
import { adresseDe, ligneDeFile } from '../src/api/queues.js';

const dossier = (x) => ({ name: 'GRAD-1', student: 'E1', student_name: 'Fictive', program: 'LIC', program_label: 'Licence', presented: true, eligible: true, conditions: [],
  documents: [], jury: { opened: false, members: [] }, available_acts: [], annual_average: 12, ...x });

test('ajourné : l’écran dit la suite du dossier, pas une émission', async () => {
  const e = await jouerEcran('views/GraduationView.vue', { 'graduation.js': { listGraduationDossiers: async () => ({
    items: [dossier({ status: 'Ajourné', decision: 'Ajourné' }), dossier({ name: 'GRAD-2', status: 'Diplômé', decision: 'Diplômé' })], outcomes: [], count: 2, eligible: 2, decided: 2 }) } });
  await calme();
  assert.match(e.lire('hint'), /apporte son complément.*rouvre le dossier/);
  assert.doesNotMatch(e.lire('hint'), /attestation sous 15 jours/);
  e.l.select('GRAD-2');
  await calme();
  assert.match(e.lire('hint'), /attestation sous 15 jours/);
});

test('« À traiter » mène au jury dont les reliquats restent à enregistrer ; un reliquat s’ouvre toujours par son numéro', () => {
  const jury = ligneDeFile({ domain: 'reliquats', doctype: 'Deliberation', name: 'DELIB-9', act: 'enregistrer les reliquats décidés par le jury (1 étudiant)', program: 'LIC' });
  assert.deepEqual(adresseDe(jury), { jury: 'DELIB-9' });
  assert.deepEqual(adresseDe(ligneDeFile({ domain: 'reliquats', doctype: 'UE Debt', name: 'RLQ-1', act: 'valider' })), { numero: 'RLQ-1' });
});

const fiche = await import('../src/composables/useFiche.js');
const JURYS = [{ name: 'D1', program: 'LIC', program_label: 'Licence', academic_term: '2026-2027 (S1)', to_record: 0 },
  { name: 'D2', program: 'LIC', program_label: 'Licence', academic_term: '2026-2027 (S2)', to_record: 1 }, { name: 'D3', program: 'LIC', program_label: 'Licence', to_record: 2 }];
async function reliquats({ query = {}, peut = () => true } = {}) {
  const lus = [];
  const e = await jouerEcran('views/ReliquatsView.vue', { 'useSession.js': { useSession: () => ({ can: peut }) }, 'useFiche.js': { ...fiche, lienDirect: () => query },
    'reliquats.js': { listDebts: async () => ({ items: [], count: 0, counts: {} }), listDebtDeliberations: async () => ({ items: JURYS }),
      listDebtCandidates: async ({ deliberation }) => { lus.push(deliberation); return { deliberation, items: [], default_deadlines: { Condition: '2027-09-01' }, deadline_source: '' }; } } });
  await calme(); await calme();
  return { ...e, lus, vu: () => texteRendu('views/ReliquatsView.vue', e.l) };
}

test('ouvert depuis « À traiter », l’enregistrement porte sur ce jury ; sinon, sur le premier qui attend', async () => {
  const demande = await reliquats({ query: { jury: 'D3' } });
  assert.deepEqual(demande.lus, ['D3']);
  assert.match(await demande.vu(), /Licence · 2 étudiants à enregistrer/);
  const seul = await reliquats();
  assert.deepEqual(seul.lus, [], 'sans demande, rien ne s’ouvre');
  assert.doesNotMatch(await seul.vu(), /Aucun étudiant n’a d’UE en dette/, 'un jury peut en avoir laissé');
  await seul.l.ouvrirPrescription();
  assert.deepEqual(seul.lus, ['D2']);
});

test('qui n’enregistre pas les reliquats n’ouvre pas leur enregistrement', async () => {
  assert.deepEqual((await reliquats({ query: { jury: 'D3' }, peut: (d) => d !== 'prescribe:debts' })).lus, []);
});

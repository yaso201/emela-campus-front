// S1 — MANDAT-40, lot 45 : le conseil pédagogique lit les chiffres du serveur, et les seuils du règlement (9.1, 9.2 : plus
// de 10, plus de 15). La réponse passe par le vrai adaptateur, comme en service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { adaptAbsence, adaptCandidates } from '../src/api/council.js';

const api = await import('../src/api/council.js');
const session = (peut = () => true) => ({ useSession: () => ({ can: peut }) });
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027', term: 'T-1' }) }) };
const CANDIDATS = { academic_term: 'T-1', count: 2, candidates: [
  { student: 'E-1', student_name: 'Ama K.', criteria_snapshot: 's1', criteria: [{ kind: 'retard_ects', value: 22 }, { kind: 'absences_seances', value: 12 }] },
  { student: 'E-2', student_name: 'Jo A.', criteria_snapshot: 's2', criteria: [{ kind: 'ue_en_detresse', value: 5.5 }, { kind: 'ue_en_detresse', value: 4.25 }] }] };
const candidats = () => jouerEcran('views/CouncilCandidatesView.vue', { 'useSession.js': session(), 'useAcademicContext.js': contexte,
  'council.js': { ...api, listCouncilCandidates: async () => adaptCandidates(CANDIDATS) } });

test('chaque critère franchi montre son chiffre ; un critère non franchi, un tiret', async () => {
  const vu = await texteRendu('views/CouncilCandidatesView.vue', (await candidats()).l);
  assert.match(vu, /E-1 22 ° — ° 12 /);
  assert.match(vu, /E-2 — ° 4,25 ° 2 unités sous 6 — /);
  assert.doesNotMatch(vu, /\/ mod\.|Conseil antérieur/);
  assert.match(vu, /Plus de dix séances/);
});

test('une puce filtre la liste reçue, et les retenus hors du filtre partent quand même', async () => {
  const { l, lire } = await candidats();
  l.toggleRetained({ student: 'E-1' });
  l.setFilter('floor'); await calme();
  assert.deepEqual(lire('items').map((r) => r.student), ['E-2']);
  assert.equal(lire('retainedCount'), 1);
});

test('les seuils d’absence : plus de dix, plus de quinze, et le conseil de discipline', async () => {
  const signaux = { signals: [{ student: 'E-1', student_name: 'Ama K.', unexcused_sessions: 16, tier: 'convocation_a_envisager', already_warned: false },
    { student: 'E-2', student_name: 'Jo A.', unexcused_sessions: 11, tier: 'avertissement_a_prononcer', already_warned: true }] };
  const voir = async (peut) => {
    const e = await jouerEcran('views/CouncilAbsenceView.vue', { 'useSession.js': session(peut), 'useAcademicContext.js': contexte,
      'council.js': { ...api, listAbsenceThresholds: async () => adaptAbsence(signaux) } });
    return { vu: await texteRendu('views/CouncilAbsenceView.vue', e.l), e };
  };
  const { vu, e } = await voir(() => true);
  assert.match(vu, /plus de dix séances.*plus de quinze séances/);
  assert.match(vu, /conseil de discipline à envisager/);
  assert.match(vu, /Ouvrir un dossier disciplinaire/);
  assert.doesNotMatch(vu, /ou plus|Retenir pour la séance/);
  assert.equal(e.lire('blocks')[0].items[0].status_label, 'Avertissement prononcé');
  assert.doesNotMatch((await voir((p) => p !== 'instruct:dossiers')).vu, /Ouvrir un dossier disciplinaire/);
});

test('le lien ouvre le formulaire disciplinaire, étudiant et motif posés', async () => {
  const avant = globalThis.location;
  globalThis.location = { search: '', hash: '#/dossiers?' + new URLSearchParams({ ouvrir: 'E-1', nature: 'discipline', motif: 'Absentéisme excessif' }) };
  try {
    const { lire } = await jouerEcran('views/dossiers/OpenDossierForm.vue', { 'dossiers.js': { listAbandonmentCandidates: async () => ({ candidates: [] }) } }, { terms: [] });
    assert.deepEqual([lire('student'), lire('kind'), lire('ground')], ['E-1', 'discipline', 'Absentéisme excessif']);
  } finally { globalThis.location = avant; }
});

test('une liste vide ne se dit pas « en chargement »', async () => {
  const vide = async (rel, faux) => texteRendu(rel, (await jouerEcran(rel, { 'useSession.js': session(), 'useAcademicContext.js': contexte, ...faux })).l);
  const conseil = { ...api, listCouncilCandidates: async () => adaptCandidates({ candidates: [] }), listAbsenceThresholds: async () => adaptAbsence({ signals: [] }),
    listCouncilPreconisations: async () => ({ items: [], types: [] }), getCouncilSession: async () => null };
  for (const vue of ['Candidates', 'Absence', 'Recommendations', 'Session']) {
    const vu = await vide(`views/Council${vue}View.vue`, { 'council.js': conseil });
    assert.doesNotMatch(vu, /Chargement|Séance du …/, vue);
  }
});

// S1 — MANDAT-40, lot 47 (E-31) : le jury, la répartition et le contrôle des notes devant les réponses du vrai serveur.
// Vu au code : « posé le 2026-12-31 », « Proposées le 2026-12-31 » ; et les onglets « S1 », « S2 » du jury, sans aucune unité.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const session = { useSession: () => ({ can: () => true, user: Vue.ref({}) }) };
const TERMES = [{ id: '2026-2027 (S1)', label: 'S1' }, { id: '2026-2027 (S2)', label: '2026-2027 (S2)' }];
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027', term: TERMES[1].id }), terms: Vue.ref(TERMES), term: Vue.ref(TERMES[1]) }) };
const BRUTE = /\b20\d\d-\d\d-\d\d\b|\bnull\b|undefined/;
const jouer = (rel, faux) => jouerEcran(rel, { 'useSession.js': session, 'useAcademicContext.js': contexte, ...faux });

test('le jury : les onglets des semestres portent les unités, et le panneau du conseil des dates en clair', async () => {
  const api = await import('../src/api/deliberation.js');
  const ue = (code, term, note) => ({ name: 'R-' + code, course_ue: code, ue_label: 'UE ' + code, academic_term: term, ue_average: note, is_validated: 1, ects_earned: 6, ects_possible: 6 });
  const sem = (term, note) => ({ name: 'SR-' + term, academic_term: term, semester_average: note, total_ects_earned: 30, total_ects_possible: 30, unacquired: [] });
  const rang = api.deliberationRowToView({ student: 'E1', student_name: 'Ama K.', decision: null, annual_average: 12, ue_results: [ue('UE-1', TERMES[0].id, 11), ue('UE-2', TERMES[1].id, 13)],
    previous_semester_result: sem(TERMES[0].id, 11), semester_result: sem(TERMES[1].id, 13), cps_history: {
      preconisations: [{ name: 'P', kind: 'Tutorat', academic_term: TERMES[0].id, status: 'Close', details: 'Suivre.', finding: 'Atteints', closed_on: '2026-12-31' },
        { name: 'Q', kind: 'Tutorat', academic_term: TERMES[0].id, status: 'Close', details: 'Suivre.', finding: 'Sans date', closed_on: null }],
      unjustified_cps_absences: [{ session: 'S', academic_term: TERMES[1].id, session_date: '2027-01-12' }] } });
  const { l, lire } = await jouer('views/DeliberationView.vue', {
    'vue-router': { useRoute: () => ({ path: '/deliberation', query: { deliberation: 'D' } }), useRouter: () => ({ push() {} }) },
    'deliberation.js': { ...api, listDeliberationRoster: async () => ({ count: 1, items: [rang] }), listDeliberations: async () => ({ items: [] }),
      getDeliberationDashboard: async () => ({ name: 'D', jury_members: [] }) },
    'structure.js': { listStructureOptions: async () => ({}), getStructureTree: async () => ({ nodes: [] }) } });
  await calme();
  assert.deepEqual(lire('TABS').map((t) => t.label), ['Synthèse annuelle', 'S1', 'S2']);
  l.tab.value = lire('TABS')[1].key;
  assert.deepEqual(lire('shownUes'), ['UE-1']);
  assert.equal(l.termAvg(rang), 11);
  l.tab.value = lire('TABS')[2].key;
  assert.deepEqual(lire('shownUes'), ['UE-2']);
  assert.equal(l.termAvg(rang), 13);
  l.tab.value = 'synth';
  l.openCouncil(rang);
  const vu = await texteRendu('views/DeliberationView.vue', l);
  assert.match(vu, /posé le 31 décembre 2026/);
  assert.equal(vu.match(/— posé le/g).length, 1, 'sans date, la phrase se tait');
  assert.match(vu, /Séance du 12 janvier 2027 \( ?Semestre 2 ?\)/);
  assert.match(vu, /Semestre 1/);
  assert.doesNotMatch(vu, BRUTE);
});

test('la répartition : « Proposées le » en clair', async () => {
  const detail = { proposal: 'P1', academic_year: '2026-2027', proposed_on: '2026-12-31 03:40:12.8', proposed_by: 'Ama K.', total_hours: 40, lines: [{ module_id: 'M', state_label: 'Dans la norme' }] };
  const { l, lire } = await jouer('views/RepartitionValidationView.vue', { 'service.js': {
    listServiceProposals: async () => ({ items: [{ id: 'P1', title: 'LIS' }] }), getServiceProposal: async () => detail, validateServicePlan() {}, returnServicePlan() {} } });
  await calme();
  l.selectedId.value = 'P1';
  await calme();
  assert.equal(lire('subtitle'), 'Proposées le 31 décembre 2026 · par Ama K., responsable de formation · 40 heures');
});

test('le contrôle des notes : l’échéance en clair et sa vraie règle ; une file vide ne « charge » pas', async () => {
  const depot = { name: 'GS', course: 'ALG', course_name: 'Algorithmique', evaluation_component: 'CC', instructor: 'Ama K.', status: 'Soumise', student_count: 1, submitted_at: '2026-12-30 10:00:00', submission_deadline: '2027-01-10', lines: [{ student: 'E1', student_name: 'Awa D.', proposed_grade: 12, unexcused_absences: 1, attendance_rows: 8 }] };
  const ecran = async (depots) => {
    const e = await jouer('views/GradeControlView.vue', { 'grades.js': { listSubmissionsForControl: async () => depots, receiveSubmission() {}, processSubmission() {}, integrateSubmission() {}, rejectSubmission() {} } });
    await calme();
    return e;
  };
  const un = await ecran([depot]);
  un.l.selectedId.value = 'GS';
  const vu = await texteRendu('views/GradeControlView.vue', un.l);
  assert.match(vu, /Échéance du 10 janvier 2027/);
  assert.match(vu, /dernière séance réalisée/);   // la règle du serveur (DEC-289), et non « planifiée »
  assert.doesNotMatch(vu, BRUTE);
  assert.equal((await ecran([])).lire('subtitle'), 'Aucune soumission à contrôler.');
});

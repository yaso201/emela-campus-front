// tests/s2-41-lot35.mjs — S2, MANDAT-41, lot 35 : le planning joué à l'écran. Une séance annulée ne se modifie plus, son motif se relit, et
// l'écran dit qui sera prévenu.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Vue from 'vue';
import * as vrai from '../src/api/planning.js';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const SEANCE = (v) => ({ name: 'S-1', course: 'Algo', student_group: 'L1-TD1', schedule_date: '2031-01-07', day: 'tue', from_time: '8:00:00', to_time: '10:00:00',
  custom_session_type: 'TD', is_exam: false, room: 'A101', instructor: 'I-1', custom_status: 'Planifié', custom_planning_status: 'Publié', ...v });
async function ecran(seance, lu = {}) {
  const e = await jouerEcran('views/PlanningView.vue', {
    'planning.js': { ...vrai, listExamSchedules: async () => [], listSchedules: async () => [seance], getSchedule: async () => ({ ...seance, ...lu }) },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'vue-router': { useRoute: () => ({ query: {} }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T', start: '2031-01-06', end: '2031-06-27' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
  });
  await calme();
  e.l.selectedId.value = seance.name;
  await calme();
  return { ...e, texte: (await texteRendu('views/PlanningView.vue', e.l)).replaceAll('&#39;', "'") };
}

test('annulée après publication : l’encart le dit, le motif se relit, plus aucun acte n’est offert', async () => {
  const { texte } = await ecran(SEANCE({ custom_status: 'Annulé', custom_planning_status: 'Modifié' }),
    { cancellation: { at: '2031-01-03 09:20:00', by_label: 'Scolarité fictive', reason: 'Salle indisponible : travaux.' } });
  assert.match(texte, /Annulée, et toujours publiée\./);
  assert.match(texte, /Annulée le 3 janvier 2031 par Scolarité fictive « Salle indisponible : travaux\. »/);
  assert.doesNotMatch(texte, /Modifier…|Remplacer l'enseignant…|Annuler la séance…/);
});

test('à venir, elle offre ses trois actes ; tenue, elle ne s’annule plus', async () => {
  const actes = /Modifier… .*Remplacer l'enseignant… .*Annuler la séance…/;
  assert.match((await ecran(SEANCE())).texte, actes);
  const { texte } = await ecran(SEANCE({ custom_status: 'Réalisé' }));
  assert.match(texte, /Modifier…/);
  assert.doesNotMatch(texte, /Annuler la séance…/);
});

test('avant d’annuler ou de modifier, l’écran dit qui sera prévenu', async () => {
  const { l } = await ecran(SEANCE());
  assert.match(l.suiteDeLAnnulation(SEANCE()), /barrée\. Aucun avis ne leur est envoyé : prévenez-les/);
  assert.match(l.suiteDeLAnnulation(SEANCE({ is_exam: true, custom_planning_status: 'Modifié' })), /Les personnes convoquées en reçoivent l’avis/);
  assert.match(l.suiteDeLAnnulation(SEANCE({ custom_planning_status: 'Brouillon' })), /personne ne l’a encore lue/);
  const pied = async (mode, initial) => (await jouerEcran('views/planning/SessionForm.vue', { 'planning.js': { ...vrai, listScheduleOptions: async () => ({}), getInstructorDayLoad: async () => null } },
    { mode, initial, program: 'LIS', context: {} })).lire('FOOT')[mode];
  assert.match(await pied('edit', SEANCE()), /aucun avis ne leur est envoyé/);
  assert.match(await pied('edit', SEANCE({ is_exam: true })), /Les personnes convoquées reçoivent l’avis/);
  assert.match(await pied('instructor', SEANCE()), /celle qui la quitte en reçoivent l’avis/);
});

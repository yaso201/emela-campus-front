// tests/s2-41-lot42.mjs — S2, MANDAT-41, lot 42 : une épreuve annulée au planning se dit annulée, et se reprogramme.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Vue from 'vue';
import * as vrai from '../src/api/planning.js';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const contexte = {
  'groups.js': { listGroups: async () => [], getGroup: async () => ({ students: [] }) },
  'useSession.js': { useSession: () => ({ can: () => true }) },
  'vue-router': { useRoute: () => ({ query: {} }) },
  'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T', start: '2031-01-06', end: '2031-06-27' }) }) },
  'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
};
const EPREUVE = { name: 'EX-1', course: 'Algo', course_name: 'Algorithmique', exam_type: 'EXM', exam_modality: 'Écrit', program: 'LIS', schedule_date: '2031-01-20',
  from_time: '8:00:00', to_time: '10:00:00', room: 'R1', examiner: null, source_course_schedule: 'S-1' };
const SEANCE = (v) => ({ name: 'S-1', course: 'Algo', student_group: 'L1', schedule_date: '2031-01-20', from_time: '8:00:00', to_time: '10:00:00', room: 'R1', is_exam: true,
  custom_session_type: 'EXM', instructor: 'I-1', custom_status: 'Planifié', custom_planning_status: 'Publié', ...v });
const clair = (t) => t.replaceAll('&#39;', "'");

async function examens(statut, cancellation = null) {
  const envois = [];
  const ligne = { ...EPREUVE, student_count: 3, has_linked_schedule: true, custom_status: statut, custom_planning_status: 'Modifié' };
  const e = await jouerEcran('views/ExamView.vue', { ...contexte, 'planning.js': { ...vrai,
    listExamSchedules: async () => [ligne],
    getExamSchedule: async () => ({ ...EPREUVE, students: [{ student: 'E1', student_name: 'Étudiante fictive' }],
      linked_schedule: { ...SEANCE({ custom_status: statut, custom_planning_status: 'Modifié' }), in_step: true, last_move: null, cancellation } }),
    listSchedules: async () => [SEANCE({ custom_status: 'Annulé' }), SEANCE({ name: 'S-2', schedule_date: '2031-01-27', custom_planning_status: 'Brouillon' })],
    listExamOptions: async () => ({ courses: [], rooms: [{ room: 'R1', room_name: 'Amphi A' }], instructors: [] }),
    updateExamSchedule: async (p) => { envois.push(p); return {}; } } });
  await calme();
  return { ...e, envois, texte: clair(await texteRendu('views/ExamView.vue', e.l)) };
}

test('annulée au planning, l’épreuve le dit partout, avec la date, l’auteur et le motif', async () => {
  const { l, lire, texte } = await examens('Annulé', { at: '2031-01-10 09:20:00', by_label: 'Scolarité fictive', reason: 'Salle indisponible : travaux.' });
  assert.match(texte, /Épreuve annulée : elle n’aura pas lieu à cette date\. Annulée le 10\/01\/2031 par Scolarité fictive : « Salle indisponible : travaux\. »/);
  assert.match(lire('subtitle'), /· annulée$/);
  assert.deepEqual([l.queueItems.value[0].status, l.queueItems.value[0].statusLabel], ['annulee', 'annulée']);
  assert.match(texte, /Sa liste est gardée pour la séance qui la remplacera/);
  assert.doesNotMatch(texte, /séance publiée|Séance modifiée depuis sa publication|retirer un candidat/);
});

test('annulée, elle change de séance : l’annulée n’est ni proposée ni choisie d’avance', async () => {
  const { l, lire, envois, texte } = await examens('Annulé');
  assert.match(texte, /Changer de séance…/);
  await l.ouvrirLien(); await calme();
  const [champ] = lire('lien');
  assert.deepEqual([champ.initial, champ.options.map((o) => o.value)], ['', ['S-2']]);
  await l.lier({ source_course_schedule: 'S-2' }); await calme();
  assert.deepEqual(envois, [{ name: 'EX-1', values: { source_course_schedule: 'S-2' } }]);
});

test('publiée et non annulée, rien ne change : sa séance ne se quitte pas', async () => {
  const { texte } = await examens('Planifié');
  assert.match(texte, /Séance modifiée depuis sa publication/);
  assert.doesNotMatch(texte, /Changer de séance…|annulée/);
});

test('au planning : l’épreuve annulée n’est plus à composer, et un brouillon annulé n’est pas publié avec la semaine', async () => {
  const publies = [];
  const e = await jouerEcran('views/PlanningView.vue', { ...contexte, 'planning.js': { ...vrai,
    listExamSchedules: async () => [{ ...EPREUVE, student_count: 3, custom_status: 'Annulé', custom_planning_status: 'Modifié' }],
    listSchedules: async () => [SEANCE({ name: 'S-3', custom_status: 'Annulé', custom_planning_status: 'Brouillon' }), SEANCE({ name: 'S-4', custom_planning_status: 'Brouillon' })],
    getSchedule: async () => SEANCE(), publishSchedules: async ({ schedules }) => { publies.push(...schedules); return { rows: [] }; } } });
  await calme();
  assert.equal(e.lire('draftCount'), 1);
  const texte = clair(await texteRendu('views/PlanningView.vue', e.l));
  assert.match(texte, /Algo — EXM /);
  assert.doesNotMatch(texte, /La liste des candidats se compose avant publication/);
  await e.l.runPublish(); await calme();
  assert.deepEqual(publies, ['S-4']);
});

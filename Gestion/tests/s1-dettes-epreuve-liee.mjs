// tests/s1-dettes-epreuve-liee.mjs — S1, MANDAT-40, lot 68 : une épreuve se lie à sa séance du planning, et se publie.
// Avant : l'écran demandait « Lier une séance d'abord » sans offrir le geste ; « Publier l'épreuve » répondait « pas encore branché ».
//   Exécution : `node --test tests/s1-dettes-epreuve-liee.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/planning.js');

const SEANCE = (name, plus = {}) => ({ name, course: 'Algo', custom_session_type: 'EXM', is_exam: true, custom_status: 'Planifié', custom_planning_status: 'Brouillon',
  schedule_date: '2028-01-20', from_time: '8:00:00', to_time: '10:00:00', room: 'R1', student_group: 'L1', ...plus });

async function ecran(seances, { publication = { status: 'published' }, refus = null } = {}) {
  const base = [{ name: 'EX-1', course: 'Algo', course_name: 'Algorithmique', exam_type: 'EXM', program: 'LIS', schedule_date: '2028-01-20', from_time: '08:00:00', to_time: '10:00:00', source_course_schedule: null },
    { name: 'EX-2', course: 'Algo', exam_type: 'EXM', program: 'LIS', schedule_date: '2028-01-27', source_course_schedule: 'S-prise' }];
  const envois = [];
  const peuplee = new Set();
  const vue = (e) => ({ ...e, student_count: peuplee.has(e.name) ? 1 : 0, has_linked_schedule: !!e.source_course_schedule, custom_planning_status: seances.find((s) => s.name === e.source_course_schedule)?.custom_planning_status || null });
  const e = await jouerEcran('views/ExamView.vue', {
    'planning.js': { ...vrai, listExamSchedules: async () => base.map(vue), getExamSchedule: async ({ name }) => ({ ...base.find((x) => x.name === name), students: [] }),
      listExamOptions: async () => ({ courses: [], rooms: [{ room: 'R1', room_name: 'Amphi A' }], instructors: [] }),
      listSchedules: async (q) => { envois.push(['lire', q.program, q.course, q.date_from, q.date_to]); return seances; },
      updateExamSchedule: async ({ name, values }) => { if (refus) throw new Error(refus); envois.push(['lier', name, values]); Object.assign(base.find((x) => x.name === name), values); },
      populateExamStudentsFromGroup: async ({ exam_schedule }) => { peuplee.add(exam_schedule); return { ok: 1, ko: 0, lines: [vrai.populateRowToLine({ student: 'E-7', status: 'added' })] }; },
      publishSchedules: async ({ schedules }) => { envois.push(['publier', schedules]);
        if (publication.status === 'published') seances.find((s) => s.name === schedules[0]).custom_planning_status = 'Publié';
        return { lines: [vrai.publishRowToLine({ schedule: schedules[0], ...publication })] }; } },
    'groups.js': { listGroups: async () => [{ name: 'L1' }], getGroup: async () => ({ students: [{ student: 'E-7', student_name: 'Awa Dossou' }] }) },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'vue-router': { useRoute: () => ({ query: {} }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T', start: '2027-09-01', end: '2028-01-31' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
  });
  await calme(); e.l.selectedId.value = 'EX-1'; await calme();
  return { e, envois };
}

test('l’épreuve se lie à une séance d’épreuve libre de son module, puis cette séance se publie', async () => {
  const { e, envois } = await ecran([SEANCE('S-1'), SEANCE('S-prise'), SEANCE('S-annulee', { custom_status: 'Annulé' }), SEANCE('S-cours', { is_exam: false })]);
  await e.l.ouvrirLien(); await calme();
  const [champ] = e.lire('lien');
  assert.deepEqual(champ.options, [{ value: 'S-1', label: '20/01/2028 · 08:00 – 10:00 · Amphi A · L1 · Brouillon' }]);
  await e.l.lier({ source_course_schedule: 'S-1' }); await calme();
  assert.deepEqual([e.lire('lien'), e.lire('exam').source_course_schedule, e.lire('exam').has_linked_schedule], [null, 'S-1', true]);
  assert.doesNotMatch(e.lire('fait').text, /en prend la date/);
  await e.l.publier(); await calme();
  assert.deepEqual(envois, [['lire', 'LIS', 'Algo', '2027-09-01', '2028-01-31'], ['lier', 'EX-1', { source_course_schedule: 'S-1' }], ['publier', ['S-1']]]);
  assert.deepEqual([e.lire('published'), e.lire('fait').lead], [true, 'Séance publiée.']);
});

test('une séance à une autre date se lie, et l’épreuve en prend la date (DEC-393)', async () => {
  const { e } = await ecran([SEANCE('S-1', { schedule_date: '2028-01-21' })]);
  await e.l.ouvrirLien(); await calme();
  await e.l.lier({ source_course_schedule: 'S-1' }); await calme();
  assert.match(e.lire('fait').text, /^21\/01\/2028.*L’épreuve en prend la date.*inscrite au 20\/01\/2028 · 08:00 – 10:00/);
});

test('sans séance libre, l’écran dit où elle se crée ; un refus du serveur garde le formulaire ; une publication retenue se dit', async () => {
  const vide = await ecran([SEANCE('S-prise')]);
  await vide.e.l.ouvrirLien(); await calme();
  assert.equal(vide.e.lire('lien'), null); assert.match(vide.e.lire('actError'), /Aucune séance d’épreuve du module « Algorithmique » n’est libre/);
  const refuse = await ecran([SEANCE('S-1')], { refus: 'Déjà liée.' });
  await refuse.e.l.ouvrirLien(); await calme(); await refuse.e.l.lier({ source_course_schedule: 'S-1' }); await calme();
  assert.deepEqual([refuse.e.lire('formError'), refuse.e.lire('lien').length], ['Déjà liée.', 1]);
  const retenue = await ecran([SEANCE('S-1')], { publication: { status: 'j7_derogation_required' } });
  await retenue.e.l.ouvrirLien(); await calme(); await retenue.e.l.lier({ source_course_schedule: 'S-1' }); await calme();
  await retenue.e.l.publier(); await calme();
  assert.match(retenue.e.lire('actError'), /Préavis non tenu/); assert.equal(retenue.e.lire('fait'), null);
});

test('peupler depuis un groupe : le rapport nomme les étudiants, et la file ne dit plus « liste vide »', async () => {
  const { e } = await ecran([]);
  assert.equal(e.lire('queueItems')[0].statusLabel, 'liste vide');
  e.l.populateOpen.value = true; await calme(); e.l.selectedGroup.value = 'L1'; await calme();
  await e.l.runPopulate(); await calme();
  assert.equal(e.lire('report').lines[0].label, 'Awa Dossou');
  assert.equal(e.lire('queueItems')[0].statusLabel, '1 inscrit, non publiée');
});

test('le planning va droit à la semaine d’une date ; une date effacée ou en cours de frappe ne déplace rien', async () => {
  const lus = [];
  const e = await jouerEcran('views/PlanningView.vue', {
    'planning.js': { ...vrai, listExamSchedules: async () => [], listSchedules: async (q) => { lus.push(q.date_from); return []; } },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'vue-router': { useRoute: () => ({ query: {} }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T', start: '2031-01-06', end: '2031-06-27' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
  });
  await calme();
  for (const jour of ['2031-05-22', '', '0002-05-22', '2031-05-23']) { e.l.allerAuJour(jour); await calme(); }
  assert.deepEqual(lus, ['2031-01-06', '2031-05-19']);
});

test('publier la semaine relit les épreuves : le panneau ne dit plus « Brouillon »', async () => {
  let etat = 'Brouillon';
  const e = await jouerEcran('views/PlanningView.vue', {
    'planning.js': { ...vrai, listExamSchedules: async () => [{ name: 'EX-1', course: 'Algo', exam_type: 'EXM', custom_planning_status: etat }],
      listSchedules: async () => [SEANCE('S-1', { custom_planning_status: etat, schedule_date: '2031-01-07', day: 'tue' })],
      publishSchedules: async () => { etat = 'Publié'; return { lines: [] }; } },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'vue-router': { useRoute: () => ({ query: {} }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T', start: '2031-01-06', end: '2031-06-27' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
  });
  await calme(); assert.equal(e.lire('exams')[0].custom_planning_status, 'Brouillon');
  await e.l.runPublish(); await calme();
  assert.equal(e.lire('exams')[0].custom_planning_status, 'Publié');
});

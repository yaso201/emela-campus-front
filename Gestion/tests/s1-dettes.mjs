// tests/s1-dettes.mjs — S1, MANDAT-40, lot 8 : D-GESTION-SEMESTRE-AUTRE-ANNEE-01 et D-GESTION-FILIERE-NON-FILTREE-01.
//
// Avant : un clic sur l'année gardait le semestre de l'autre année, et l'écran y agissait ; les écrans « de la filière »
// lisaient toutes les filières ; la semaine du planning était celle du 14 septembre 2026, quelle que soit la date.
//   Exécution : `node --test tests/s1-dettes.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

globalThis.location = { search: '', href: 'http://gestion.test/' };
globalThis.history = { replaceState: (_, __, url) => { location.href = String(url); location.search = new URL(url).search; } };
const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');
const C = await import('../src/composables/useAcademicContext.js');
const S = await import('../src/views/planning/semaine.js').catch(() => ({}));

const TERMES = [
  { id: 'A-S1', academic_year: 'A' }, { id: 'A-S2', academic_year: 'A' },
  { id: 'B-S1', academic_year: 'B' }, { id: 'B-S2', academic_year: 'B' }, { id: 'C-S1', academic_year: 'C' },
];

test('le semestre pris par défaut est toujours de l\'année choisie, ou aucun', () => {
  const d = (o) => C.semestreParDefaut({ terms: TERMES, ...o });
  assert.equal(d({ annee: 'A', courant: 'A-S2' }), 'A-S2');
  assert.equal(d({ annee: 'B', courant: 'A-S2' }), null, 'le semestre courant d\'une autre année est pris');
  assert.equal(d({ annee: 'B', demande: 'A-S1' }), null, 'l\'adresse impose le semestre d\'une autre année');
  assert.equal(d({ annee: 'B', demande: 'B-S2', courant: 'A-S2' }), 'B-S2');
  assert.equal(d({ annee: 'A', candidats: ['A-S1', 'A-S2'] }), null, 'un candidat est choisi à la place du lecteur (Q8 b)');
  assert.equal(d({ annee: 'A', candidats: ['A-S1'] }), 'A-S1');
  assert.equal(d({ annee: 'C', candidats: ['A-S1', 'A-S2'] }), 'C-S1', 'le seul semestre de l\'année ne se propose pas');
});

test('changer d\'année au bandeau : ni semestre, ni liste de l\'autre année ; revenir reprend le semestre courant', async () => {
  const c = C.useAcademicContext();
  await c.load();
  assert.deepEqual(c.params.value, { academic_year: 'AY-2026', term: 'T-1' });
  const lus = [];
  Vue.watch(c.params, (p) => lus.push(p)); // comme un écran : après l'acte, pas au milieu
  c.setYear('AY-2025'); await calme();
  assert.deepEqual(c.params.value, { academic_year: 'AY-2025', term: null });
  assert.doesNotMatch(location.search, /term=/, 'l\'adresse garde le semestre de l\'autre année');
  assert.equal(c.needsTermChoice.value, true, 'sans semestre, le bandeau ne laisse rien choisir');
  assert.deepEqual(c.candidateTerms.value.map((t) => t.id), ['T-1-2025', 'T-2-2025']);
  assert.equal(c.plusieursEnCours.value, false);
  c.setYear('AY-2026'); await calme();
  assert.equal(c.params.value.term, 'T-1');
  assert.deepEqual(lus, [{ academic_year: 'AY-2025', term: null }, { academic_year: 'AY-2026', term: 'T-1' }], 'un écran lirait le semestre d\'une autre année');
  assert.deepEqual(c.yearTerms.value.map((t) => t.id), ['T-1', 'T-2']);
});

/* ── Les écrans, joués. ── */
const portee = (nom = 'LIS', options = [{ name: 'LIS' }, { name: 'LRC' }]) => {
  const program = Vue.ref(nom);
  return { program, module: { useProgramScope: () => ({ program, label: Vue.computed(() => program.value || ''), options: Vue.ref(options),
    locked: Vue.ref(false), loaded: Vue.ref(true), load: async () => {}, pick: (n) => { program.value = n; } }) } };
};
const contexte = (term = { id: 'T', label: 'S1' }) => {
  const t = Vue.ref(term);
  return { t, module: { useAcademicContext: () => ({ params: Vue.computed(() => ({ academic_year: '2026-2027', term: t.value?.id || null })), term: t }) } };
};
const session = { useSession: () => ({ can: () => true }) };

test('les épreuves, le prévu-réalisé et les signaux se lisent pour la filière choisie, et la suivent', async () => {
  for (const [vue, api, nom] of [['ExamView', 'planning.js', 'listExamSchedules'],
    ['ServiceProgressView', 'service.js', 'getServiceProgress'], ['ServiceSignalsView', 'service.js', 'listServiceSignals']]) {
    const lus = [];
    const p = portee();
    const vrai = await import('../src/api/' + api);
    await jouerEcran('views/' + vue + '.vue', { [api]: { ...vrai, [nom]: async (q) => { lus.push(q.program); return null; } }, 'vue-router': { useRoute: () => ({ query: {} }) },
      'useSession.js': session, 'useAcademicContext.js': contexte().module, 'useProgramScope.js': p.module });
    p.program.value = 'LRC'; await calme();
    assert.deepEqual(lus, ['LIS', 'LRC'], vue + ' ne lit pas la filière choisie');
    assert.match(readFileSync(path.join(racine, 'views', vue + '.vue'), 'utf8').split('</header>')[0], /<ProgramPicker/, vue);
  }
});

test('une portée sans aucune filière se lit quand même : l\'écran dit « aucune », il n\'attend pas pour toujours', async () => {
  const lus = [];
  await jouerEcran('views/ExamView.vue', { 'vue-router': { useRoute: () => ({ query: {} }) }, 'planning.js': { ...await import('../src/api/planning.js'), listExamSchedules: async (q) => { lus.push(q); return []; } },
    'useSession.js': session, 'useAcademicContext.js': contexte().module, 'useProgramScope.js': portee(null, []).module });
  assert.equal(lus.length, 1);
  assert.equal('program' in lus[0], false);
});

async function planning(term, seances = [], acte = {}) {
  const lus = [];
  const crees = [];
  const c = contexte(term);
  const p = portee();
  const e = await jouerEcran('views/PlanningView.vue', {
    'planning.js': { ...await import('../src/api/planning.js'), listExamSchedules: async () => [], getSchedule: async ({ name }) => ({ name }),
      listSchedules: async (q) => { lus.push([q.date_from, q.date_to]); return seances.filter((s) => s.schedule_date >= q.date_from && s.schedule_date <= q.date_to); },
      createSchedule: async ({ values }) => { crees.push(values); return {}; }, ...acte },
    'useSession.js': session, 'useAcademicContext.js': c.module, 'useProgramScope.js': p.module });
  return { e, lus, crees, c, p };
}

test('le planning s\'ouvre sur la semaine en cours, bornée au semestre ; précédente et suivante la déplacent', async () => {
  const { e, lus, c, p } = await planning({ id: 'T', start: '2031-01-06', end: '2031-06-27' });
  assert.deepEqual(lus, [['2031-01-06', '2031-01-12']]);
  assert.equal(e.lire('subtitle'), 'LIS · aucune séance cette semaine', 'une semaine vide se dit « Chargement »');
  e.l.semaine(7); await calme();
  assert.deepEqual(lus.at(-1), ['2031-01-13', '2031-01-19']);
  p.program.value = 'LRC'; await calme();
  assert.deepEqual(lus.at(-1), ['2031-01-13', '2031-01-19'], 'changer de filière a changé la semaine');
  c.t.value = { id: 'T2', start: '2020-02-03', end: '2020-06-26' }; await calme();
  assert.deepEqual(lus.at(-1), ['2020-06-22', '2020-06-28']);
  assert.equal(lus.length, 4, 'une lecture de trop');
});

test('une séance se modifie à SA date, une neuve se propose dans la semaine montrée et s\'y retrouve', async () => {
  const seance = { name: 'CS-1', schedule_date: '2031-01-11', day: 'sat', from_time: '08:00', to_time: '10:00', custom_planning_status: 'Brouillon' };
  const { e, lus, crees } = await planning({ id: 'T', start: '2031-01-06', end: '2031-06-27' }, [seance]);
  assert.deepEqual(e.lire('week').days.map((d) => d.key), ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], 'une séance du samedi ne se voit pas');
  e.l.openSession('edit', seance);
  assert.equal(e.lire('sessionForm').initial.schedule_date, '2031-01-11');
  e.l.openSession('create');
  assert.equal(e.lire('sessionForm').slot.schedule_date, '2031-01-07');
  await e.l.submitSession({ schedule_date: '2031-01-22' }); await calme();
  assert.equal(crees.length, 1);
  assert.deepEqual(lus.at(-1), ['2031-01-20', '2031-01-26'], 'la séance créée ailleurs ne se montre pas');
  assert.equal(lus.length, 2, 'la semaine est lue deux fois');
});

test('un semestre choisi pendant la relecture d\'un acte se lit : la grille ne garde pas l\'ancienne semaine', async () => {
  const { e, lus, c } = await planning({ id: 'T', start: '2031-01-06', end: '2031-06-27' });
  e.l.busy.value = true;
  c.t.value = { id: 'T2', start: '2032-01-05', end: '2032-06-25' }; await calme();
  assert.deepEqual(lus.at(-1), ['2032-01-05', '2032-01-11']);
});

test('sans semestre, les écrans lus par semestre le disent, ne lisent rien et ne gardent pas l\'autre année', async () => {
  for (const [vue, api, nom, donnee] of [
    ['CouncilAbsenceView', 'council.js', 'listAbsenceThresholds', { blocks: [{ level: 1, count: 1, items: [{ student: 'E' }] }] }],
    ['CouncilRecommendationsView', 'council.js', 'listCouncilPreconisations', { count: 1, items: [{ name: 'P' }], types: [] }],
    ['CouncilCandidatesView', 'council.js', 'listCouncilCandidates', { items: [{ student: 'E' }], count: 1 }],
    ['CouncilSessionView', 'council.js', 'getCouncilSession', { name: 'S', agenda: [{ student: 'E' }], status: 'Brouillon' }],
    ['groupes/MhcPanel', 'mhc.js', 'listMhcEnrollments', { items: [{ name: 'M' }] }]]) {
    const vrai = await import('../src/api/' + api);
    assert.equal(typeof vrai[nom], 'function', vue + ' : ' + nom);
    let lus = 0;
    const c = contexte();
    const e = await jouerEcran('views/' + vue + '.vue', { [api]: { ...vrai, [nom]: async () => { lus += 1; return donnee; } },
      'useSession.js': session, 'useAcademicContext.js': c.module, 'useProgramScope.js': portee().module });
    assert.equal(lus, 1, vue + ' ne lit pas son semestre');
    c.t.value = null; await calme();
    assert.equal(e.lire('state'), 'empty', vue + ' garde l\'autre année à l\'écran');
    assert.equal(lus, 1, vue + ' lit sans semestre');
  }
});

test('une épreuve sur un module partagé est rangée sous la filière qui le porte : l\'écran le dit, et la liste y va', async () => {
  const creer = async (rendue, filieres) => {
    const p = portee('LRC', filieres);
    const e = await jouerEcran('views/ExamView.vue', { 'vue-router': { useRoute: () => ({ query: {} }) }, 'planning.js': { ...await import('../src/api/planning.js'),
      listExamSchedules: async (q) => (q.program === 'LIS' ? [{ name: 'EX-0' }, { name: 'EX-1' }] : [{ name: 'EX-9' }]),
      getExamSchedule: async ({ name }) => ({ name }),
      listExamOptions: async () => ({ courses: [{ course: 'Algo', module_code: 'ALG' }], rooms: [], instructors: [] }),
      createExamSchedule: async () => ({ name: 'EX-1', program: rendue }) },
    'useSession.js': session, 'useAcademicContext.js': contexte().module, 'useProgramScope.js': p.module });
    await e.l.openCreate(); await calme();
    e.l.form.value = { ...e.l.form.value, course: 'Algo', schedule_date: '2031-01-08', from_time: '08:00', to_time: '10:00' };
    await e.l.createExam(); await calme();
    return { filiere: p.program.value, choisie: e.lire('selectedId'), dit: e.lire('created'), liste: e.lire('exams').map((x) => x.name) };
  };
  const LRC = { name: 'LRC', program_name: 'Réseaux' }, LIS = { name: 'LIS', program_name: 'Systèmes' };
  const partage = await creer('LIS', [LRC, LIS]);
  assert.deepEqual([partage.filiere, partage.choisie, partage.liste], ['LIS', 'EX-1', ['EX-0', 'EX-1']]);
  assert.match(partage.dit, /porté par la filière « Systèmes » : l’épreuve y est rangée, la liste la montre/);
  const sienne = await creer('LRC', [LRC, LIS]);
  assert.equal(sienne.filiere, 'LRC'); assert.doesNotMatch(sienne.dit, /porté par/);
  const ailleurs = await creer('LIS', [LRC]);   // une filière que ce lecteur ne voit pas : dite, pas choisie
  assert.equal(ailleurs.filiere, 'LRC'); assert.match(ailleurs.dit, /hors de la liste montrée ici/);
});

test('la semaine : le lundi, les jours, le titre', () => {
  assert.equal(S.lundiDe('2026-12-27'), '2026-12-21', 'un dimanche appartient à la semaine qui finit');
  assert.equal(S.lundiParDefaut({ start: '2026-09-01', end: '2027-01-31' }, '2026-12-30'), '2026-12-28');
  assert.equal(S.lundiParDefaut(null, '2026-12-30'), '2026-12-28');
  assert.equal(S.titreDe(S.joursDe('2026-09-14')), 'Semaine du 14 au 18 septembre 2026');
  assert.equal(S.titreDe(S.joursDe('2026-12-28')), 'Semaine du 28 décembre 2026 au 1er janvier 2027');
  assert.equal(S.joursDe('2026-12-28', [], '2026-12-30').find((j) => j.today).key, 'wed');
});

test('le prévu-réalisé d\'une filière ne compte que ses lignes ; la charge nomme les filières montrées', async () => {
  const api = await import('../src/api/service.js');
  const tout = await api.getServiceProgress({ academic_year: 'AY-2026', program: 'FILIERE-INCONNUE' });
  const somme = (k) => Math.round(tout.lines.reduce((a, l) => a + (Number(l[k]) || 0), 0) * 100) / 100;
  assert.equal(tout.planned_hours, somme('planned'));
  assert.equal(tout.done_hours, somme('done'));
  assert.equal(tout.gap_hours, somme('gap'));
  const gabarit = readFileSync(path.join(racine, 'views/TeacherLoadView.vue'), 'utf8');
  assert.doesNotMatch(gabarit, /elsewhere_programs/, 'le serveur ne rend pas ce compte : l\'écran affichait « 0 filière »');
});

test('la grille du planning dit la salle par son nom, pas par son code (lot 65)', async () => {
  const seance = { name: 'S', schedule_date: '2031-01-07', from_time: '8:00:00', to_time: '10:00:00', course: 'M', student_group: 'G', custom_session_type: 'CM',
    room: 'HTL-ROOM-2026-00001', room_name: 'Amphi A', instructor: 'I', instructor_name: 'Ama K.', custom_status: 'Planifié', custom_planning_status: 'Brouillon' };
  const { e } = await planning({ id: 'T', start: '2031-01-06', end: '2031-06-27' }, [seance]);
  assert.deepEqual(e.lire('gridItems').map((i) => i.lines), [['CM · Amphi A', 'Ama K.']]);
});

test('une séance neuve se propose dans le semestre, et une date hors du semestre se dit (lot 65)', async () => {
  const { dateProposee, horsDuSemestre } = await import('../src/views/planning/semaine.js');
  const T = { id: 'T', label: 'Semestre 1', start: '2027-09-01', end: '2028-01-31' };
  // Le 1er septembre 2027 est un mercredi : le mardi proposé tombait la veille du semestre.
  assert.deepEqual([dateProposee('2027-08-30', T), dateProposee('2027-09-06', T), dateProposee('2028-01-31', T), dateProposee('2027-08-30', null)],
    ['2027-09-01', '2027-09-07', '2028-01-31', '2027-08-31']);
  assert.deepEqual(['2027-08-31', '2027-09-01', '2028-01-31', '2028-02-01', ''].map((d) => horsDuSemestre(d, T)), [true, false, false, true, false]);
  const form = async (slot, term = T) => (await jouerEcran('views/planning/SessionForm.vue', {
    'planning.js': { ...await import('../src/api/planning.js'), listScheduleOptions: async () => ({}) },
    'groups.js': { ...await import('../src/api/groups.js'), listGroups: async () => [] } },
  { term, slot: { schedule_date: slot, from_time: '14:00', to_time: '16:00' } })).lire('horsSemestre');
  assert.deepEqual([await form('2027-08-31'), await form('2027-09-01'), await form('2027-08-31', null)], [true, false, false]);
});

test('la publication nomme chaque séance par son module, son jour et son groupe (lot 65)', async () => {
  const { publishRowToLine } = await import('../src/api/planning.js');
  const seance = (name, jour) => ({ name, schedule_date: jour, from_time: '14:00:00', to_time: '16:00:00', course: 'M', course_name: 'Algèbre', student_group: 'L1',
    custom_session_type: 'EXM', custom_status: 'Planifié', custom_planning_status: 'Brouillon' });
  const { e } = await planning({ id: 'T', start: '2031-01-06', end: '2031-06-27' }, [seance('EDU-1', '2031-01-07'), seance('EDU-2', '2031-01-08')], {
    publishSchedules: async ({ schedules }) => ({ ok: 1, ko: 1, total: 2, retry_ids: ['EDU-2'],
      lines: [...schedules.map((n, i) => publishRowToLine({ schedule: n, status: i ? 'j7_derogation_required' : 'published' })), publishRowToLine({ schedule: 'EDU-9', status: 'not_found' })] }) });
  await e.l.runPublish(); await calme();
  assert.deepEqual(e.lire('report').lines.map((l) => [l.id, l.label]), [['EDU-1', 'Algèbre · 7 janvier 2031 à 14 h 00 · L1'],
    ['EDU-2', 'Algèbre · 8 janvier 2031 à 14 h 00 · L1'], ['EDU-9', 'EDU-9']]);
});

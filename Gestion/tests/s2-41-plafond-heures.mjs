// tests/s2-41-plafond-heures.mjs — S2, MANDAT-41, lot 2 (DEC-389) : le plafond d'heures se compte par groupe. Le formulaire
// d'une séance dit placé, prévu, reste, ne laisse pas partir ce que le serveur refuserait, et fait confirmer le groupe au-delà
// du plan ; les plans de groupes montrent chaque groupe et le total du service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, texteRendu, calme } = await import('./s1-structure-ecran.mjs');
const attendre = async () => { await new Promise((r) => setTimeout(r, 15)); await calme(); };

const SEANCE = { student_group: 'L1-TD1', instructor: '', room: '', schedule_date: '', from_time: '10:00', to_time: '12:00', course: 'Réseau', custom_session_type: 'TD', avant: null };
const PART = { student_group: 'L1-TD1', student_group_name: 'LIS-L1-TD1', group_type: 'TD', allocated_hours: 10, placed_hours: 6, remaining_hours: 4, type_accepted: true, accepted_types: ['TD'], extra: false };
async function controles(seance = {}, part = {}) {
  const recus = [];
  const e = await jouerEcran('views/planning/SessionChecks.vue', { 'planning.js': {
    checkScheduleConflicts: async () => ({ conflicts: {} }), getInstructorDayLoad: async () => null,
    getModulePlanningSummary: async () => ({ by_type: [{ session_type: 'TD', allocated_hours: 10, expected_groups: 3, group: { ...PART, ...part } }] }),
  } }, { seance: { ...SEANCE, ...seance }, delai: 1, onVerdict: (v) => recus.push(v) });
  await attendre();
  return { faits: e.lire('faits').map((f) => f.text), verdict: recus.at(-1) };
}

test('placé, prévu, reste : ceux du groupe, et une séance qui tient passe', async () => {
  const { faits, verdict } = await controles();
  assert.deepEqual(faits, ['TD de « LIS-L1-TD1 » : placé 6 h, prévu 10 h, reste 4 h.']);
  assert.deepEqual(verdict, { bloque: '', supplement: '' });
});

test('la onzième heure ne part pas', async () => {
  const { faits, verdict } = await controles({ to_time: '11:00' }, { placed_hours: 10, remaining_hours: 0 });
  assert.equal(verdict.bloque, 'Cette séance demande 1 h : c’est plus que ce qui reste au groupe.');
  assert.equal(faits.length, 2);
});

test('un groupe du mauvais type se dit avec le type attendu ; un groupe sans type se signale sans bloquer', async () => {
  const mauvais = await controles({}, { group_type: 'TP', type_accepted: false, student_group_name: 'LIS-L1-TP1' });
  assert.equal(mauvais.verdict.bloque, '« LIS-L1-TP1 » est un groupe de type TP : une séance de TD se pose sur un groupe de type TD.');
  const sans = await controles({}, { group_type: null, type_accepted: null });
  assert.equal(sans.verdict.bloque, '');
  assert.match(sans.faits[1], /n’a pas de type : donnez-le-lui à l’écran Groupes/);
});

test('un module sans heures de ce type, et le groupe au-delà du plan', async () => {
  assert.equal((await controles({}, { allocated_hours: 0, placed_hours: 0, remaining_hours: 0 })).verdict.bloque, 'Le module ne prévoit aucune heure de TD.');
  const { verdict } = await controles({}, { extra: true, student_group_name: 'LIS-L1-TD4', placed_hours: 0, remaining_hours: 10 });
  assert.deepEqual(verdict, { bloque: '', supplement: 'Le plan prévoit 3 groupes de TD, déjà servis. « LIS-L1-TD4 » serait un groupe supplémentaire.' });
});

test('une séance modifiée sans rien ajouter à son groupe ne bloque pas, même en excès', async () => {
  const avant = { student_group: 'L1-TD1', course: 'Réseau', custom_session_type: 'TD', from_time: '08:00', to_time: '10:00' };
  const plein = { placed_hours: 10, remaining_hours: 0 };
  assert.equal((await controles({ avant }, plein)).verdict.bloque, '');
  assert.match((await controles({ avant, to_time: '13:00' }, plein)).verdict.bloque, /demande 3 h/);
});

test('un nouvel objet de même contenu ne relance pas le formulaire (la fenêtre se figeait)', async () => {
  const recus = [];
  const props = Vue.reactive({ seance: { ...SEANCE }, delai: 1, onVerdict: (v) => recus.push(v) });
  await jouerEcran('views/planning/SessionChecks.vue', { 'planning.js': { checkScheduleConflicts: async () => ({ conflicts: {} }), getInstructorDayLoad: async () => null,
    getModulePlanningSummary: async () => ({ by_type: [{ session_type: 'TD', allocated_hours: 10, expected_groups: 3, group: PART }] }) } }, props);
  await attendre();
  const avant = recus.length;
  for (let i = 0; i < 3; i += 1) { props.seance = { ...SEANCE }; await calme(); }
  assert.equal(recus.length, avant);
});

test('le formulaire retient ce qui serait refusé, et joint la confirmation', async () => {
  const partis = [];
  const e = await jouerEcran('views/planning/SessionForm.vue', {
    'planning.js': { ...await import('../src/api/planning.js'), listScheduleOptions: async () => ({}) },
    'groups.js': { ...await import('../src/api/groups.js'), listGroups: async () => [] } },
  { mode: 'create', onSubmit: (...a) => partis.push(a.slice(1)) });
  assert.equal(e.lire('retenu'), false);
  e.l.juger({ bloque: 'non', supplement: '' });
  assert.equal(e.lire('retenu'), true);
  e.l.juger({ bloque: '', supplement: 'TD4 en plus.' });
  assert.equal(e.lire('retenu'), true);
  e.l.confirme.value = true;
  assert.equal(e.lire('retenu'), false);
  e.l.submit();
  e.l.juger({ bloque: '', supplement: 'TD5 en plus.' });   // un autre groupe : la confirmation donnée ne vaut plus
  assert.deepEqual([e.lire('confirme'), e.lire('retenu')], [false, true]);
  e.l.juger({ bloque: '', supplement: '' });
  e.l.submit();
  assert.deepEqual(partis, [[{ confirm_extra_group: 1 }], [{}]]);
});

test('les plans de groupes : le total du service, et chaque groupe déplié', async () => {
  const groupe = (n, placed) => ({ student_group: 'TD' + n, student_group_name: 'LIS-L1-TD' + n, group_type: n === 3 ? null : 'TD', allocated_hours: 10, placed_hours: placed, remaining_hours: 10 - placed });
  const zero = { groups: 0, sessions: 0 };
  const ligne = { course: 'RES', course_name: 'Réseau', module_code: 'RES-1', ue: 'U', ue_name: 'Unité', academic_term: 'S1', enrolled: 90, activities: ['TD'], missing_capacity: [],
    plans: [{ name: 'MGP-1', student_count: 90, notes: null, modified: 'v1', outdated: false, counts: { cm: zero, ta: zero, tp: zero, pj: zero, td: { groups: 3, sessions: 15 } } }],
    tracking: [{ session_type: 'TD', allocated_hours: 10, expected_groups: 3, served_groups: 2, groups: [groupe(1, 10), groupe(2, 6.5), groupe(3, 0)] }], service: { expected_hours: 110, planned_hours: 16.5 } };
  const e = await jouerEcran('views/structure/PlansView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), load() {} }) },
    'structure.js': { listGroupPlans: async () => ({ can_write: false, modules: [ligne] }) } });
  const ferme = await texteRendu('views/structure/PlansView.vue', e.l);
  assert.match(ferme, /110 h 16,5 h placées/);
  assert.doesNotMatch(ferme, /LIS-L1-TD1|Modifier…/);
  e.l.ouvert.value = 'RES|MGP-1';
  const deplie = await texteRendu('views/structure/PlansView.vue', e.l);
  assert.match(deplie, /2 groupes sur 3 ont des séances/);
  assert.match(deplie, /LIS-L1-TD2 placé 6,5 h · prévu 10 h · reste 3,5 h/);
  assert.match(deplie, /LIS-L1-TD3 · sans type/);
});

test('le serveur demande une confirmation que l’écran n’avait pas vue venir : la case paraît, et tombe si le groupe change', async () => {
  const envois = [];
  const props = Vue.reactive({ mode: 'edit', initial: { name: 'S-1', student_group: 'L1-TD4', course: 'Réseau', custom_session_type: 'TD', room: 'R1', instructor: 'E1', schedule_date: '2027-01-12', from_time: '8:00:00', to_time: '10:00:00' },
    error: '', errorType: '', onSubmit: (v, c) => envois.push(c) });
  const e = await jouerEcran('views/planning/SessionForm.vue', { 'planning.js': { listScheduleOptions: async () => ({ courses: [], rooms: [], instructors: [] }) }, 'groups.js': { listGroups: async () => [] } }, props);
  await attendre();
  assert.deepEqual([e.lire('supplement'), e.lire('retenu')], ['', false]);
  Object.assign(props, { error: 'Le plan prévoit 3 groupes de TD : confirmez-le.', errorType: 'GroupeSupplementaire' }); await attendre();
  assert.deepEqual([e.lire('supplement'), e.lire('retenu')], ['Ce groupe dépasse le plan du module.', true]);
  e.l.confirme.value = true; await calme(); e.l.submit();
  assert.deepEqual(envois, [{ confirm_extra_group: 1 }]);
  e.l.form.student_group = 'L1-TD1'; await attendre();
  assert.deepEqual([e.lire('supplement'), e.l.confirme.value], ['', false]);
});

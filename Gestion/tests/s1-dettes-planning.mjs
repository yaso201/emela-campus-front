// tests/s1-dettes-planning.mjs — S1, MANDAT-40, lot 17 (T4-12) : ce que la séance en cours de saisie apprend du serveur, la
// provenance de l'enseignant lue comme le serveur l'écrit, et les TP à requalifier.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const attendre = async () => { await new Promise((r) => setTimeout(r, 15)); await calme(); };

const SEANCE = { student_group: 'L1-A', instructor: 'INS-1', room: 'R-1', schedule_date: '2026-10-05', from_time: '10:00', to_time: '12:00',
  course: 'Algo', custom_session_type: 'TD', avant: null };
async function controles(seance = {}, { conflits = {}, journee = {}, module = {}, exclude = null, panne = false } = {}) {
  const partis = [];
  const props = { seance: { ...SEANCE, ...seance }, exclude, delai: 1, noms: { 'INS-1': 'Awa Bio', 'R-1': 'Salle 1' } };
  const e = await jouerEcran('views/planning/SessionChecks.vue', { 'planning.js': {
    checkScheduleConflicts: async (p) => { partis.push(['conflits', p]); if (panne) throw new Error('muet'); return { conflicts: conflits }; },
    getInstructorDayLoad: async (p) => { partis.push(['journee', p]); return { instructor: p.instructor, day: p.day, hours: 0, sessions: [], sessions_out_of_scope: 0, ...journee }; },
// S2 — MANDAT-41 (DEC-389) : le serveur rend la part du groupe, la séance modifiée déjà retirée.
    getModulePlanningSummary: async (p) => { partis.push(['module', p]); return { by_type: [{ session_type: 'TD', allocated_hours: 20, expected_groups: 3,
      group: { student_group: 'L1-A', student_group_name: 'L1-A', group_type: 'TD', allocated_hours: 20, placed_hours: 17, remaining_hours: 3, type_accepted: true, accepted_types: ['TD'], extra: false } }], ...module }; },
  } }, props);
  await attendre();
  return { ...e, partis };
}

test('le conflit nomme la séance, le lieu et l’heure', async () => {
  const s = { name: 'CS-1', course: 'Réseaux', student_group: 'L2-B', from_time: '9:00:00', to_time: '11:30:00', room: 'R-1', instructor: 'INS-1' };
  const e = await controles({}, { conflits: { instructor: [s], room: [s] } });
  assert.deepEqual(e.lire('conflits').map((c) => [c.lead, c.text]), [['Créneau déjà pris pour l’enseignant et la salle.',
    'Réseaux · groupe L2-B · 9 h à 11 h 30 · Salle 1 · Awa Bio. Le serveur refusera le chevauchement.']]);
});

test('la séance modifiée ne compte ni dans la journée, ni dans les heures du module', async () => {
  const avant = { course: 'Algo', custom_session_type: 'TD', from_time: '10:00', to_time: '12:00' };
  const e = await controles({ avant }, { exclude: 'CS-9', journee: { hours: 5, sessions: [{ name: 'CS-9', from_time: '10:00:00', to_time: '12:00:00' }], sessions_out_of_scope: 2 } });
  assert.equal(e.partis.find(([k]) => k === 'conflits')[1].exclude, 'CS-9');
  const [journee, module] = e.lire('faits');
  assert.equal(journee.text, 'Awa Bio le 05/10/2026 : 3 h en 2 séances ; 5 h avec celle-ci.');
  assert.deepEqual(e.partis.find(([k]) => k === 'module')[1], { course: 'Algo', student_group: 'L1-A', exclude: 'CS-9' });
  assert.deepEqual([module.text, module.alerte], ['TD de « L1-A » : placé 17 h, prévu 20 h, reste 3 h.', false]);
});

test('un dépassement s’annonce ; un type sans allocation ne dit rien', async () => {
  const e = await controles({ to_time: '14:00' });
  assert.match(e.lire('faits')[2].text, /demande 4 h : c’est plus que ce qui reste au groupe/);
  const ds = await controles({ custom_session_type: 'DS' });
  assert.deepEqual(ds.lire('faits').map((f) => f.cle), ['journee']);
});

test('un créneau incomplet ne demande rien ; une panne se dit', async () => {
  const e = await controles({ to_time: '' });
  assert.deepEqual(e.partis.map(([k]) => k).sort(), ['journee', 'module']);
  const envers = await controles({ to_time: '09:00' });   // fin avant le début
  assert.ok(!envers.partis.some(([k]) => k === 'conflits'));
  const panne = await controles({}, { panne: true });
  assert.match(panne.lire('erreur'), /vérifiera à l’enregistrement/);
});

test('un enseignant remplacé se lit « hors répartition », avec le nom proposé', async () => {
  const rendu = { name: 'CS-1', schedule_date: '2026-10-05', instructor_service_source: 'hors répartition', instructor_service_suggested: 'Awa Bio' };
  const { provenance } = await import('../src/api/planning.js');
  assert.equal(provenance(rendu).instructor_service_source, 'choisi');
  assert.equal(provenance({ ...rendu, instructor_service_source: null }).instructor_service_source, null);
  assert.equal(provenance(null), null);
});

test('les TP liés à une épreuve se listent, les autres se comptent', async () => {
  const e = await jouerEcran('views/planning/TpARequalifier.vue', { 'planning.js': { listTpRequalificationCandidates: async () => ({
    tp_sessions: [{ name: 'A', linked_exam_schedule: 'EX-1', hint_likely_exam: true }, { name: 'B', linked_exam_schedule: null, hint_likely_exam: true },
      { name: 'C', linked_exam_schedule: null, hint_likely_exam: false }], exams_without_modality: [{ name: 'EX-2' }] }) } });
  e.l.basculer();
  await calme();
  assert.deepEqual([e.lire('liees').map((x) => x.name), e.lire('publiees'), e.lire('sansModalite').length], [['A'], 1, 1]);
});

test('« Modifier la séance » montre l’heure d’une séance du matin (lot 67)', async () => {
  const form = async (initial) => (await jouerEcran('views/planning/SessionForm.vue', {
    'planning.js': { ...await import('../src/api/planning.js'), listScheduleOptions: async () => ({}) },
    'groups.js': { ...await import('../src/api/groups.js'), listGroups: async () => [] } }, { mode: 'edit', initial })).lire('form');
  const f = await form({ name: 'S', from_time: '8:00:00', to_time: '10:00:00' });
  assert.deepEqual([f.from_time, f.to_time], ['08:00', '10:00']);
  const vide = await form({ name: 'S' });
  assert.deepEqual([vide.from_time, vide.to_time], ['', '']);
});

// tests/s2-41-lot21.mjs — S2, MANDAT-41, lot 21 : la file du contrôle ne mêle plus ce qui attend et ce qui est traité ; un renvoi se lit en français.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Vue from 'vue';
import { jouerEcran, calme, texteRendu } from './s1-structure-ecran.mjs';

const depot = (name, status, plus = {}) => ({ name, status, course: 'C-' + name, course_name: 'Algèbre', module_code: 'MAT-101', student_group: 'L1-A', evaluation_component: 'DE', instructor: 'EDU-INS-1',
  instructor_name: 'Ama K.', student_count: 2, submitted_at: '2027-01-12 10:00:00', lines: [{ student: 'E1', student_name: 'Awa D.', proposed_grade: 12.5, unexcused_absences: 0, attendance_rows: 1 }], ...plus });
async function ouvrir(depots, api = {}) {
  const e = await jouerEcran('views/GradeControlView.vue', { 'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'grades.js': { listSubmissionsForControl: async () => depots, receiveSubmission() {}, processSubmission() {}, integrateSubmission() {}, rejectSubmission() {}, ...api } });
  await calme();
  return e;
}

test('la file en attente ne montre que ce qui attend ; le reste est à « Traitées »', async () => {
  const e = await ouvrir([depot('A', 'Intégrée'), depot('B', 'Soumise'), depot('C', 'Rejetée'), depot('D', 'En traitement')]);
  assert.deepEqual(e.lire('queueItems').map((i) => i.id), ['B', 'D']);
  assert.equal(e.lire('selectedId'), 'B', 'la première qui attend s’ouvre, pas une soumission déjà traitée');
  e.l.montrer(true); await calme();
  assert.deepEqual(e.lire('queueItems').map((i) => [i.id, i.statusLabel]), [['A', 'Intégrée'], ['C', 'Renvoyée']]);
  assert.equal(e.lire('selectedId'), 'A');
});

test('tout est traité : la file dit qu’elle est vide, et rien ne s’ouvre à sa place', async () => {
  const e = await ouvrir([depot('A', 'Intégrée')]);
  assert.deepEqual([e.lire('queueItems').length, e.lire('selectedId'), e.lire('subtitle')], [0, null, 'Aucune soumission à contrôler.']);
  assert.match(await texteRendu('views/GradeControlView.vue', e.l), /Aucune soumission à contrôler/);
});

test('une ligne dit le module, le groupe et l’enseignant par leurs noms ; les nombres s’écrivent en français', async () => {
  const e = await ouvrir([depot('B', 'Soumise')]);
  assert.deepEqual([e.lire('queueItems')[0].title, e.lire('queueItems')[0].subtitle], ['Algèbre · examen final', 'L1-A · Ama K. · 2 notes']);
  const vu = await texteRendu('views/GradeControlView.vue', e.l);
  assert.match(vu, /MAT-101 — Algèbre/); assert.match(vu, /12,50/); assert.doesNotMatch(vu, /12\.50|EDU-INS|C-B/);
});

test('le motif du renvoi se lit en français, sans la clé du choix', async () => {
  const partis = [];
  const e = await ouvrir([depot('D', 'En traitement')], { rejectSubmission: async (p) => { partis.push(p); } });
  await e.l.submitReturn({ reason: 'complement', detail: 'La note d’Awa manque.' });
  assert.deepEqual(partis, [{ name: 'D', reason: 'Complément attendu : La note d’Awa manque.' }]);
});

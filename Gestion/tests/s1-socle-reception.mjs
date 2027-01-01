// tests/s1-socle-reception.mjs — S1, MANDAT-39 lot 22 : un dépôt « Soumise » se réceptionne à l'écran (DEC-294).
//   Exécution : `node --test tests/s1-socle-reception.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const vue = readFileSync(path.join(racine, 'views/GradeControlView.vue'), 'utf8');

/** La machine du serveur (`GRADE_STATUS_TRANSITIONS`) : elle refuse tout saut. */
function serveur(statut) {
  const suite = { Soumise: ['Reçue'], Reçue: ['En traitement'], 'En traitement': ['Intégrée', 'Rejetée'] };
  const d = { name: 'GSUB-1', status: statut, course: 'MAT-101', course_name: 'Algèbre', evaluation_component: 'CC', instructor: 'P. Essai', student_count: 1,
    submitted_at: '2026-12-30 10:00:00', submission_deadline: '2027-01-10', lines: [{ student: 'E1', proposed_grade: 12 }] };
  const vers = (s) => async () => { if (!(suite[d.status] || []).includes(s)) throw new Error(`Transition de contrôle non autorisée : ${d.status} → ${s}.`); d.status = s; return { ...d }; };
  return { d, api: { listSubmissionsForControl: async () => [{ ...d }], receiveSubmission: vers('Reçue'), processSubmission: vers('En traitement'),
    integrateSubmission: vers('Intégrée'), rejectSubmission: vers('Rejetée') } };
}
const ouvrir = (s) => jouerEcran('views/GradeControlView.vue', { 'grades.js': s.api, 'useSession.js': { useSession: () => ({ can: () => true }) },
  'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) } });

test('d’un dépôt soumis à l’intégration, chaque pas a son geste', async () => {
  const s = serveur('Soumise');
  const { l, lire } = await ouvrir(s);
  assert.equal(lire('current').status, 'Soumise');
  await l.runReceive(); assert.equal(lire('current').status, 'Reçue');
  await l.runProcess(); assert.equal(lire('current').status, 'En traitement');
  await l.runIntegrate(); assert.equal(lire('current').status, 'Intégrée');
  assert.equal(lire('actError'), '');
});

test('un refus du serveur se dit, et rien ne change', async () => {
  const s = serveur('En traitement');
  const { l, lire } = await ouvrir(s);
  await l.runReceive();
  assert.match(lire('actError'), /non autorisée/);
  assert.equal(lire('current').status, 'En traitement');
});

test('le bouton suit l’état et la clé', () => {
  assert.match(vue, /v-if="can\('control:grades'\) && current\.status === 'Soumise'"[\s\S]{0,140}@click="runReceive"/);
  for (const etat of ['Soumise', 'Reçue', 'En traitement']) assert.ok(vue.includes(`current.status === '${etat}'`), etat);
});

test('le brouillon d’un enseignant n’est pas dans la file', async () => {
  const s = serveur('Brouillon');
  const { lire } = await ouvrir(s);
  assert.deepEqual([lire('submissions').length, lire('current')], [0, null]);
});

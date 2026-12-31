// tests/s2-41-suivi-notes.mjs — S2, MANDAT-41, lot 8 (D20) : ce que l'enseignant a envoyé, et ce que la scolarité a répondu.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { etatDe, lireSuivi, seCorrigeParDemande } from '../src/components/results/suiviNotes.js';

const jour = (v) => String(v).slice(0, 10);
const ENVOI = { type: 'submission', name: 'GSUB-1', course: 'RÉS 101', course_name: 'Réseaux', student_group: 'L1-A', evaluation_component: 'CC', status: 'Rejetée',
  submitted_at: '2026-12-10 09:00:00', decision_at: '2026-12-12 10:00:00', decision_by_name: 'Ada Zinsou', reason: 'Une note manque.' };

test('un envoi renvoyé dit par qui, quand et pourquoi, et mène au module', () => {
  const [a] = lireSuivi([ENVOI], jour);
  assert.deepEqual([a.module, a.titre, a.etat, a.ton], ['Réseaux', 'Notes, contrôle continu', 'Renvoyées', 'failed']);
  assert.equal(a.detail, 'L1-A · envoyé le 2026-12-10');
  assert.equal(a.reponse, 'Renvoyées le 2026-12-12 par Ada Zinsou : Une note manque.');
  assert.equal(a.vers, '/modules/R%C3%89S%20101/submit');
});

test('une demande dit l’étudiant et les deux notes ; sans réponse, rien n’est inventé', () => {
  const [d] = lireSuivi([{ ...ENVOI, type: 'modification_request', status: 'Soumise', student_name: 'Awa Dossou', current_grade: 9.5, requested_grade: 12, decision_at: null, reason: null }], jour);
  assert.deepEqual([d.titre, d.etat, d.reponse], ['Demande de modification, Awa Dossou', 'En attente', '']);
  assert.match(d.detail, /^Contrôle continu : 9,5 → 12 · envoyé le/);
});

test('les statuts sont ceux du serveur : une note intégrée se corrige encore par une demande', () => {
  assert.deepEqual(etatDe('modification_request', 'Acceptée'), ['validated', 'Acceptée']);
  assert.deepEqual(['Soumise', 'Reçue', 'En traitement', 'Intégrée', 'Brouillon', 'Rejetée'].filter(seCorrigeParDemande), ['Soumise', 'Reçue', 'En traitement', 'Intégrée']);
  assert.doesNotMatch(readFileSync(new URL('../src/pages/GradeSubmissionPage.vue', import.meta.url), 'utf8'), /Approuvée|'Refusée'/);
});

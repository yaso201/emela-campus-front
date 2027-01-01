// S2 — MANDAT-42, lot 27 (A-42-60, A-42-61) : l'étudiant conteste une absence depuis « Mes présences ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireSeance, seancesAContester } from '../src/components/attendance/historique.js';

const page = (nom) => readFileSync(new URL(`../src/pages/${nom}`, import.meta.url), 'utf8');
const absence = (n) => ({ consolidated_status: 'absent', contestable_session: n, course_name: 'Algorithmes', date: '2027-01-12', from_time: '14:00:00', to_time: '16:00:00' });

test('seule une séance que le serveur dit contestable l’est', () => {
  assert.equal(lireSeance(absence('S-1')).aContester, 'S-1');
  assert.equal(lireSeance({ ...absence(null), consolidated_status: 'present' }).aContester, '');
});

test('la liste dit le module et l’heure, sans la séance dont la demande attend sa réponse', () => {
  const historique = { entries: [absence('S-1'), absence('S-2'), absence('S-3'), { ...absence(null), consolidated_status: 'present' }] };
  const lues = seancesAContester(historique, [{ attendance_session: 'S-1', status: 'Submitted' }, { attendance_session: 'S-2', status: 'Rejected' }]);
  assert.deepEqual(lues.map((s) => s.seance), ['S-2', 'S-3']);
  assert.match(lues[0].libelle, /^Algorithmes · .*12 janv.* · 14 h–16 h$/);
  assert.deepEqual(seancesAContester(null), []);
});

test('« Contester » mène au formulaire, la séance déjà choisie', () => {
  assert.match(page('MesPresencesPage.vue'), /v-if="s\.aContester"[\s\S]{0,80}:to="\{ path: '\/attendance-corrections', query: \{ seance: s\.aContester \} \}"/);
  assert.match(page('AttendanceCorrectionsPage.vue'), /route\.query\.seance/);
});

test('l’étudiant ne voit ni référence, ni matricule, ni filtre du personnel, et lit la réponse', () => {
  const src = page('AttendanceCorrectionsPage.vue');
  assert.match(src, /<section v-if="!estEtudiant" [^>]*>\s*<form [^>]*@submit\.prevent="filtrer"/);
  for (const champ of ['Séance (référence)', 'Étudiant (matricule)']) {
    assert.match(src, new RegExp(`<label v-if="!estEtudiant" class="block">\\s*<span :class="labelClass">${champ.replace(/[()]/g, '\\$&')}</span>`));
  }
  assert.match(src, /v-if="ticket\.decision_reason"[^>]*data-reponse/);
});

test('« Toutes » s’envoie, et la pièce se lit par la demande', () => {
  const src = page('AttendanceCorrectionsPage.vue');
  assert.match(src, /ticketStatusOptions = \['All', 'Submitted'/);
  assert.match(src, /download_request_evidence\?request_name=/);
  assert.doesNotMatch(src, /:href="lienDePiece\(/);
});

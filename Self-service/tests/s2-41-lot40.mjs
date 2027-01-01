// tests/s2-41-lot40.mjs — S2, MANDAT-41, lot 40 : une note n'est demandée qu'à qui suit le module.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { phraseHorsModule, phraseSansNote } from '../src/components/results/suiviNotes.js';

const page = readFileSync(new URL('../src/pages/GradeSubmissionPage.vue', import.meta.url), 'utf8');

test('la page nomme les étudiants du groupe qui ne suivent pas le module, et dit à qui s’adresser', () => {
  assert.equal(phraseHorsModule([]), '');
  assert.equal(phraseHorsModule(undefined), '');
  assert.match(phraseHorsModule(['Étudiante Fictive']), /^Étudiante Fictive est du groupe mais ne suit pas ce module : aucune note n’est attendue\. Si c’est une erreur/);
  assert.match(phraseHorsModule(['A', 'B']), /^A, B sont du groupe mais ne suivent pas ce module/);
});

test('les noms viennent du serveur, à chaque lecture de la liste, et un groupe entier hors du module se dit', () => {
  const lecture = page.slice(page.indexOf('async function loadClassList'), page.indexOf('async function loadSubmissions'));
  assert.match(lecture, /horsModule\.value = data\.not_enrolled \|\| \[\]/);
  assert.match(page, /v-if="!loading && selectedGroup && horsModule\.length" role="status"[^>]*>\{\{ phraseHorsModule\(horsModule\) \}\}/);
  assert.match(page, /Aucun étudiant de ce groupe ne suit ce module/);
});

test('un étudiant arrivé après l’envoi des notes : la page dit qu’il n’en a pas, et qui la saisit', () => {
  assert.equal(phraseSansNote([]), '');
  assert.equal(phraseSansNote(['A']), 'Sans note dans cet envoi : A. L’envoi ne se refait pas : donnez sa note à la scolarité, qui saisit la moyenne du module.');
  assert.match(phraseSansNote(['A', 'B']), /: A, B\. .* donnez leurs notes/);
  const ligne = page.split('\n').find((l) => l.startsWith('const sansNote'));
  const sansNote = (partie, students, grades) => new Function('computed', 'partie', 'students', 'grades', ligne.replace('const sansNote =', 'return'))(
    (f) => f(), { value: partie }, { value: students }, { value: grades });
  const classe = [{ student_id: 'A', student_name: 'A' }, { student_id: 'B', student_name: 'B' }, { student_id: 'C', student_name: 'C' }];
  assert.deepEqual(sansNote(true, classe, { A: 0, B: '', C: 12 }), ['B']);   // un zéro est une note
  assert.deepEqual(sansNote(false, classe, { A: 0, B: '', C: 12 }), []);     // la saisie est ouverte : rien à dire
});

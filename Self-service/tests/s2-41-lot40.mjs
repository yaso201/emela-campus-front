// tests/s2-41-lot40.mjs — S2, MANDAT-41, lot 40 : une note n'est demandée qu'à qui suit le module.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { phraseHorsModule } from '../src/components/results/suiviNotes.js';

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

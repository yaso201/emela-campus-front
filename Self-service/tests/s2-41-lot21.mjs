// tests/s2-41-lot21.mjs — S2, MANDAT-41, lot 21 : l'enseignant retrouve ce qu'il a saisi, et des notes renvoyées repartent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { lireListe, seCorrigeParDemande } from '../src/components/results/suiviNotes.js';

const page = readFileSync(new URL('../src/pages/GradeSubmissionPage.vue', import.meta.url), 'utf8');

test('un brouillon se relit : un zéro est une note, une case vide reste vide', () => {
  const r = lireListe({ students: [{ student_id: 'A', proposed_grade: 0 }, { student_id: 'B', proposed_grade: 12.5 }, { student_id: 'C', proposed_grade: '' }, { student_id: 'D', proposed_grade: null }],
    submission: { name: 'GSUB-1', status: 'Brouillon' }, components: [{ component: 'CC', weight_percent: 40 }] });
  assert.deepEqual(r.notes, { A: 0, B: 12.5, C: '', D: '' });
  assert.equal(r.saisie.status, 'Brouillon');
  assert.deepEqual(r.composantes.map((c) => c.component), ['CC']);
});

test('une liste sans saisie ni composantes se lit quand même', () => {
  assert.deepEqual(lireListe({ students: [{ student_id: 'A' }] }), { etudiants: [{ student_id: 'A' }], notes: { A: '' }, saisie: null, composantes: [] });
  assert.deepEqual(lireListe(), { etudiants: [], notes: {}, saisie: null, composantes: [] });
});

test('des notes renvoyées se corrigent ; des notes parties se relisent sans se modifier', () => {
  assert.equal(seCorrigeParDemande('Rejetée'), false);
  assert.match(page, /const fermee = computed\(\(\) => isDeadlinePassed\.value \|\| partie\.value\)/);
  assert.match(page, /La scolarité vous renvoie ces notes\./);
  assert.match(page, /:disabled="fermee"/);
});

test('la date limite est un jour, sans heure, et la grille se relit après chaque enregistrement', () => {
  const formatee = page.slice(page.indexOf('const deadlineFormatted'), page.indexOf('const hasDraftData'));
  assert.doesNotMatch(formatee, /hour|minute/);
  for (const acte of ['async function saveDraft', 'async function submitGrades']) {
    const corps = page.slice(page.indexOf(acte), page.indexOf('finally', page.indexOf(acte)));
    assert.match(corps, /await loadClassList\(\);\s+await loadSubmissions\(\);/, acte);
  }
});

test('les composantes se disent en français, et la confirmation ne dit plus « irréversible »', () => {
  assert.doesNotMatch(page, /EVALUATION_COMPONENTS|irréversible|\{\{ selectedComponent \}\}|\{\{ c \}\}/);
  assert.match(page, /for="saisie-groupe"/); assert.match(page, /for="saisie-composante"/);
});

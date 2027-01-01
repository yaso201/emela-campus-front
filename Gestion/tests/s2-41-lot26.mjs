// S2 — MANDAT-41, lot 26 : ce qui manque avant le jury est nommé, à l'écran de la cohorte et au tableau du jury.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bilanDesAbsents, bilanDesManques, direLesManques } from '../src/views/notes/notesManquantes.js';
import { nomsDesRoles } from '../src/views/dossiers/roles.js';
import { semesterResults } from '../src/api/mock/fixtures-l4c.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');

test('chaque moyenne à valider est nommée sous l’étudiant ; rien quand il ne manque rien', () => {
  assert.equal(direLesManques({ missing_grades: ['Analyse (Fondements)', 'Réseaux (Systèmes)'] }), 'Moyenne à valider : Analyse (Fondements), Réseaux (Systèmes).');
  for (const r of [{ missing_grades: [] }, {}]) assert.equal(direLesManques(r), null);
});

test('le bilan compte les étudiants concernés, accordé, et se tait quand rien ne manque', () => {
  const r = (n) => ({ missing_grades: Array(n).fill('X (Y)') });
  assert.equal(bilanDesManques([r(0), {}]), null);
  assert.equal(bilanDesManques(undefined), null);
  assert.match(bilanDesManques([r(1), r(0)]).lead, /^Un étudiant n’a pas toutes ses moyennes/);
  assert.match(bilanDesManques([r(1), r(3)]).lead, /^2 étudiants n’ont pas toutes leurs moyennes/);
});

test('les inscrits hors du tableau sont nommés, avec leur statut s’ils ne sont pas actifs, et la liste longue s’abrège', () => {
  const g = (n, extra) => ({ student_name: 'Nom ' + n, academic_status: 'ACT', academic_status_label: 'Actif', ...extra });
  assert.equal(bilanDesAbsents([], ['a', 'b']), null);
  assert.equal(bilanDesAbsents([g(1)], ['un.', 'plusieurs.']).text, 'Nom 1. un.');
  assert.equal(bilanDesAbsents([g(1), g(2, { academic_status: 'COA', academic_status_label: 'Congé académique' })], ['un.', 'plusieurs.']).text,
    'Nom 1, Nom 2 (Congé académique). plusieurs.');
  assert.match(bilanDesAbsents([1, 2, 3, 4, 5, 6, 7, 8].map((n) => g(n)), ['un.', 'plusieurs.']).text, /Nom 6 et 2 autres\. plusieurs\.$/);
});

test('les deux écrans le disent, et la pastille « validé » ne couvre pas un semestre incomplet', () => {
  const cohorte = lire('views/notes/CohortResultsPanel.vue'); const jury = lire('views/DeliberationView.vue');
  for (const vue of [cohorte, jury]) for (const appel of ['v-if="manques"', 'v-if="absents"', 'direLesManques(r)']) assert.ok(vue.includes(appel), appel);
  assert.ok(cohorte.indexOf('r.missing_grades?.length" status="incomplete"') < cohorte.indexOf("r.semester_validated ? 'valide'"));
  // Une cohorte dont personne n'a de note n'est plus « vide » : elle nomme ses inscrits.
  assert.match(cohorte, /isEmpty: \(d\) => !d\?\.rows\?\.length && !d\?\.without_result\?\.length/);
  assert.match(lire('api/deliberation.js'), /hors_du_tableau: \(d && d\.out_of_table\) \|\| \[\]/);
  assert.equal(semesterResults({}).without_result.length, 1);
});

test('qui décide d’un dossier se lit avec les noms d’usage des rôles', () => {
  assert.equal(nomsDesRoles('Education Manager, Gestionnaire académique, System Manager, Quality Manager'),
    'Responsable de la scolarité, Gestionnaire académique, Administration technique, Responsable qualité');
  for (const rien of [null, undefined, '']) assert.equal(nomsDesRoles(rien), '');
  assert.match(lire('views/DossiersView.vue'), /nomsDesRoles\(detailOf\?\.decider_role \|\| current\.decider_role\)/);
  assert.match(lire('views/AwaitingDeciderView.vue'), /nomsDesRoles\(d\.decider_role\)/);
});

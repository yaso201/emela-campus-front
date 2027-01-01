// tests/s2-41-lot23.mjs — S2, MANDAT-41, lot 23 : les reliquats sans année suivante, la clôture du jury, la pièce déjà émise.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('sans l’année suivante, l’écran le dit avant la saisie et mène au calendrier (DEC-370 (3))', () => {
  const vue = lire('views/ReliquatsView.vue');
  assert.match(vue, /const sansAnneeSuivante = computed\(\(\) => candState\.value === 'ready' && !Object\.values\(candidats\.value\.default_deadlines \|\| \{\}\)\.some\(Boolean\)\)/);
  assert.match(vue, /if \(sansAnneeSuivante\.value\) return 'L’année suivante est à créer d’abord\.'/);
  assert.match(vue, /v-if="sansAnneeSuivante"[\s\S]{0,300}router-link :to="\{ name: 'calendar' \}"/);
});

test('la clôture du jury dit qu’elle ferme le rattrapage de l’année (Art. 31.1)', () => {
  assert.match(lire('views/notes/ClotureDeliberation.vue'), /rattrapage de toute l’année<\/b> pour cette promotion, qui précède le jury \(Art\. 31\.1\)/);
});

test('« produit à l’émission » ne se dit que d’une pièce pas encore émise', () => {
  assert.match(lire('views/DocumentsView.vue'), /<p v-if="!request\.issued_on"[^>]*>\s*Aucun aperçu pour ce document/);
});

test('la décision du jury propose le statut qui va avec, parmi ceux que le dossier admet', async () => {
  const { DECISIONS, statutPropose } = await import('../src/views/notes/decisions.js');
  assert.deepEqual(Object.keys(DECISIONS).map((d) => statutPropose(d)), ['ACT', 'ACT', 'ACT', 'PCO', 'RED', 'EXC', 'REO', 'COA']);
  assert.equal(statutPropose('PCO', ['ACT', 'RED']), '', 'un statut que le dossier n’admet pas ne se propose pas');
  assert.equal(statutPropose(''), '');
  const vue = lire('views/notes/DecisionForm.vue');
  assert.match(vue, /watch\(attendu, \(nouveau, ancien\) => \{ if \(nouveau && \(!form\.new_academic_status \|\| form\.new_academic_status === ancien\)\)/, 'un statut choisi à la main n’est pas écrasé');
  assert.match(vue, /donne d’ordinaire le statut/);
});

test('clore une année qui n’est pas la courante garde l’année courante, et avertit d’une bascule (J5-3)', () => {
  const vue = lire('views/ClosureView.vue');
  assert.match(vue, /newCurrentYear\.value = estCourante\.value \? '' : d\.value\.current_academic_year/);
  assert.match(vue, /tout le campus suivrait/);
  assert.equal(vue.match(/\{\{ verbe \}\} l’année courante/g).length, 2);
  assert.equal(vue.match(/v-if="bascule" role="alert"/g).length, 2);
});

test('le rattrapage dit la règle : la meilleure des deux notes, lue à deux décimales (Art. 29.1, DEC-358)', () => {
  const vue = lire('views/notes/RetakePanel.vue');
  assert.doesNotMatch(vue, /la note remplace/);
  assert.equal(vue.match(/meilleure des deux/g).length, 2);
  assert.match(vue, /minimumFractionDigits: 2, maximumFractionDigits: 2/);
  for (const f of ['views/notes/RetakePanel.vue', 'views/ReliquatsView.vue']) assert.doesNotMatch(lire(f), /step="0\.25"/, f);
});

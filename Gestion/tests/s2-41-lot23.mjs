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

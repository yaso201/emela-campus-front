// S2 — MANDAT-42, lot 25 (A-42-56, E-42-25) : sans résultat de semestre, la demande n'a pas encore de filière ; la file l'omet, elle n'écrit pas « null ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const vue = readFileSync(new URL('../src/views/DocumentsView.vue', import.meta.url), 'utf8');
const ligne = vue.match(/subtitle: (\[r\.doc_label[^\n]+),\n/)[1];
const lire = (r) => new Function('r', 'periode', `return ${ligne}`)(r, () => 'année 2026-2027');

test('la ligne de la file dit ce qu’elle sait, rien de plus', () => {
  assert.equal(lire({ doc_label: 'Relevé annuel', program_label: null }), 'Relevé annuel · année 2026-2027');
  assert.equal(lire({ doc_label: 'Relevé annuel', program_label: 'LMI' }), 'Relevé annuel · année 2026-2027 · LMI');
});

test('la fiche dit qu’il n’y a pas encore de résultat, au lieu d’un blanc', () => {
  assert.match(vue, /\{\{ request\.program_label \|\| 'pas encore de résultat' \}\}/);
});

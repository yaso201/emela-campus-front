// S2 — MANDAT-42, lot 28 (A-42-58, E-42-26) : « Peupler depuis les inscriptions » dit le niveau de chaque candidat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('le niveau est écrit à côté du matricule, avant la pastille d’éligibilité', () => {
  const vue = readFileSync(new URL('../src/views/GroupsView.vue', import.meta.url), 'utf8');
  const liste = vue.slice(vue.indexOf('v-for="s in eligible"'), vue.indexOf('Inscrit à la filière'));
  assert.match(liste, /\{\{ s\.student \}\}<\/span>\s*<span v-if="s\.academic_level_label \|\| s\.academic_level"[^>]*>\{\{ s\.academic_level_label \|\| s\.academic_level \}\}<\/span>/);
});

// S2 — MANDAT-41 (E-41-19) : des crédits s'écrivent « 30 » et « 4,5 », sur chaque écran qui en montre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { credits } from '../src/views/notes/credits.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');

test('un entier s’écrit comme avant, un demi-crédit à la virgule', () => {
  assert.deepEqual([30, 30.0, '30', 0, 4.5, '6.5', null, undefined, '', '—'].map(credits), ['30', '30', '30', '0', '4,5', '6,5', '—', '—', '—', '—']);
});

test('aucun écran de Gestion n’écrit des crédits sans cette règle', () => {
  const ecrans = ['ReliquatsView', 'DeliberationView', 'CouncilCandidatesView', 'RepartitionView', 'CatalogueView', 'notes/CohortResultsPanel', 'dossiers/FactsPanel', 'dossiers/MutualisationPanel'];
  const champ = /\b(?:\w+\??\.)+(?:total_ects(?:_earned|_possible)?|cumulative_ects|ects_credits|ects_earned|ects_possible|shared_ects|credits_recognized|credits_missing|ects)\b/g;
  for (const e of ecrans) {
    const s = lire('views/' + e + '.vue');
    const nus = [...s.matchAll(champ)].filter((m) => !/credits\($/.test(s.slice(0, m.index)) && !/v-if="$/.test(s.slice(0, m.index)) && !/^ === null/.test(s.slice(m.index + m[0].length)))
      .map((m) => m[0]);
    assert.deepEqual(nus, [], e);
  }
});

test('une unité à demi-crédits se crée à l’écran, et la maquette l’écrit à la virgule', () => {
  assert.match(lire('views/structure/UeForm.vue'), /v-model\.number="form\.ects_credits" type="number" min="1" step="0\.5"/);
  assert.match(lire('views/structure/ModuleForm.vue'), /v-model\.number="form\.custom_coefficient" type="number" min="0\.5" step="0\.5"/);
  assert.match(lire('views/StructureView.vue'), /coefficient \{\{ credits\(m\.coefficient\) \}\}/);
  assert.match(lire('api/structure.js'), /metric: String\(ue\.ects_credits \?\? ''\)\.replace\('\.', ','\)/);
});

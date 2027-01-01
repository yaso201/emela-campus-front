// S2 — MANDAT-41 (E-41-19) : l'étudiant lit « 4,5 crédits », et « 30 » comme avant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculDeLUe, credits } from '../src/components/results/credits.js';

const lire = (p) => readFileSync(new URL('../src/components/results/' + p, import.meta.url), 'utf8');

test('un entier s’écrit comme avant, un demi-crédit à la virgule', () => {
  assert.deepEqual([30, 30.0, 0, 4.5, '6.5', null, undefined].map(credits), ['30', '30', '0', '4,5', '6,5', '—', '—']);
});

test('la page Résultats n’écrit aucun crédit sans cette règle', () => {
  for (const [f, n] of [['SemesterBlock.vue', 3], ['UEBlock.vue', 2], ['ReliquatsBlock.vue', 1]]) {
    const s = lire(f);
    assert.equal((s.match(/credits\((?:semester|ue|d)\.[a-z_]+\)/g) || []).length, n, f);
    assert.doesNotMatch(s, /\{\{ (?:semester|ue|d)\.(?:total_ects|cumulative_ects|ects_)/, f);
  }
});

test('le calcul montré est celui de la moyenne : les coefficients ne s’arrondissent plus', () => {
  const module = (module_average, coefficient) => ({ module_average, coefficient });
  assert.equal(calculDeLUe([module(9, 3), module(10.5, 1.5)], 9.5), '(9×3 + 10,5×1,5) / 4,5 = 9,50 /20');
  assert.equal(calculDeLUe([module(12.8, 9), module(14.2, 9)], 13.5), '(12,8×9 + 14,2×9) / 18 = 13,50 /20');
  assert.equal(calculDeLUe([module(null, 2), module(14, 2)], 14), '(14×2) / 2 = 14,00 /20');
  assert.equal(calculDeLUe([], 12), '');
  assert.equal(calculDeLUe([module(14, 2)], null), '');
  assert.match(lire('UEBlock.vue'), /:formula="calculDeLUe\(ue\.modules, ue\.ue_average\)"/);
  assert.match(lire('ModulesTable.vue'), /credits\(mod\.coefficient\)/);
});

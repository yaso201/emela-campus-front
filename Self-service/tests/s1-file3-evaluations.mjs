// S1 — MANDAT-40, lot 42 (E-30) : la page des évaluations ne nomme pas un module du serveur à l'étudiant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('aucun nom de module dans le texte de la page', () => {
  const page = readFileSync(new URL('../src/pages/EvalsPage.vue', import.meta.url), 'utf8');
  const texte = page.slice(page.indexOf('<template>')).replace(/<[^>]*>|\{\{[^}]*\}\}/g, ' ');
  assert.doesNotMatch(texte, /\b[a-z]+_[a-z_]+\b/);
});

// S2 — MANDAT-41, lot 30 : la page « Discipline » dit les motifs et la suite de la procédure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/pages/DisciplinePage.vue', import.meta.url), 'utf8');

test('chaque motif se lit : sanction, classement, levée, appel', () => {
  for (const champ of ['pronounce_reason', 'closure_reason', 'lift_reason', 'appeal_reason']) assert.match(page, new RegExp(`v-if="row\\.${champ}"`), champ);
  assert.doesNotMatch(page, /ground_details/, 'l’exposé des faits reste au dossier');
});

test('convoqué : l’assistance se dit ; prononcée : le délai d’appel part de la notification', () => {
  assert.match(page, /row\.status === 'Convoquée'"[^>]*>[^<]*peut vous assister \(Art\. 18\.4\)/);
  assert.match(page, /row\.status === 'Prononcée'"[^>]*>[^<]*Votre délai d’appel court à partir de cette notification/);
});

// S2 — MANDAT-42, lot 11 — ce qu'un lecteur d'écran dit de nos pages : trois défauts relevés par axe-core (WCAG 2.1 AA), corrigés et tenus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = (nom) => readFileSync(new URL(`../src/pages/${nom}.vue`, import.meta.url), 'utf8');

test('la langue se choisit dans une liste qui porte son nom', () => {
  assert.match(page('PreferencesPage'), /<label for="langue"[^>]*>Langue d'affichage<\/label>[\s\S]*<select\s+id="langue"/);
});

test('« Non lu » se lit : un point n’a de nom que s’il est une image', () => {
  assert.match(page('NotificationsPage'), /role="img" aria-label="Non lu"/);
});

test('le lien vers Moodle se nomme par ce qu’on en voit', () => {
  const lien = page('AccountPage').match(/<a\s+:href="moodleLaunchUrl"[\s\S]*?<\/a>/)[0];
  assert.doesNotMatch(lien, /aria-label/);
  assert.match(lien, /Moodle \(Cours en ligne\)/);
});

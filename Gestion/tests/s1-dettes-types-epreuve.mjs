// tests/s1-dettes-types-epreuve.mjs — S1, MANDAT-40, lot 69 : les sept types d'épreuve du serveur (`EXAM_SESSION_TYPES`).
// Avant : le projet (« PRJ »), soumis au préavis par le serveur, se lisait en cours dans la grille.
//   Exécution : `node --test tests/s1-dettes-types-epreuve.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estEpreuve } from '../src/api/planning.js';

test('les sept types d’épreuve, et aucun type de cours', () => {
  for (const t of ['DS', 'CC', 'PRJ', 'Colle', 'EXM', 'ORAL', 'Soutenance']) assert.equal(estEpreuve(t), true, t);
  for (const t of ['CM', 'TA', 'TD', 'TP', 'PJ', 'Autres', 'Cours', '', null]) assert.equal(estEpreuve(t), false, String(t));
});

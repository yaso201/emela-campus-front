// S2 — MANDAT-41, lot 4 : une pièce officielle s'affiche en pages A4, à la largeur de l'écran, dans un cadre fermé.
//   Exécution : `node --test tests/s2-41-apercu-piece.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { echelle, pagesDe } from '../src/components/documents/pieceOfficielle.js';

const source = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('le format et le nombre de pages ; un ancien document n’en a pas', () => {
  assert.deepEqual(pagesDe('<section class="pg de">1</section><section class="pg de">2</section>'), { largeur: 794, hauteur: 2280 });
  assert.deepEqual(pagesDe('<section class="pg pay">1</section>'), { largeur: 1123, hauteur: 812 });
  assert.equal(pagesDe('<!doctype html><p>Reçu</p>'), null);
  assert.equal(pagesDe(null), null);
});

test('la page rétrécit au téléphone et ne s’agrandit jamais', () => {
  assert.deepEqual([echelle(397, 794), echelle(1200, 794), echelle(0, 794)], [0.5, 1, 1]);
});

test('le cadre est fermé : ni script, ni accès à la page qui l’ouvre', () => {
  assert.match(source('components/documents/ApercuPiece.vue'), /<iframe :srcdoc="html" sandbox=""/);
  assert.match(source('pages/DocumentsPage.vue'), /<ApercuPiece v-else-if="previewPages"/);
});

// tests/l4f-revue.mjs — les constats des revues de MANDAT-18 sur les pages de présences (RAPPORT-MANDAT-18 §3.9).
//
// Lot 1, « Absences justifiées » (`AttendanceLeavesPage.vue`) :
// - M5 (CR-06) : la pièce n'est un lien que vers un fichier privé du site (`/private/files/…`) ; une autre adresse
//   (`javascript:…`, un site tiers) s'affiche en nom, sans lien ;
// - M15 (AC-10) : une séance dit le nom de sa salle (`room_name`), jamais son identifiant (`HTL-ROOM-…`) ;
// - M18 (AC-13) : le choix d'une pièce a un nom accessible propre, est décrit par la pièce attendue, et son focus au
//   clavier se voit.
//   Exécution : `node --test tests/l4f-*.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as format from '../src/components/attendance/format.js';

const page = (name) => readFileSync(new URL(`../src/pages/${name}`, import.meta.url), 'utf8');
const LEAVES = 'AttendanceLeavesPage.vue';

test('M5 : lienDePiece ne rend une adresse que pour un fichier privé du site', () => {
  assert.equal(typeof format.lienDePiece, 'function', 'format.js n’exporte pas lienDePiece');
  assert.equal(format.lienDePiece('/private/files/certificat.pdf'), '/private/files/certificat.pdf');
  for (const autre of ['javascript:alert(1)', ' javascript:alert(1)', 'https://exemple.test/x.pdf',
    '/files/public.pdf', '//exemple.test/private/files/x.pdf', '', null, undefined, 42]) {
    assert.equal(format.lienDePiece(autre), null, `lien rendu pour ${String(autre)}`);
  }
});

test('M5 : la page ne fait de la pièce un lien que par lienDePiece', () => {
  const src = page(LEAVES);
  const liens = [...src.matchAll(/<a\b[^>]*:href="([^"]+)"[^>]*>/g)];
  const pieces = liens.filter(([, href]) => /attachment/.test(href));
  assert.ok(pieces.length > 0, 'aucun lien de pièce trouvé');
  for (const [balise, href] of pieces) {
    assert.match(href, /^lienDePiece\(/, `lien de pièce hors lienDePiece : ${balise}`);
    assert.match(balise, /v-if="lienDePiece\(/, `lien de pièce rendu sans garde : ${balise}`);
  }
});

test('M15 : une séance dit le nom de sa salle, pas son identifiant', () => {
  const src = page(LEAVES);
  assert.match(src, /\broom_name\b/, 'la page ne lit pas room_name');
  assert.doesNotMatch(src, /\bs\.room\b(?!_)/, 'la page affiche encore l’identifiant de la salle (s.room)');
});

test('M18 : chaque choix de pièce a son nom, sa description et un focus visible', () => {
  const src = page(LEAVES);
  const choix = [...src.matchAll(/<label\b([^>]*)>((?:(?!<\/label>)[\s\S])*?<input\b[^>]*type="file"[^>]*>)/g)];
  assert.ok(choix.length >= 2, `deux choix de pièce attendus, ${choix.length} trouvé(s)`);
  for (const [, attributsLabel, contenu] of choix) {
    const input = contenu.match(/<input\b[^>]*type="file"[^>]*>/)[0];
    assert.match(input, /\baria-label="[^"]{8,}"/, `nom accessible générique : ${input}`);
    const decrit = input.match(/\baria-describedby="([^"]+)"/);
    assert.ok(decrit, `choix de pièce sans description : ${input}`);
    assert.match(src, new RegExp(`\\bid="${decrit[1]}"`), `description ${decrit[1]} absente de la page`);
    assert.match(attributsLabel, /focus-within:ring-2/, `focus au clavier invisible : <label${attributsLabel}>`);
  }
});

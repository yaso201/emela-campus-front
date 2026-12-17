// L4I (MANDAT-24) · E7 — le libellé de l'échéance des reliquats : « Jusqu'au … inclus » (D-ESPACE-ECHEANCE-LIBELLE-01 ;
// Q-24-1, MOA, 17/12 12 h 00, `447d9af`). « Avant le 20 décembre » laisse croire que le 20 est hors délai ; le serveur
// compte le jour de l'échéance dans le délai.
// Le contrat lit le GABARIT seul : le commentaire d'en-tête du composant cite « Avant le … » pour dire qu'il n'est plus.
// Le jour J dit « Jusqu'au … inclus — c'est le dernier jour. » (Q-24-1 bis, tranchée par la MOA le 17/12 à 17 h 55 ;
// addendum de VERDICT-MANDAT-24-PC1, `b9195a1`) : « c'est aujourd'hui » ne disait pas que le délai finit ce jour-là.
// Sur main (ddf71fd) : rouge — le gabarit dit « Avant le ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(resolve(racine, 'src/components/results/ReliquatsBlock.vue'), 'utf8');
// Le texte rendu : le gabarit, ses commentaires écartés.
const gabarit = source.slice(source.indexOf('<template>'), source.lastIndexOf('</template>')).replace(/<!--[\s\S]*?-->/g, '');

test('E7 : l\'échéance à venir se dit « Jusqu\'au … inclus », jamais « Avant le »', () => {
  assert.ok(!/Avant le/.test(gabarit), 'le gabarit dit encore « Avant le »');
  const ligne = gabarit.match(/Jusqu[’']au \{\{ fr\(d\.deadline\) \}\} inclus[^\n]*/);
  assert.ok(ligne, 'le gabarit ne dit pas « Jusqu’au {date} inclus »');
  assert.match(ligne[0], /— \{\{ reste\(d\.days_left\) \}\}/, 'les jours qui restent ne suivent plus la date');
});

test('E7 : les deux autres libellés du bloc ne changent pas', () => {
  assert.match(gabarit, /Échéance du \{\{ fr\(d\.deadline\) \}\}\./);
  assert.match(gabarit, /Échéance passée le \{\{ fr\(d\.deadline\) \}\}\./);
});

test('E7 (Q-24-1 bis, MOA 17/12 17 h 55) : le jour J dit « Jusqu’au … inclus — c’est le dernier jour. »', () => {
  const reste = source.match(/const reste = \(n\) => \(n === 0 \? '([^']*)'/);
  assert.ok(reste, 'la fonction des jours qui restent est introuvable');
  assert.equal(reste[1], 'c’est le dernier jour', 'le jour J ne dit pas « c’est le dernier jour »');
  assert.ok(!/aujourd[’']hui/.test(reste[1]), 'le jour J dit encore « aujourd’hui »');
  // La phrase entière : la date, « inclus », le tiret, les jours qui restent, le point final.
  assert.match(gabarit, /Jusqu[’']au \{\{ fr\(d\.deadline\) \}\} inclus<template v-if="[^"]*"> — \{\{ reste\(d\.days_left\) \}\}<\/template>\./);
});

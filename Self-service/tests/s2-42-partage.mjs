// S2 — MANDAT-42, lot 3 (DEC-390) — « Partage de mes pièces ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findStaticRoute, routeAdmits } from '../src/router/routes.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const page = lire('pages/PartagePage.vue');
const usage = lire('composables/usePartage.js');

test('l’étudiant et l’ancien étudiant y entrent, personne d’autre', () => {
  const r = findStaticRoute('/partage');
  assert.deepEqual(['student', 'dossier', 'instructor', 'candidate', 'generic', 'employee'].filter((p) => routeAdmits(r, p)), ['student', 'dossier']);
});

test('la page est offerte depuis « Mon compte » et l’accueil réduit', () => {
  assert.match(lire('pages/AccountPage.vue'), /\['student', 'dossier'\]\.includes\(profile\.profile\)"\s+to="\/partage"/);
  assert.match(lire('components/blocks/DossierAccueil.vue'), /to: '\/partage'/);
});

test('chaque geste a son point d’entrée, et l’écran relit après lui', () => {
  for (const nom of ['get_my_shares', 'share_document', 'answer_request', 'withdraw_share', 'download_my_document']) assert.match(usage, new RegExp(`document_sharing\\.${nom}'`));
  assert.match(usage, /await acte\(\);[\s\S]{0,120}await load\(\);/);
  assert.match(usage, /if \(busy\.value\) return false;/);
});

test('une demande dit qui, pourquoi et jusqu’à quand ; une adresse ordinaire se signale', () => {
  for (const champ of ['d.organisme', 'd.personne', 'd.adresse', 'd.motif', 'd.repondre_avant']) assert.ok(page.includes(champ), champ);
  assert.match(page, /v-if="d\.adresse_libre"/);
});

test('un retrait se confirme ; une pièce révoquée n’offre aucun geste', () => {
  assert.match(page, /aRetirer !== p\.name/);
  assert.match(page, /<div v-if="p\.active" class="flex flex-wrap gap-2">/);
});

test('aucun lien ni code de partage ne passe par l’écran', () => {
  assert.doesNotMatch(page + usage, /jeton|\bcode\b(?! sont| partent)/);
});

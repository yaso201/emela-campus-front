// S2 — MANDAT-42, lot 7 (D19) : la carte étudiante vit dans l'espace, à l'adresse qu'elle avait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routeAdmits, routes } from '../src/router/routes.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const vue = lire('components/compte/CarteEtudiante.vue');

test('la carte est à l’étudiant, à la même adresse qu’avant', () => {
  const route = routes.find((r) => r.path === '/student-card');
  assert.deepEqual(['student', 'dossier', 'instructor', 'generic'].map((p) => routeAdmits(route, p)), [true, false, false, false]);
  assert.match(lire('pages/AccountPage.vue'), /v-if="profile\.profile === 'student'"\s+to="\/student-card"/);
});

test('elle se lit par un POST : le serveur inscrit la carte au registre', () => {
  assert.match(vue, /useFrappeCall\('portal_app\.api\.attendance\.campus_services\.get_student_card_payload'\)/);
  assert.match(lire('composables/useFrappeCall.js'), /method: 'POST'/);
});

test('attente, refus, photo absente ou perdue, carré absent : chaque cas a sa phrase', () => {
  for (const bout of [/v-if="carte\.loading"/, /v-else-if="carte\.error"/, /@error="sansPhoto = true"/, /Votre photo manque/, /n’est pas disponible pour l’instant/]) assert.match(vue, bout);
  assert.doesNotMatch(vue, /v-html/); // le SVG du serveur est une image, jamais du HTML
});

test('chaque tuile que le serveur nomme a son image', () => {
  const table = lire('components/blocks/ServicesBlock.vue').match(/const iconComponents = \{([\s\S]*?)\n\};/)[1];
  for (const nom of ['calendar-plus-o', 'qrcode', 'id-card-o', 'folder-open-o', 'exclamation-triangle', 'check-square-o', 'bell-o', 'line-chart', 'book', 'calendar']) {
    assert.match(table, new RegExp(`\\b${nom.replace(/-/g, '_')}:`), nom);
  }
});

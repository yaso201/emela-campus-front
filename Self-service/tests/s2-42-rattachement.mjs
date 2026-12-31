// S2 — MANDAT-42, lot 2 (DEC-391, C1) : un compte sans dossier trouve « Je suis étudiant » à l'accueil et dans « Mon compte ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');

test('l’invitation mène à la page publique, sans passer par le routeur de l’espace', () => {
  const vue = lire('components/compte/RattachementEtudiant.vue');
  assert.match(vue, /<a\s+href="\/emela\/rattachement"/);
  assert.doesNotMatch(vue, /router-link|target="_blank"/);
});

test('elle n’est offerte qu’à un compte sans profil', () => {
  assert.match(lire('pages/AccountPage.vue'), /<RattachementEtudiant v-if="profile\.profile === 'generic'" \/>/);
  const accueil = lire('pages/CockpitPage.vue');
  const generique = accueil.slice(accueil.indexOf('`generic-${refreshKey}`'));
  assert.match(generique, /<RattachementEtudiant/);
  assert.equal(accueil.split('<RattachementEtudiant').length, 2);
});

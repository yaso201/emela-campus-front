// tests/s1-socle-personnel.mjs — S1, MANDAT-39 lot 2 : l'écran « Personnel ».
//   Exécution : `node --test tests/s1-socle-personnel.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { accuses, avertissements, phraseCompte } from '../src/views/administration/compte.js';
import * as M from '../src/api/mock/socle.js';

const ici = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(ici, '..', 'src', rel), 'utf8');
const { profiles } = M.getStaffOptions();
const formation = profiles.find((p) => p.profile === 'Formation');

test('un profil cloisonné sans filière exige l’accusé ; avec une filière, plus rien', () => {
  const sans = avertissements(formation, []);
  assert.equal(accuses(sans, []), null);
  assert.deepEqual(accuses(sans, ['W-PORTEE-NULLE']), ['W-PORTEE-NULLE']);
  // L'accusé coché AVANT de choisir la filière ne part pas : le serveur le refuserait.
  assert.deepEqual(accuses(avertissements(formation, ['Bachelor Informatique']), ['W-PORTEE-NULLE']), []);
  assert.deepEqual(avertissements(null, []), []);
});

test('le succès dit si l’invitation est partie', () => {
  const c = { full_name: 'A B', user: 'a@example.com', profile: 'Scolarité' };
  assert.match(phraseCompte({ ...c, invited: true }), /invitation est partie/);
  assert.match(phraseCompte({ ...c, invited: false }), /n’est pas partie/);
  assert.doesNotMatch(phraseCompte(c), /invitation/);
});

test('aucun mot de passe : ni champ, ni paramètre, ni réponse', () => {
  for (const f of ['views/administration/CompteForm.vue', 'views/administration/PersonnelView.vue']) {
    assert.doesNotMatch(src(f), /type="password"|password|new_password/);
  }
  const lu = M.createStaffAccount({ first_name: 'Essai', last_name: 'Un', email: 'Essai.Un@example.com', profile: 'Scolarité' });
  assert.deepEqual(Object.keys(lu).filter((k) => /pass|key|link|token/.test(k)), []);
  assert.throws(() => M.createStaffAccount({ first_name: 'x', last_name: 'y', email: 'essai.un@example.com', profile: 'Scolarité' }), /existe déjà/);
});

test('l’écran et ses actes sont à l’administration des accès seule', () => {
  assert.match(src('nav.js'), /view: 'PersonnelView', need: 'grant_role'/);
  const s = src('views/administration/PersonnelView.vue');
  assert.doesNotMatch(s, /write:charpente/);
  assert.match(s, /v-if="can\('grant_role'\)"/);
});

test('désactiver demande une confirmation, réactiver non', () => {
  assert.match(src('views/administration/PersonnelView.vue'), /c\.enabled \? demander\(c\) : basculer\(c\)/);
});

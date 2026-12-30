// tests/s1-socle-etablissement.mjs — S1, MANDAT-39 lot 4 : l'écran « Établissement ».
//   Exécution : `node --test tests/s1-socle-etablissement.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { champsEtablissement, lignesEtablissement } from '../src/views/administration/etablissement.js';
import { modifications } from '../src/views/administration/modifications.js';
import * as M from '../src/api/mock/socle.js';

const ici = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(ici, '..', 'src', rel), 'utf8');

test('le nom et le sigle se posent à la création et ne se modifient pas', () => {
  assert.deepEqual(champsEtablissement(null).map((c) => c.key), ['company_name', 'abbr']);
  const { school } = M.getSchool({});
  const cles = champsEtablissement(school).map((c) => c.key);
  for (const fige of ['company_name', 'abbr', 'country', 'default_currency']) assert.ok(!cles.includes(fige));
});

test('vider une coordonnée part à null et se relit vide', () => {
  const { school } = M.getSchool({});
  const { email, ...reste } = school;
  const values = modifications(champsEtablissement(school), school, reste);
  assert.ok(email);
  assert.deepEqual(values, { email: null });
  assert.equal(M.updateSchool({ values }).email, null);
});

test('la date se lit en français, l’absence se dit', () => {
  const l = lignesEtablissement({ company_name: 'E', abbr: 'E', country: 'Benin', default_currency: 'XOF', date_of_establishment: '2010-10-01' });
  assert.equal(l.find((x) => x.key === 'date_of_establishment').value, '01/10/2010');
  assert.equal(l.find((x) => x.label === 'Pays').value, 'Bénin');
  assert.match(src('views/administration/EtablissementView.vue'), /non renseigné/);
});

test('créer n’est offert que si le serveur dit qu’il n’y en a aucun', () => {
  assert.match(src('views/administration/EtablissementView.vue'), /data\?\.can_create/);
  assert.match(src('nav.js'), /view: 'EtablissementView', need: 'write:charpente'/);
});

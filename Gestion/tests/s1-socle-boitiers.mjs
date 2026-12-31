// tests/s1-socle-boitiers.mjs — S1, MANDAT-39 lot 23 : l'état des clés des boîtiers de présence.
//   Exécution : `node --test tests/s1-socle-boitiers.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as B from '../src/views/administration/boitiers.js';
import * as M from '../src/api/mock/socle-boitiers.js';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/administration/BoitiersView.vue';

test('la page est sous la clé de la garde', () => {
  assert.match(src('nav.js'), /view: 'BoitiersView', need: 'read:attendance_infra'/);
  assert.match(src('permissions.js'), /'read:attendance_infra'/);
  assert.match(src('router.js'), /BoitiersView,/);
});

test('à jour, à renouveler, jamais datée : trois états, et le bandeau les compte', () => {
  const r = M.getAttendanceInfraReadiness();
  assert.deepEqual(r.api_clients.map((c) => B.etat(c).texte), ['À jour', 'À renouveler', 'Jamais datée']);
  assert.match(B.bilan(r).lead, /^2 clés sont à renouveler/);
  assert.match(B.bilan({ ...r, api_clients: r.api_clients.slice(1, 2) }).lead, /^Une clé est/);
  assert.equal(B.bilan({ ...r, api_clients: r.api_clients.slice(0, 1) }).ok, true);
  assert.equal(B.echeance(r.api_clients[2]), '—');
  assert.equal(B.renouvelee({ token_last_rotated_on: '2026-12-01 08:15:00.123' }), '1 décembre 2026');
});

test('aucun morceau de jeton à l’écran, aucun geste', () => {
  assert.doesNotMatch(src(VUE) + src('views/administration/boitiers.js'), /token_hint|token_fingerprint|rotate_/);
  assert.doesNotMatch(src(VUE), /<button/);
});

test('sans boîtier relié, la page le dit ; un refus aussi', async () => {
  const lireAvec = (f) => jouerEcran(VUE, { 'socle.js': { getAttendanceInfraReadiness: f } });
  assert.equal((await lireAvec(async () => ({ ...M.getAttendanceInfraReadiness(), api_clients: [] }))).lire('state'), 'empty');
  const plein = await lireAvec(async () => M.getAttendanceInfraReadiness());
  assert.equal(plein.lire('state'), 'ready');
  assert.equal(plein.lire('dit').ok, false);
  assert.equal((await lireAvec(async () => { throw new Error('Refusé.'); })).lire('state'), 'error');
});

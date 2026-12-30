// tests/s1-socle-roles.mjs — S1, MANDAT-39 lot 18 : ce que les rôles d'une personne ouvrent (T4-01).
//   Exécution : `node --test tests/s1-socle-roles.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as R from '../src/views/administration/portee.js';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');

test('la portée « sans objet » ne se dit pas « ne voit rien » ; un cumul n’écrit pas « null »', () => {
  assert.equal(R.libellePortee({ kind: 'sans objet', program: null }), 'Sans objet');
  assert.equal(R.libellePortee({ kind: 'nulle' }), 'Portée nulle — ne voit rien');
  assert.doesNotMatch(R.libellePortee({ kind: 'annulee', program: null }), /null/);
  assert.match(R.libellePortee({ kind: 'annulee', program: 'LIS' }), /LIS/);
});

test('la date de dotation se lit, à la minute ; une dotation hors journal reste vide', () => {
  assert.equal(R.momentLu('2026-12-30 21:04:33.037993'), '30 décembre 2026 à 21:04');
  assert.equal(R.momentLu('28 août 2026'), '28 août 2026');
  assert.equal(R.momentLu(null), null);
  assert.doesNotMatch(src('views/RolesView.vue'), /\{\{ (p\.granted_on|j\.at) \}\}/);
});

test('le filtre par type filtre ; un type que l’écran ne connaissait pas se nomme et se compte', () => {
  const gens = [{ person: 'a' }, { person: 'b' }, { person: 'c' }];
  const anomalies = [{ person: 'a', kind: 'portee_nulle' }, { person: 'b', kind: 'profils_multiples' }];
  const qui = (f) => R.filtrer(gens, anomalies, f).map((p) => p.person).join('');
  assert.deepEqual([qui(null), qui('anomalies'), qui('profils_multiples')], ['abc', 'ab', 'b']);
  const types = R.typesPresents({ items: anomalies, types: [{ key: 'portee_nulle', label: 'Portée nulle', count: 1 }] });
  assert.deepEqual(types.map((t) => [t.label, t.count]), [['Portée nulle', 1], ['Plusieurs profils', 1]]);
  assert.deepEqual(R.typesPresents(null), []);
});

test('la portée détaillée nomme les filières qui dorment sous un cumul', () => {
  assert.equal(R.portee({ note: 'Le cumul annule.', programs: null, dormant_links: ['LIS', 'LRC'] }), 'Le cumul annule. Filières en sommeil : LIS, LRC.');
  assert.equal(R.portee({ note: 'Liée.', programs: ['LIS'], dormant_links: [] }), 'Liée. Filières : LIS.');
  assert.equal(R.portee(null), 'inconnue.');
});

test('un cumul déjà dit en anomalie ne se répète pas en avertissement', () => {
  const w = [{ code: 'W-CLOISONNEMENT' }, { code: 'W-XAPP' }];
  assert.deepEqual(R.sansDoublon({ anomalies: [{ type: 'cumul_sans_accuse' }], current_warnings: w }).map((x) => x.code), ['W-XAPP']);
  assert.equal(R.sansDoublon({ anomalies: [], current_warnings: w }).length, 2);
  // Les codes sont ceux du serveur : `role_administration.W_*`.
});

test('le détail se lit pour la personne choisie ; un échec se dit et se reprend', async () => {
  const lus = []; let panne = true;
  const { l, lire } = await jouerEcran('views/administration/DetailRoles.vue', { 'roles.js': { getRoleGrant: async (u) => { lus.push(u); if (panne) throw new Error('Muet.'); return { roles: [], other_roles: [], anomalies: [], current_warnings: [], scope_report: null }; } } }, { personne: { person: 'a@x', name: 'A', email: 'a@x' } });
  assert.equal(lire('state'), 'error');
  panne = false; await l.relire();
  assert.equal(lire('state'), 'ready');
  assert.deepEqual(lus, ['a@x', 'a@x']);
});

test('le bouton est celui du porteur de grant_role', () => {
  assert.match(src('views/RolesView.vue'), /v-if="can\('grant_role'\)"[^>]*class="mt-2/);
});

// tests/s1-socle-codes.mjs — S1, MANDAT-39 lot 19 : les codes des filières comparés à l'admission et au site (T4-58).
//   Exécution : `node --test tests/s1-socle-codes.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as C from '../src/views/administration/codes.js';
import * as M from '../src/api/mock/socle-codes.js';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');

test('la page et le geste sont sous la clé de la garde', () => {
  assert.match(src('nav.js'), /key: 'codes-filieres'.*need: 'run:reconciliation'/);
  assert.match(src('views/administration/CodesFilieresView.vue'), /v-if="can\('run:reconciliation'\)"/);
  assert.match(src('permissions.js'), /'run:reconciliation'/);
});

test('une source non reliée, muette ou jamais comparée ne passe pas pour identique', () => {
  const [admission, site] = C.parSource([{ source: 'admission', status: 'Source injoignable', divergences: [] }]);
  assert.match(C.phrase(admission), /on ne sait pas/);
  assert.equal(C.etat(site.rapport).texte, 'Jamais comparé');
  const rendu = (...st) => C.issue(st.map((status) => ({ status })));
  assert.equal(rendu('Source non configurée', 'Source non configurée').ok, false);
  assert.equal(rendu('OK', 'Source injoignable').ok, false);
  assert.equal(rendu('OK', 'Divergent').ok, false);
  assert.deepEqual([rendu('OK', 'OK').text, rendu('OK', 'Source non configurée').ok], ['Les codes sont les mêmes partout.', true]);
  assert.match(rendu('OK', 'Source non configurée').text, /l’autre n’est pas comparée/);
});

test('le dernier rapport de chaque source, et le sens de chaque écart', () => {
  const [a] = C.parSource([{ source: 'site', name: 'S' }, { source: 'admission', name: 'neuf', status: 'Divergent', divergences: [{}] }, { source: 'admission', name: 'vieux' }]);
  assert.equal(a.rapport.name, 'neuf');
  assert.match(C.phrase(a), /^1 code diffère .*Rien n’a été corrigé/);
  assert.match(C.sens({ divergence_type: 'manquant_distant' }, a), /absent de l’admission/);
  assert.match(C.sens({ divergence_type: 'inconnu_campus' }, a), /inconnu ou fermé au campus/);
});

test('comparer relit les rapports et dit l’issue ; un refus se dit', async () => {
  let lectures = 0; let refuse = false;
  const { l, lire } = await jouerEcran('views/administration/CodesFilieresView.vue', { 'socle.js': {
    getReconciliationReports: async (limit) => { lectures++; return M.getReconciliationReports({ limit }); },
    runReconciliation: async () => { if (refuse) throw new Error('Réservé.'); return M.runReconciliation(); } },
    'useSession.js': { useSession: () => ({ can: () => true }) } });
  const avant = lire('sources')[0].rapport.name;
  await l.comparer();
  assert.notEqual(lire('sources')[0].rapport.name, avant);
  assert.deepEqual([lire('dit').ok, lectures], [false, 2]);
  refuse = true; await l.comparer();
  assert.equal(lire('refus'), 'Réservé.'); assert.equal(lire('dit'), null);
});

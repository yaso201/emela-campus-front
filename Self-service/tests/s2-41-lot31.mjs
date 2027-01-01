// S2 — MANDAT-41, lot 31 : « Ma diplomation » dit le motif du jury, quand le serveur le rend.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireDiplomation } from '../src/components/dossier/diplomation.js';

test('ajourné : le motif avec le délai ; diplômé : aucun motif', () => {
  const a = lireDiplomation({ name: 'G', status: 'Ajourné', adjournment_deadline: '2027-09-30', decision_reason: 'Rapport à compléter' });
  assert.deepEqual([a.motif, a.delai], ['Rapport à compléter', '2027-09-30']);
  assert.equal(lireDiplomation({ name: 'G', status: 'Diplômé', decision_reason: null }).motif, '');
  assert.match(readFileSync(new URL('../src/components/dossier/MaDiplomation.vue', import.meta.url), 'utf8'), /v-if="d\.motif"/);
});

// S1 — MANDAT-40, lot 28 (T4-09) : révoquer une pièce émise par erreur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran } from './s1-structure-ecran.mjs';
import { lirePiece } from '../src/views/documents/revocation.js';

const emise = { name: 'DRQ-1', student_name: 'Awa', issued_document: 'AID-1', document_uuid: 'u-1', issued_status: 'Active' };

test('la pièce : valable, révoquée avec sa date et son motif, ou rien quand le serveur n’en dit rien', () => {
  assert.deepEqual(lirePiece(emise), { revoquee: false });
  assert.deepEqual(lirePiece({ ...emise, issued_status: 'Révoqué', revoked_on: '2026-10-01', revocation_reason: 'Note corrigée' }),
    { revoquee: true, le: '1er octobre 2026', motif: 'Note corrigée' });
  assert.equal(lirePiece({ name: 'DRQ-2', status: 'Demandée' }), null);
  // S2 — MANDAT-41, lot 4 (DEC-395) : une pièce remplacée le dit, avec sa date et sa raison.
  assert.deepEqual(lirePiece({ ...emise, issued_status: 'Remplacé', revoked_on: '2027-07-28', revocation_reason: 'Relevé définitif' }),
    { revoquee: false, remplacee: true, le: '28 juillet 2027', motif: 'Relevé définitif' });
});

async function ecran(refus) {
  const partis = [], relues = [];
  const e = await jouerEcran('views/documents/RevocationPiece.vue', {
    'documents.js': { revokeDocument: async (p) => { if (refus) throw refus; partis.push(p); } },
  }, { request: emise, relire: async () => { relues.push(1); } });
  return { ...e, partis, relues, poser: (k, v) => { e.l[k].value = v; } };
}

test('sans motif rien ne part ; avec un motif, l’acte part une fois et la file se relit', async () => {
  const { l, poser, partis, relues, lire } = await ecran();
  await l.revoquer(); poser('motif', '   '); await l.revoquer();
  assert.equal(partis.length, 0);
  poser('motif', '  Note corrigée ');
  await Promise.all([l.revoquer(), l.revoquer()]);
  assert.deepEqual([partis, relues.length, lire('motif')], [[{ document_uuid: 'u-1', reason: 'Note corrigée' }], 1, '']);
});

test('un refus du serveur se dit et garde le motif', async () => {
  const { l, poser, lire, relues } = await ecran(new Error('Art. 47'));
  poser('motif', 'Erreur'); await l.revoquer();
  assert.deepEqual([lire('refus'), lire('motif'), relues.length], ['Art. 47', 'Erreur', 0]);
});

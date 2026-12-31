// S2 — MANDAT-41, lot 11 : l'étudiant ouvre son attestation de réussite et son diplôme.
//   Exécution : `node --test tests/s2-41-lot11.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireDiplomation } from '../src/components/dossier/diplomation.js';

const pieces = (plus) => lireDiplomation({ name: 'G', status: 'Émis', attestation_document: 'ADOC-1', attestation_number: 'AR-2627-S00033', attestation_code: 'K1', attestation_specimen: true,
  attestation_document_uuid: 'u 1', diploma_document: 'ADOC-2', diploma_code: 'K2', ...plus }).documents;

test('la pièce donne son numéro et son PDF ; une pièce d’avant, son seul numéro au registre', () => {
  const [a, d] = pieces();
  assert.deepEqual([a.numero, a.specimen, a.pdf], ['AR-2627-S00033', true, '/api/method/portal_app.api.academic.academic_documents.get_document_pdf?document_uuid=u%201']);
  assert.deepEqual([d.numero, d.specimen, d.pdf], ['ADOC-2', false, null]);
});

test('une pièce révoquée ne se propose plus à l’impression', () => {
  const [a] = pieces({ attestation_revoked_on: '2027-08-01', attestation_revocation_reason: 'Nom mal écrit.' });
  assert.deepEqual([a.pdf, a.revoqueeLe, a.numero], [null, '2027-08-01', 'AR-2627-S00033']);
});

test('la page nomme la pièce dans le lien, dit le spécimen, et ne promet pas de PDF absent', () => {
  const vue = readFileSync(new URL('../src/components/dossier/MaDiplomation.vue', import.meta.url), 'utf8');
  assert.match(vue, /<a v-if="doc\.pdf"[^>]*rel="noopener"[^>]*>Ouvrir le PDF<span class="sr-only"> : \{\{ doc\.nom \}\}/);
  assert.match(vue, /v-if="doc\.specimen"/);
});

// tests/s2-41-lot6.mjs — S2, MANDAT-41, lot 6 (DEC-394) : le tuteur à l'étranger (Q-40-19), le diplôme révoqué (Q-40-22).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { A_L_ETRANGER, numeroAdmis, numeroAttendu } from '../src/components/stage/stage.js';
import { lireDiplomation } from '../src/components/dossier/diplomation.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('stage à l’étranger : un numéro international passe ; au Bénin, la règle ne change pas', () => {
  for (const n of ['+33612345678', '+22890123456', '+2290197000066', '+22997000066']) assert.ok(numeroAdmis(n, A_L_ETRANGER), n);
  for (const n of ['+2290297000066', '0612345678', '+33 612345678', '+0612345678', '+331234', '']) assert.ok(!numeroAdmis(n, A_L_ETRANGER), n);
  assert.ok(!numeroAdmis('+33612345678', 'Cotonou'));
  assert.match(numeroAttendu(A_L_ETRANGER), /indicatif du pays/);
  assert.match(numeroAttendu('Cotonou'), /choisissez le lieu « Étranger »/);
});

test('le lieu « Étranger » est bien l’un des choix de la fiche', () => {
  assert.match(src('pages/InternshipPage.vue') + src('composables/useInternship.js'), new RegExp("'" + A_L_ETRANGER + "'"));
  assert.match(src('pages/InternshipPage.vue'), /numeroAdmis\(form\.company_supervisor_phone, form\.mission_location\)/);
});

test('diplôme révoqué : la pièce dit quand et pourquoi, et son code ne se montre plus', () => {
  const [a, d] = lireDiplomation({ name: 'G', status: 'Émis', attestation_document: 'A1', attestation_code: 'K1', diploma_document: 'D1', diploma_code: 'K2', diploma_revoked_on: '2027-08-01', diploma_revocation_reason: 'Nom mal écrit.' }).documents;
  assert.deepEqual([a.revoqueeLe, d.revoqueeLe, d.motif], [undefined, '2027-08-01', 'Nom mal écrit.']);
  assert.match(src('components/dossier/MaDiplomation.vue'), /v-if="doc\.revoqueeLe"[\s\S]*v-else-if="doc\.code"/);
});

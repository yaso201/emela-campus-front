// S1 — MANDAT-40, lot 19 (T4-30) : l'étudiant lit la décision du jury et les numéros de ses documents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireDiplomation } from '../src/components/dossier/diplomation.js';

const ligne = (x) => ({ name: 'GRAD-1', program: 'LIC', program_label: 'Licence', decided_on: '2027-07-28', ...x });

test('diplômé : la mention, et chaque document, émis ou à venir', () => {
  const d = lireDiplomation(ligne({ status: 'Diplômé', mention: 'Bien', felicitations: 1, attestation_document: 'ADOC-1', attestation_code: 'K7', attestation_issued_on: '2027-07-30' }));
  assert.equal(d.decision, 'Diplôme attribué');
  assert.equal(d.mention, 'Mention Bien · Félicitations du jury');
  assert.deepEqual(d.documents.map((x) => [x.nom, x.numero || null]), [['Attestation de réussite', 'ADOC-1'], ['Diplôme', null]]);
  assert.equal(lireDiplomation(ligne({ status: 'Émis' })).decision, 'Diplôme attribué');
});

test('ajourné : le délai ; non attribué : le recours ; aucun document promis', () => {
  const a = lireDiplomation(ligne({ status: 'Ajourné', adjournment_deadline: '2027-09-30' }));
  assert.deepEqual([a.delai, a.recours, a.documents.length, a.mention], ['2027-09-30', false, 0, '']);
  assert.equal(lireDiplomation(ligne({ status: 'Non-attribué' })).recours, true);
});

// S2 — MANDAT-41, lot 29 : la demande de congé porte ce que l'article 37 exige, et le justificatif est un fichier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aujourdhui, complements } from '../src/components/demarches/conge.js';

const page = readFileSync(new URL('../src/pages/AcademicLeaveRequestsPage.vue', import.meta.url), 'utf8');

test('un congé déjà commencé demande la date de l’événement ; un second, la force majeure', () => {
  const jour = '2027-02-08';
  assert.deepEqual(complements({ from_date: '' }, null, jour), { evenement: false, forceMajeure: false });
  assert.equal(complements({ from_date: '2027-02-08' }, {}, jour).evenement, false, 'le jour même, la demande précède encore le congé');
  assert.equal(complements({ from_date: '2027-02-07' }, {}, jour).evenement, true);
  assert.equal(complements({ from_date: '2027-03-01' }, { second_leave: true }, jour).forceMajeure, true);
  assert.equal(aujourdhui(new Date(2027, 1, 8, 0, 30)), '2027-02-08', 'le jour de l’étudiant, pas celui de Greenwich');
});

test('un fichier se choisit, aucune adresse ne se tape, et la demande part d’un seul geste', () => {
  assert.match(page, /<input type="file"/);
  assert.doesNotMatch(page, /Lien vers votre justificatif/);
  assert.match(page, /attachment: form\.attachment\?\.file_url,\s+submit: 1/);
  assert.doesNotMatch(page, /submit_coa_request'/);
});

test('la réorientation : la date n’est demandée qu’aux cas qui l’exigent, et la demande part d’un seul geste', () => {
  const reo = readFileSync(new URL('../src/pages/ReorientationPage.vue', import.meta.url), 'utf8');
  assert.match(reo, /open\.value\?\.event_cases\?\.includes\(form\.case\)/);
  assert.match(reo, /<label v-if="evenement"/);
  assert.match(reo, /submit: 1 \}\)/);
  assert.doesNotMatch(reo, /brouillon\)/);
  assert.match(reo, /Décision du \{\{ formatDate\(row\.decided_on\) \}\} : \{\{ row\.status\.toLowerCase\(\) \}\}\./);
});

test('le retour de congé part aussi d’un seul geste', () => {
  const retour = readFileSync(new URL('../src/pages/RetourCongePage.vue', import.meta.url), 'utf8');
  assert.match(retour, /submit: 1 \}\)/);
  assert.match(retour, /Art\. 37\.4\)/);
  assert.doesNotMatch(retour, /brouillon\)|37\.6/);
});

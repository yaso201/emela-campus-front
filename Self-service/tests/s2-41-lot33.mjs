// S2 — MANDAT-41, lot 33 (E-41-22) : la demande de modification de note part, avec un cas que le serveur connaît, et se relit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAS_DE_DEMANDE, manqueALaDemande } from '../src/components/results/suiviNotes.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const formulaire = lire('components/ui/GradeModificationModal.vue');
const complete = { etudiant: 'E1', actuelle: 10, cas: 'Erreur de saisie', demandee: '15', motif: 'Le total de la copie a été mal reporté.' };

test('les cas proposés sont ceux du serveur, et c’est le cas choisi qui part', () => {
  assert.deepEqual(CAS_DE_DEMANDE.map((c) => c.valeur), ['Erreur de saisie', 'Réclamation étudiant']);
  assert.match(formulaire, /append\('case_type', cas\.value\)/);
  assert.doesNotMatch(formulaire, /'Correction'/);
});

test('une demande complète part ; sinon le formulaire dit ce qui manque', () => {
  assert.equal(manqueALaDemande(complete), '');
  assert.equal(manqueALaDemande({ ...complete, demandee: '12,5' }), '', 'la virgule se lit');
  assert.equal(manqueALaDemande({ ...complete, actuelle: 0 }), '', 'un zéro est une note');
  for (const [champ, valeur, dit] of [['etudiant', '', /étudiant/], ['cas', '', /quel cas/], ['cas', 'Correction', /quel cas/], ['demandee', '', /0 à 20/], ['demandee', '21', /0 à 20/],
    ['demandee', '10', /déjà envoyée/], ['motif', 'Trop court', /20 caractères/], ['actuelle', null, /Aucune note n’a été envoyée/], ['actuelle', '', /Aucune note n’a été envoyée/]]) {
    assert.match(manqueALaDemande({ ...complete, [champ]: valeur }), dit, champ + ' ' + valeur);
  }
  assert.match(formulaire, /if \(!canSubmit\.value\) return;/);
  assert.match(formulaire, /\{\{ manque \|\| 'La scolarité décide, et vous prévient\.' \}\}/);
});

test('chaque champ a son étiquette, et la composante se lit en clair', () => {
  for (const id of ['demande-etudiant', 'demande-note', 'demande-motif']) assert.match(formulaire, new RegExp('for="' + id + '"[\\s\\S]*id="' + id + '"'));
  assert.match(formulaire, /composante\(submission\.evaluation_component\)/);
});

test('les demandes envoyées se relisent à la saisie, avec la réponse de la scolarité', () => {
  const page = lire('pages/GradeSubmissionPage.vue');
  assert.match(page, /json\.message\?\.requests \|\| \[\]/, 'le serveur rend { requests }');
  assert.match(page, /v-if="req\.decision_reason"/);
  assert.match(page, /onModSubmitted\(\) \{\s+await loadModRequests\(\);\s+fait\.value = /);
});

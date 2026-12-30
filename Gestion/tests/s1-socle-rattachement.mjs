// tests/s1-socle-rattachement.mjs — S1, MANDAT-39 lot 5 : rattacher une personne existante comme enseignant.
//   Exécution : `node --test tests/s1-socle-rattachement.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { champsRattachement, phraseEnseignant, phraseFermeture, phraseRecherche, precisions, texteFermeture } from '../src/views/administration/enseignant.js';
import * as M from '../src/api/mock/socle.js';

const src = (rel) => readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', rel), 'utf8');
const cles = (champs) => champs.map((c) => c.key);

test('ne se demande que ce qui manque ; la personne se montre sans s’éditer', () => {
  const l = M.listTeachers({});
  const [p] = M.searchAttachablePeople({ query: 'kodjo' }).items;
  const champs = champsRattachement(l, p);
  assert.deepEqual(cles(champs), ['qui', 'date_of_joining', 'instructor_type', 'department']);
  assert.ok(champs[0].fixed && champs[0].initial.includes(p.email));
  const [r] = M.searchAttachablePeople({ query: 'afi' }).items;
  assert.deepEqual(cles(champsRattachement(l, r)), ['qui', 'gender', 'date_of_birth', 'date_of_joining', 'instructor_type', 'department']);
});

test('la recherche dit la raison d’un refus, et l’écriture l’oppose', () => {
  const [p] = M.searchAttachablePeople({ query: 'ama.' }).items;
  assert.match(p.refusal, /en cours de scolarité/);
  assert.throws(() => M.attachTeacher({ person: p.person, instructor_type: 'Vacataire' }), /en cours de scolarité/);
  assert.throws(() => M.searchAttachablePeople({ query: 'ab' }), /Trois caractères/);
});

test('un rattaché se relit dans la liste et ne se rattache pas deux fois', () => {
  const acte = { user: 'afi.responsable@example.com', instructor_type: 'Vacataire', gender: 'Féminin', date_of_birth: '1980-01-01', date_of_joining: '2026-09-01' };
  const lu = M.attachTeacher(acte);
  assert.equal(lu.invited, undefined);               // son compte existait : aucune invitation, aucune phrase d'invitation
  assert.doesNotMatch(phraseEnseignant(lu), /invitation/);
  assert.ok(M.listTeachers({}).items.some((e) => e.name === lu.name));
  assert.throws(() => M.attachTeacher(acte), /Déjà enseignant/);
});

test('mettre fin à la fonction d’un rattaché ne ferme pas son compte, et l’écran le dit', () => {
  const e = M.listTeachers({}).items.find((x) => x.user === 'afi.responsable@example.com');
  assert.match(texteFermeture(e), /restent ouverts/);
  const fin = M.setTeacherActive({ name: e.name, active: 0 });
  assert.equal(fin.account_enabled, 1);
  assert.match(phraseFermeture(fin), /n’enseigne plus\. Son compte et son emploi restent ouverts/);
  assert.match(texteFermeture({ account_kept: false }), /son compte est fermé/);
});

test('l’état de la recherche se dit', () => {
  assert.match(phraseRecherche(' a ', false, null), /Trois caractères/);
  assert.match(phraseRecherche('abc', true, null), /Recherche…/);
  assert.match(phraseRecherche('abc', false, { items: [] }), /créez un enseignant/);
  assert.match(phraseRecherche('abc', false, { items: Array(20).fill({}), truncated: true }), /20 premières/);
  assert.equal(precisions({ situation: 'Sans compte', email: null, date_of_birth: '1998-04-12' }), 'Sans compte · né(e) le 12/04/1998');
});

test('une personne refusée n’a pas de bouton ; une réponse tardive est ignorée', () => {
  const vue = src('views/administration/RattacherEnseignant.vue');
  assert.match(vue, /<button v-if="!p\.refusal"/);
  assert.match(vue, /if \(mien === tour\) rendu\.value = lu/);
});

// tests/s1-evaluations-notes.mjs — S1, MANDAT-39 lot 8 : décider une demande de modification de note, fixer une échéance.
//   Exécution : `node --test tests/s1-evaluations-notes.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as D from '../src/views/notes/demande.js';
import * as M from '../src/api/mock/grades.js';

const src = (rel) => readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', rel), 'utf8');

test('la file dit l’étudiant, la composante, les deux notes, et l’urgence', () => {
  const [a, b] = D.enFile(M.listModificationRequests({ decided: 0 }).items);
  assert.equal(a.title, 'Fabrice Ahodékon · CC');
  assert.match(a.subtitle, /9 → 12,5/);
  assert.equal(a.due, 'déposée le 04/02/2027');
  assert.deepEqual([b.due, b.overdue], ['Urgente', true]);
});

test('seuls les actes de la machine du serveur s’offrent ; une décision est définitive', () => {
  assert.deepEqual(D.actesDe('Soumise'), ['En traitement', 'Acceptée', 'Rejetée']);
  assert.deepEqual(D.actesDe('En traitement'), ['Acceptée', 'Rejetée']);
  for (const s of ['Acceptée', 'Rejetée', undefined]) assert.deepEqual(D.actesDe(s), []);
});

test('l’écran dit qu’accepter ne change pas la note, et le gel après le jury', () => {
  assert.match(D.effetAcceptation({ locked_reason: null }), /ne change pas la note.*Moyennes de module/);
  assert.match(D.effetAcceptation({ locked_reason: 'Le rattrapage est saisi.' }), /ne se corrige plus ici\. L’accord reste écrit/);   // S2, lot 6 : le bandeau dit la raison, l'effet ne la répète plus
  assert.match(src('views/notes/DemandesPanel.vue'), /:text="r\.locked_reason/);
  assert.match(src('views/notes/DemandesPanel.vue'), /effetAcceptation\(r, can\('control:grades'\)\)/);
});

test('un motif abandonné ne part pas avec un autre acte', () => {
  const vue = src('views/notes/DemandesPanel.vue');
  assert.match(vue, /decision = ''; motif = ''">Revenir/);
  assert.match(vue, /d !== 'En traitement' && motif\.value\.trim\(\)/);
});

test('décider se relit : la demande change de liste, un refus sans motif est rejeté, une seconde décision aussi', () => {
  const [r] = M.listModificationRequests({ decided: 0 }).items;
  assert.throws(() => M.decideModification({ name: r.name, decision: 'Rejetée' }), /motif/);
  assert.match(D.phraseDecision(M.decideModification({ name: r.name, decision: 'En traitement' }), r), /^Vous traitez la demande de K\. Adjovi/);
  const out = M.decideModification({ name: r.name, decision: 'Rejetée', reason: 'La copie confirme 9.' });
  assert.match(D.phraseDecision(out, r), /refusé .* L’enseignant est prévenu\.$/);
  assert.ok(!M.listModificationRequests({ decided: 0 }).items.some((x) => x.name === r.name));
  assert.equal(M.listModificationRequests({ decided: 1 }).items.find((x) => x.name === r.name).decision_reason, 'La copie confirme 9.');
  assert.throws(() => M.decideModification({ name: r.name, decision: 'Acceptée' }), /non autorisée/);
});

test('une échéance se fixe, se relit et se retire ; sans date, la règle se dit', () => {
  const lire = () => M.listModuleDeadlines({ query: 'proba' }).items[0].components.find((c) => c.component === 'DE').deadline;
  assert.equal(lire(), null);
  M.setModuleDeadline({ course: 'MAT-118', evaluation_component: 'DE', deadline_date: '2027-03-01' });
  assert.equal(lire(), '2027-03-01');
  M.setModuleDeadline({ course: 'MAT-118', evaluation_component: 'DE', deadline_date: null });
  assert.equal(lire(), null);
  assert.match(D.regle(17), /17 jours après la dernière séance que l’enseignant a réalisée.*annuel/);
  assert.match(D.regle(1), /1 jour après/);
});

test('une date passée se dit sans s’interdire', () => {
  assert.match(D.alerteDate('2027-01-01', '2027-01-02'), /passée/);
  assert.equal(D.alerteDate('2027-01-02', '2027-01-02'), '');     // le dernier jour est encore ouvert
  assert.equal(D.alerteDate('', '2027-01-02'), '');
  assert.doesNotMatch(src('views/notes/EcheancesPanel.vue'), /brouillon/);   // Q-39-15 : la date vaut aussi pour un brouillon commencé
  assert.equal(D.aujourdhui(new Date(2027, 0, 5)), '2027-01-05');
});

test('les cinq onglets des notes s’ouvrent par l’adresse', () => {
  const vue = src('views/GradeControlView.vue');
  for (const k of ['controle', 'moyennes', 'demandes', 'rattrapage', 'echeances']) assert.match(vue, new RegExp("k: '" + k + "'"));
  assert.match(vue, /onglets\.value\.find\(\(o\) => o\.k === demande\)/);
});

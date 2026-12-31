// tests/s2-42-comptes-etudiants.mjs — S2, MANDAT-42 lot 2 (DEC-391, I3 et I5) : les fiches sans compte, et l'invitation.
//   Exécution : `node --test tests/s2-42-comptes-etudiants.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as C from '../src/views/comptes/comptes.js';
import * as M from '../src/api/mock/accounts.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/comptes/ComptesEtudiantsView.vue';
const faux = Object.fromEntries(Object.entries(M).map(([n, f]) => [n, async (p) => f(p)]));
const jouer = (api = {}) => jouerEcran(VUE, { 'comptes.js': C, 'accounts.js': { ...faux, ...api } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/comptes-etudiants'.*view: 'ComptesEtudiantsView', need: 'write:charpente'/);
  assert.match(src('router.js'), /ComptesEtudiantsView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  for (const [nom, params] of [['list_student_accounts', []], ['open_student_account', ['student']], ['invite_student', ['student']], ['invite_waiting_students', []],
    ['link_existing_student_accounts', []]]) {
    assert.deepEqual(signatures['portal_app.api.academic.student_accounts.' + nom], params);
    assert.match(src('api/accounts.js'), new RegExp(`'${nom}'`));
    assert.match(src('api/mock/index.js'), new RegExp(`student_accounts\\.${nom}'`));
  }
});

test('chaque fiche dit ce qu’elle attend ; une correction n’a pas de bouton', () => {
  const f = (attente, motif = null) => ({ attente, motif });
  assert.deepEqual(['relier', 'creer', 'sans_adresse', 'adresse_prise'].map((a) => C.geste(f(a))), ['Relier et inviter', 'Créer et inviter', '', '']);
  assert.equal(C.attend(f('adresse_prise', 'Prise.')), 'Prise.');
  assert.match(C.attend(f('relier')), /existe déjà/);
});

test('le filtre ignore les accents et l’ordre des mots', () => {
  const l = [{ student_name: 'Sènan Essai', student: 'E1', email: null }, { student_name: 'Afi Essai', student: 'E2', email: 'afi@x' }];
  assert.deepEqual(C.filtrer(l, 'essai senan').map((x) => x.student), ['E1']);
  assert.deepEqual(C.filtrer(l, 'AFI@').map((x) => x.student), ['E2']);
  assert.equal(C.filtrer(l, '  ').length, 2);
});

test('les issues se disent, l’invitation non partie aussi', () => {
  assert.match(C.ditOuvert({ email: 'a@x', invited: true }, 'Afi', 72).text, /partie à a@x\. Elle vaut 72 heures/);
  assert.equal(C.ditOuvert({ email: 'a@x', invited: false }, 'Afi', 72).variant, 'warning');
  assert.match(C.ditOuvert({ email: 'a@x', invited: null }, 'Afi', 72).text, /se connecte avec a@x/);
  assert.equal(C.ditInvites({ invites: 200, restent: 40 }).variant, 'warning');
  assert.equal(C.ditInvites({ invites: 1, restent: 0 }).lead, '1 invitation envoyée.');
  assert.match(C.ditReprise({ relies: 2, restent: 1, echecs: [{ student: 'E1', motif: 'fiche abîmée' }] }).text, /1 sans compte\. En échec : E1 \(fiche abîmée\)\./);
  assert.equal(C.bilan({ sans_compte: [] }).variant, 'success');
});

test('ouvrir un compte relit les deux listes ; un refus se dit', async () => {
  const e = await jouer();
  assert.equal(e.lire('state'), 'ready');
  const listes = () => Object.fromEntries(e.lire('listes').map((l) => [l.cle, l]));
  assert.match(await texteRendu(VUE, e.l), /Codjo Essai/);
  const codjo = listes().sans.lignes.find((f) => f.student_name.startsWith('Codjo'));
  await listes().sans.agir(codjo); await calme();
  assert.equal(e.lire('message').lead, 'Compte relié.');
  assert.ok(!listes().sans.lignes.some((f) => f.student === codjo.student));
  assert.ok(listes().jamais.lignes.some((f) => f.student === codjo.student));
  await listes().sans.agir({ student: 'inconnu', student_name: 'X' }); await calme();
  assert.match(e.lire('refus'), /introuvable/);
  assert.equal(e.lire('message'), null);
  assert.equal(e.lire('busy'), false);
});

test('le geste sur toute la liste n’apparaît qu’à partir de deux', async () => {
  const donnees = (n) => ({ sans_compte: Array.from({ length: n }, (_, i) => ({ student: 'E' + i, student_name: 'N' + i, email: 'x', attente: 'relier', motif: null })), jamais_ouverts: [], validite_heures: 72 });
  const tous = async (n) => (await jouer({ listStudentAccounts: async () => donnees(n) })).lire('listes')[0].tous;
  assert.equal(await tous(1), '');
  assert.equal(await tous(3), 'Relier les 3 comptes qui existent');
  const vide = await jouer({ listStudentAccounts: async () => donnees(0) });
  assert.match(await texteRendu(VUE, vide.l), /Sans compte · 0 Aucune fiche\./);
  assert.equal((await jouer({ listStudentAccounts: async () => { throw new Error('Refusé.'); } })).lire('state'), 'error');
});

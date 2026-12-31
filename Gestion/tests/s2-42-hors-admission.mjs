// tests/s2-42-hors-admission.mjs — S2, MANDAT-42 lot 7 (DEC-394, C-10) : créer un étudiant qui n'a pas de candidature.
//   Exécution : `node --test tests/s2-42-hors-admission.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as H from '../src/views/etudiants/horsAdmission.js';
import * as M from '../src/api/mock/students.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/etudiants/HorsAdmissionView.vue';
const SC = 'portal_app.api.academic.student_creation.';
const faux = Object.fromEntries(Object.entries(M).map(([n, f]) => [n, async (p) => f(p)]));
const lectures = {
  'charpente.js': {
    getAcademicCalendar: async () => ({ years: [{ name: '2025-2026', closed: true }, { name: '2026-2027', is_current: true, terms: [{ name: 'S1-26', term_name: 'Semestre 1' }] }] }),
    getProgramDetail: async ({ program }) => ({ levels: [{ name: program + '-L1', level_name: 'Licence 1' }] }),
  },
  'structure.js': { listPrograms: async () => [{ name: 'LIS', program_name: 'Licence Informatique' }, { name: 'CAT', program_name: 'Catalogue', custom_catalogue_only: 1 }] },
};
const jouer = (api = {}, autres = {}) => jouerEcran(VUE, { 'horsAdmission.js': H, 'students.js': { ...faux, ...api }, ...lectures, ...autres });
const saisie = (plus) => ({ first_name: 'Nadia', last_name: 'Essai', gender: 'Féminin', date_of_birth: '2004-05-06', email: 'nadia@exemple.invalid', program: 'LIS',
  academic_level: 'LIS-L1', academic_year: '2026-2027', reason: 'Transfert en cours d’année.', ...plus });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/etudiants-hors-admission'.*view: 'HorsAdmissionView', need: 'write:charpente'/);
  assert.match(src('router.js'), /HorsAdmissionView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  const envoyes = ['first_name', 'last_name', 'gender', 'date_of_birth', 'email', 'phone', 'program', 'academic_level', 'academic_year', 'academic_term', 'reason', 'person', 'distinct'];
  assert.deepEqual([...signatures[SC + 'create_student_outside_admission']].sort(), [...envoyes].sort());
  for (const cle of envoyes) assert.match(src('api/students.js'), new RegExp(`\\b${cle}: p\\.${cle}`));
  assert.deepEqual(signatures[SC + 'list_students_outside_admission'], []);
  for (const nom of ['create_student_outside_admission', 'list_students_outside_admission']) assert.match(src('api/mock/index.js'), new RegExp(`student_creation\\.${nom}'`));
});

test('le formulaire ne propose que ce qui reçoit une inscription, et garde la saisie', async () => {
  const e = await jouer();
  assert.equal(e.lire('state'), 'ready');
  await e.lire('ouvrir')(); await calme();
  const champ = (cle) => e.lire('fields').find((f) => f.key === cle);
  assert.deepEqual(champ('program').options.map((o) => o.value), ['LIS']);                 // le catalogue seul n'en reçoit pas
  assert.deepEqual([champ('academic_year').options, champ('academic_year').initial], [['2026-2027'], '2026-2027']);   // l'année close n'est pas là
  assert.deepEqual(champ('academic_level').options({ program: 'LIS' }), []);
  await e.lire('suivre')({ program: 'LIS' }); await calme();
  assert.deepEqual(champ('academic_level').options({ program: 'LIS' }), [{ value: 'LIS-L1', label: 'Licence 1' }]);
  assert.deepEqual(champ('academic_term').options({ academic_year: '2026-2027' }), [{ value: 'S1-26', label: 'Semestre 1' }]);
  assert.equal(H.champs({ genres: [], filieres: [], annees: [], niveaux: {} }, { reason: 'gardé' }).find((f) => f.key === 'reason').initial, 'gardé');
});

test('sans année ouverte, ou illisible : rien ne s’ouvre, et l’écran le dit', async () => {
  const e = await jouer({}, { 'charpente.js': { ...lectures['charpente.js'], getAcademicCalendar: async () => ({ years: [] }) } });
  await e.lire('ouvrir')(); await calme();
  assert.match(e.lire('refus'), /Aucune année académique/);
  assert.equal(e.lire('choix'), null);
  const p = await jouer({}, { 'structure.js': { listPrograms: async () => { throw new Error('Panne.'); } } });
  await p.lire('ouvrir')(); await calme();
  assert.equal(p.lire('refus'), 'Panne.');
});

test('créer : le matricule se dit, et la liste se relit au serveur', async () => {
  const e = await jouer();
  await e.lire('ouvrir')(); await calme();
  const avant = e.lire('data').items.length;
  await e.lire('creer')(saisie()); await calme();
  assert.equal(e.lire('message').variant, 'success');
  assert.match(e.lire('message').text, /Matricule E2611\d+\. Inscription en LIS, LIS-L1, 2026-2027 : 6 modules\. L’invitation est partie/);
  assert.equal(e.lire('data').items.length, avant + 1);
  assert.equal(e.lire('choix'), null);
  assert.match(await texteRendu(VUE, e.l), /Nadia Essai/);
});

test('qui ressemble est montré d’abord ; la scolarité tranche', async () => {
  const appels = [];
  const e = await jouer({ createStudentOutsideAdmission: async (p) => { appels.push(p); return M.createStudentOutsideAdmission(p); } });
  await e.lire('ouvrir')(); await calme();
  await e.lire('creer')(saisie({ first_name: 'Koffi' })); await calme();
  assert.deepEqual(e.lire('proches').map((p) => p.person), ['PERS-00031']);
  assert.equal(e.lire('message'), null);
  e.lire('revenir')();
  assert.equal(e.lire('proches'), null);
  assert.equal(e.lire('fields').find((f) => f.key === 'first_name').initial, 'Koffi');      // rien n'est à retaper
  await e.lire('creer')({ ...e.lire('saisie'), person: 'PERS-00031' }); await calme();
  assert.equal(appels.at(-1).person, 'PERS-00031');
  assert.match(e.lire('message').lead, /Koffi Essai est créé/);
});

test('un refus du serveur reste dans le formulaire, avec la saisie', async () => {
  const e = await jouer();
  await e.lire('ouvrir')(); await calme();
  await e.lire('creer')(saisie({ reason: 'court' })); await calme();
  assert.match(e.lire('erreur'), /Motif/);
  assert.ok(e.lire('choix'));
  assert.equal(e.lire('busy'), false);
  assert.equal(e.lire('message'), null);
});

test('un étudiant ne se choisit pas ; une adresse partagée ferme « quelqu’un d’autre »', () => {
  const p = { name: 'Afi', date_of_birth: '2004-03-02', roles: ['Étudiant E1'], student: 'E1', same_email: true };
  assert.equal(H.connue(p), 'naissance le 02/03/2004 · Étudiant E1 · même adresse');
  assert.equal(H.choisissable(p), false);
  assert.equal(H.autrePossible([p]), false);
  assert.equal(H.autrePossible([{ ...p, same_email: false }]), true);
  assert.match(H.connue({ roles: [] }), /inconnue/);
});

test('ce qui reste à faire après la création se dit', () => {
  const r = { student: 'E1', student_name: 'Nadia', email: 'n@x', courses: 1, program_name: 'LIS', has_account: true, invited: true, incomplet: [] };
  assert.match(H.ditCree(r).text, /: 1 module\./);
  assert.match(H.ditCree({ ...r, invited: false }).text, /n’est pas partie/);
  assert.match(H.ditCree({ ...r, has_account: false, invited: null }).text, /« Comptes étudiants »/);
  const partiel = H.ditCree({ ...r, incomplet: ['Inscription pédagogique : essai'] });
  assert.deepEqual([partiel.variant, /onglet « À reprendre »/.test(partiel.text)], ['warning', true]);
});

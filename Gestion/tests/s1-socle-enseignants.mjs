// tests/s1-socle-enseignants.mjs — S1, MANDAT-39 lot 3 : l'écran « Enseignants ».
//   Exécution : `node --test tests/s1-socle-enseignants.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { champsEnseignant, etatDuCompte, phraseEnseignant, phraseFermeture } from '../src/views/administration/enseignant.js';
import { modifications } from '../src/views/administration/modifications.js';
import * as M from '../src/api/mock/socle.js';

const ici = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(ici, '..', 'src', rel), 'utf8');
const cles = (champs) => champs.map((c) => c.key);

test('créer demande l’adresse, modifier non ; sans fiche d’employé, pas de date d’entrée', () => {
  const l = M.listTeachers({});
  assert.ok(cles(champsEnseignant(l)).includes('email'));
  const [e] = l.items;
  assert.ok(!cles(champsEnseignant(l, e)).includes('email'));
  assert.ok(!cles(champsEnseignant(l, { ...e, employee: null })).includes('date_of_joining'));
});

test('quitter son département part à null', () => {
  const l = M.listTeachers({});
  const [e] = l.items;
  const { department, ...reste } = e;
  assert.ok(department);
  assert.deepEqual(modifications(champsEnseignant(l, e), e, reste), { department: null });
});

test('une saisie crée les fiches liées, et la liste les relit', () => {
  const lu = M.createTeacher({ email: 'Essai.Trois@example.com', first_name: 'Essai', last_name: 'Trois', gender: 'Autre',
    date_of_birth: '1990-01-01', date_of_joining: '2026-09-01', instructor_type: 'Vacataire', department: null });
  assert.ok(lu.person && lu.employee && lu.user && lu.complete && lu.invited);
  assert.ok(M.listTeachers({}).items.some((x) => x.name === lu.name));
  assert.throws(() => M.createTeacher({ email: 'essai.trois@example.com' }), /déjà/);
});

test('les phrases disent ce que le serveur a rendu', () => {
  assert.match(phraseEnseignant({ instructor_name: 'A B', email: 'a@example.com', instructor_type: 'Permanent', invited: false }), /n’est pas partie/);
  assert.match(phraseFermeture({ instructor_name: 'A B', is_active: 0, upcoming_sessions: 2 }), /2 séances à venir/);
  assert.doesNotMatch(phraseFermeture({ instructor_name: 'A B', is_active: 0, upcoming_sessions: 0 }), /séance/);
  assert.equal(etatDuCompte({ user: null }), 'sans compte');
  assert.equal(etatDuCompte({ user: 'x', is_active: 1, account_enabled: 1, ever_connected: true }), '');
});

test('l’écran est ouvert au porteur de write:charpente', () => {
  assert.match(src('nav.js'), /view: 'EnseignantsView', need: 'write:charpente'/);
});

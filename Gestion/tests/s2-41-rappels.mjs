// tests/s2-41-rappels.mjs — S2, MANDAT-41, lot 9 (Q-41-14, R-C3) : ce que le serveur écrit seul se lit : les rappels des tâches de nuit, et les
// présences du mois que l'entreprise confirme.   Exécution : `node --test tests/s2-41-rappels.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import * as M from '../src/api/mock/socle-notifications.js';
import { rappel } from '../src/views/administration/notification.js';
import { releve } from '../src/views/stages/actes.js';

test('un rappel se lit : son objet, son échéance, et s’il est vraiment parti', () => {
  assert.deepEqual(rappel({ kind: 'acces', stage: 60, outcome: 'notifié' }), { objet: 'Fin de l’accès au dossier', quand: '60 jours avant la fermeture', issue: 'Envoyé', parti: true });
  assert.deepEqual(['J-10', 'J', 'J+5'].map((e) => rappel({ kind: 'fin-conge', stage: e }).quand), ['10 jours avant le terme', 'le jour du terme', '5 jours après le terme']);
  for (const o of ['rattrapé sans envoi', 'sans destinataire', 'sans courriel', 'échec journalisé']) assert.equal(rappel({ kind: 'acces', stage: 90, outcome: o }).parti, false, o);
  assert.equal(rappel({ kind: 'neuf', stage: 'x', outcome: 'y' }).objet, 'neuf', 'un genre inconnu se montre tel quel');
});

test('la liste se cherche au serveur, et dit quand elle est coupée', async () => {
  const demandes = []; let coupee = false;
  const e = await jouerEcran('views/administration/RappelsEnvoyes.vue', { 'socle.js': {
    listSentReminders: async (q) => { demandes.push(q); return { ...M.listSentReminders({ query: q }), truncated: coupee }; } } });
  assert.equal(e.lire('lignes').length, 6);
  coupee = true; e.l.texte.value = '  sossa '; await e.l.relire();
  assert.deepEqual([demandes, e.lire('lignes').map((r) => r.student_name)], [['', 'sossa'], ['Awa Sossa', 'Awa Sossa']]);
  assert.equal(e.lire('data').truncated, true);
  e.l.texte.value = 'personne'; await e.l.relire();
  assert.equal(e.lire('state'), 'empty');
  assert.match(await texteRendu('views/administration/RappelsEnvoyes.vue', e.l), /Chercher/);
});

test('les présences du mois : confirmées, attendues, ou restées sans réponse', () => {
  const r = { period_year: '2027', period_month: '02', working_days_in_period: 20, days_present: 17, days_absent_justified: 1, days_absent_unjustified: 2 };
  const lu = releve({ ...r, status: 'Validé', validated_at: '2027-03-02 10:00:00' });
  assert.deepEqual(lu, { mois: 'février 2027', texte: '17 jours présents sur 20, 1 absence justifiée, 2 absences non justifiées. Confirmé le 2 mars 2027.' });
  assert.match(releve({ ...r, status: 'En attente' }).texte, /doit le confirmer/, 'les chiffres d’avant confirmation ne se montrent pas : le serveur les pose à « tous présents »');
  assert.match(releve({ ...r, status: 'Non validé' }).texte, /pas répondu/);
});

// tests/s1-socle-justificatifs.mjs — S1, MANDAT-39 lot 15 : les justificatifs d'absence, instruits en Gestion.
//   Exécution : `node --test tests/s1-socle-justificatifs.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as J from '../src/views/administration/justificatif.js';
import * as M from '../src/api/mock/socle-absences.js';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/administration/JustificatifsView.vue';
const permis = { useSession: () => ({ can: () => true }) };
const simulacre = (demandes = []) => ({
  listAbsenceRequests: async (p) => { demandes.push(p.status); return M.listAbsenceRequests(p); },
  reviewJustification: async (p) => M.reviewJustification(p),
  createJustification: async (p) => M.createJustification({ ...p, student_id: p.student }),
  submitJustification: async (name) => M.submitJustification({ name }),
  cancelJustification: async (name) => M.cancelJustification({ name }),
  applyAbsenceDeadlines: async () => M.applyAbsenceDeadlines(),
});

test('le menu porte l’écran sous la seule clé de la garde', () => {
  assert.match(src('nav.js'), /view: 'JustificatifsView', need: 'decide:absences'/);
  assert.match(src('router.js'), /JustificatifsView,/);
  assert.match(src('' + VUE), /v-if="can\('read:people'\)"/, 'chercher un étudiant a sa propre garde');
});

test('« Sans justificatif » se lit dans la même réponse que « À décider »', () => {
  assert.deepEqual(J.parametres('pending'), J.parametres('to_decide'));
  assert.equal(J.parametres('Rejetée').status, 'Rejetée');
  assert.match(J.sousTitre('all', J.PLAFOND), /les plus récentes/, 'un plafond atteint se dit');
  assert.equal(J.sousTitre('to_decide', 1), '1 demande.');
  assert.equal(J.compteDe({ summary_cards: [{ key: 'to_decide', value: 4 }], pending_absences: [{}] }, 'to_decide'), 4);
  assert.equal(J.compteDe({ summary_cards: [{ key: 'pending', value: 9 }], pending_absences: [{}] }, 'pending'), 1, 'le compte est celui des lignes');
  assert.equal(J.quiEst({ student: 'E1', academic_status: 'ACT', academic_status_label: 'Actif' }), 'E1');
  assert.equal(J.quiEst({ student: 'E1', academic_status: 'SUS', academic_status_label: 'Suspendu' }), 'E1 · Suspendu');
  assert.match(J.echeance({ deadline_date: '2031-03-03', expired: true }), /^délai passé/);
});

test('le dépôt : ce qui manque se dit avant l’envoi', () => {
  const f = { student: null, from_date: '', to_date: '', reason: ' ', file: null };
  assert.match(J.manque(f, null), /étudiant/);
  assert.match(J.manque({ ...f, student: {}, from_date: '2031-03-05', to_date: '2031-03-03' }, null), /précède/);
  assert.equal(J.manque({ ...f, student: {}, from_date: '2031-03-03', to_date: '2031-03-03', reason: 'x' }, null), '', 'une absence prévue se passe de pièce');
  assert.match(J.manque({ ...f, reason: 'x' }, {}), /pièce/);
});

test('un dépôt refusé annule son brouillon, garde la pièce envoyée et dit l’erreur du dépôt', async () => {
  const joues = []; let refuse = true;
  const api = {
    uploadFile: async () => { joues.push('pièce'); return { file_url: '/private/files/a.pdf' }; },
    createJustification: async (p) => { joues.push('brouillon ' + p.attachment); return { name: 'AJ-1' }; },
    submitJustification: async () => { if (refuse) throw new Error('Une demande couvre déjà ce jour.'); joues.push('dépôt'); return { name: 'AJ-1', status: 'Soumise' }; },
    cancelJustification: async (n) => { joues.push('annule ' + n); },
  };
  const form = { reason: ' motif ', file: { name: 'a.pdf' }, envoyee: null };
  const absence = { name: 'ATT-1', student: 'E1', date: '2031-03-03' };
  await assert.rejects(J.deposer(api, form, absence), /couvre déjà/);
  refuse = false;
  assert.equal(await J.deposer(api, form, absence), 'AJ-1');
  assert.deepEqual(joues, ['pièce', 'brouillon /private/files/a.pdf', 'annule AJ-1', 'brouillon /private/files/a.pdf', 'dépôt']);
  api.submitJustification = async () => { throw new Error('Refusé.'); };
  api.cancelJustification = async () => { throw new Error('x'); };
  await assert.rejects(J.deposer(api, form, absence), /AJ-1 reste à annuler/);
  api.submitJustification = async () => ({ name: 'AJ-1', status: 'Expirée', message: 'Le délai est dépassé.' });
  await assert.rejects(J.deposer(api, form, absence), /délai est dépassé/, 'une demande expirée n’est pas un dépôt');
});

test('décider : le refus sans motif reste dans la fenêtre ; la décision relit la liste', async () => {
  const demandes = [];
  const { l, lire } = await jouerEcran(VUE, { 'useSession.js': permis, 'socle.js': simulacre(demandes), 'client.js': {} });
  assert.deepEqual(lire('lignes').map((d) => d.name), ['AJ-2026-00014', 'AJ-2026-00015']);
  l.choisie.value = lire('lignes')[0];
  await l.decider({ decision: 'Rejetée', reason: '' });
  assert.match(lire('formError'), /motif du refus/);
  assert.ok(lire('choisie'));
  await l.decider({ decision: 'Rejetée', reason: 'Pièce illisible.' });
  assert.equal(lire('choisie'), null);
  assert.match(lire('fait'), /AJ-2026-00014 refusée/);
  assert.deepEqual(lire('lignes').map((d) => d.name), ['AJ-2026-00015']);
  assert.deepEqual(demandes, ['to_decide', 'to_decide']);
});

test('une acceptation incomplète avertit : elle ne se dit pas « enregistrée »', async () => {
  const faux = { ...simulacre(), reviewJustification: async () => ({ message: 'Une présence reste à requalifier.', seances_non_requalifiees: ['ATS-1'] }) };
  const { l, lire } = await jouerEcran(VUE, { 'useSession.js': permis, 'socle.js': faux, 'client.js': {} });
  l.choisie.value = lire('lignes')[0];
  await l.decider({ decision: 'Approuvée', reason: '' });
  assert.equal(lire('fait'), '');
  assert.match(lire('reste'), /requalifier/);
});

test('déposer pour un étudiant, puis appliquer les délais ; un délai passé n’offre plus le dépôt', async () => {
  const { l, lire } = await jouerEcran(VUE, { 'useSession.js': permis, 'socle.js': simulacre(), 'client.js': { uploadFile: async () => ({ file_url: '/private/files/b.pdf' }) } });
  l.filtre.value = 'pending'; await calme();
  const [ouverte, passee] = lire('lignes');
  assert.ok(!ouverte.expired && passee.expired);
  l.ouvrirDepot(ouverte);
  await l.deposerPour({ reason: 'Certificat', file: { name: 'b.pdf' }, envoyee: null });
  assert.equal(lire('formError'), '');
  assert.match(lire('fait'), /Mariam Essai : elle reste à décider/);
  assert.deepEqual(lire('lignes').map((a) => a.name), [passee.name]);
  l.echeances.value = true;
  await l.appliquer();
  assert.match(lire('fait'), /^1 absence est devenue/);
  assert.equal(lire('etat'), 'empty');
  assert.match(src('' + VUE), /v-if="!d\.expired"/);
});

test('annuler un brouillon se confirme ; son refus reste dans la fenêtre', async () => {
  let refuse = true;
  const faux = { ...simulacre(), cancelJustification: async (n) => { if (refuse) throw new Error('Déjà déposée.'); return { message: n + ' annulée.' }; } };
  const { l, lire } = await jouerEcran(VUE, { 'useSession.js': permis, 'socle.js': faux, 'client.js': {} });
  l.brouillon.value = { name: 'AJ-9' };
  await l.annuler();
  assert.equal(lire('formError'), 'Déjà déposée.'); assert.ok(lire('brouillon'));
  refuse = false; await l.annuler();
  assert.equal(lire('brouillon'), null); assert.equal(lire('fait'), 'AJ-9 annulée.');
});

test('décider se fait en voyant les demandes d’avant, sans elle ni les annulées', async () => {
  const lignes = [{ name: 'A', status: 'Soumise' }, { name: 'B', status: 'Rejetée' }, { name: 'C', status: 'Approuvée' }, { name: 'D', status: 'Annulée' }];
  assert.deepEqual(J.autresDemandes(lignes, 'A').map((x) => x.name), ['B', 'C']);
  assert.equal(J.resume(J.autresDemandes(lignes, 'A')), '2 demandes, dont 1 acceptée(s) et 1 refusée(s).');
  const lus = [];
  const { lire } = await jouerEcran('views/administration/DecisionAbsence.vue', { 'socle.js': { listStudentJustifications: async (s) => { lus.push(s); return lignes; } } }, { demande: { name: 'A', student: 'ETU-1', student_name: 'X' } });
  assert.deepEqual(lus, ['ETU-1']);
  assert.equal(lire('autres').length, 2);
});

test('l’API : les noms des paramètres sont ceux du serveur', () => {
  const carte = JSON.parse(src('api/server-signatures.json'));
  const dit = carte['portal_app.api.academic.absence_justification.create_justification'];
  for (const cle of ['student_id', 'justification_type', 'from_date', 'to_date', 'reason', 'linked_attendance', 'attachment']) assert.match(JSON.stringify(dit), new RegExp('"' + cle + '"'), cle);
});

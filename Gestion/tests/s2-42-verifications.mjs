// tests/s2-42-verifications.mjs — S2, MANDAT-42 lot 3 (DEC-390, V5 et V6) : le doute d'un vérificateur, et la réponse de la scolarité.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as V from '../src/views/verification/verification.js';
import * as M from '../src/api/mock/verification.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/verification/VerificationsView.vue';
const faux = { listReviews: async (p) => M.listReviews({ closed: p?.closed ? 1 : 0 }), getReview: async (p) => M.getReview(p), answerReview: async (p) => M.answerReview({ ...p, conforme: p.conforme ? 1 : 0 }) };
const jouer = (api = {}, query = {}) => jouerEcran(VUE, { 'verification.js': { ...V, ...faux, ...api }, 'vue-router': { useRoute: () => ({ query }) } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/verifications'.*view: 'VerificationsView', need: 'emit:documents'/);
  assert.match(src('router.js'), /VerificationsView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  for (const [nom, params] of [['list_reviews', ['closed']], ['get_review', ['name']], ['answer_review', ['name', 'conforme', 'motif']]]) {
    assert.deepEqual(signatures['portal_app.api.external.verification_reviews.' + nom], params);
    assert.match(src('api/verification.js'), new RegExp(`'${nom}'`));
    assert.match(src('api/mock/index.js'), new RegExp(`verification_reviews\\.${nom}'`));
  }
});

test('la pièce reçue du serveur se montre enfermée : ni script, ni accès à la page', () => {
  assert.match(src(VUE), /<iframe[^>]*:srcdoc="d\.piece\.html" sandbox=""/);
  assert.doesNotMatch(src(VUE), /v-html/);
});

test('le retard et l’état de la pièce se disent', () => {
  assert.match(V.delai({ statut: 'À traiter', en_retard: true, echeance: '2026-12-30' }), /En retard : réponse attendue le 30\/12\/2026/);
  assert.match(V.delai({ statut: 'Conforme', traite_le: '2026-12-31 10:00:00' }), /Conforme, le 31\/12\/2026/);
  assert.equal(V.bilan([]).variant, 'success');
  assert.match(V.bilan([{ en_retard: true }, {}]).text, /1 en retard/);
  const d = (etat, piece) => ({ etat: { active: true, ...etat }, piece });
  assert.match(V.etatPiece(d({ active: false, revoquee_le: '2026-12-31' })).text, /31\/12\/2026/);
  assert.match(V.etatPiece(d({}, { integre: false })).lead, /incohérent/);
  assert.equal(V.etatPiece(d({}, { integre: true })).variant, 'success');
  assert.match(V.etatPiece(d({ specimen: true }, { integre: true })).lead, /SPÉCIMEN sans valeur/);
  assert.match(V.etatPiece(d({ specimen: true, active: false }, { integre: true })).lead, /révoquée/, 'la révocation se dit d’abord');
});

test('la liste, la fiche, puis la réponse : un motif est exigé, et l’écran relit', async () => {
  const e = await jouer();
  assert.match(V.bilan(e.lire('revues')).lead, /2 questions en attente/);
  assert.match(await texteRendu(VUE, e.l), /Kossi Essai.*Demandé par Consulat d’essai.*En retard/);
  await e.l.ouvrir('VRP-2026-00001'); await calme();
  assert.equal(e.lire('pret'), false);
  const rendu = await texteRendu(VUE, e.l);
  assert.match(rendu, /La moyenne est illisible/); assert.match(rendu, /Écrivez un motif pour répondre/);
  e.l.motif.value = 'La moyenne du registre est 14,37.';
  await e.l.repondre(false); await calme();
  assert.match(e.lire('fait'), /Consulat d’essai reçoit « non conforme » par courriel/);
  assert.match(await texteRendu(VUE, e.l), /La réponse.*Non conforme.*Opérateur : réponse/);
  await e.l.fermer(); await calme();
  assert.equal(e.lire('revues').length, 1);
  await e.l.voir(true); await calme();
  assert.equal(e.lire('revues')[0].statut, 'Non conforme');
});

test('un refus du serveur se lit dans la fiche ; une liste illisible propose de relire', async () => {
  const e = await jouer({ answerReview: async () => { throw new Error('Cette question a déjà sa réponse.'); } });
  await e.l.ouvrir('VRP-2026-00002'); await calme();
  await e.l.repondre(true); await calme();
  assert.match(e.lire('refus'), /déjà sa réponse/); assert.equal(e.lire('fait'), ''); assert.equal(e.lire('busy'), false);
  assert.equal((await jouer({ listReviews: async () => { throw new Error('Refusé.'); } })).lire('etatListe'), 'error');
});

test('« À traiter » mène droit à la question', async () => {
  const e = await jouer({}, { numero: 'VRP-2026-00002' });
  assert.equal(e.lire('d').name, 'VRP-2026-00002');
});

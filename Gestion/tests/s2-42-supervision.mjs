// tests/s2-42-supervision.mjs — S2, MANDAT-42 lot 1 (DEC-397) : la page qui surveille les intégrations.
//   Exécution : `node --test tests/s2-42-supervision.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as S from '../src/views/supervision/supervision.js';
import * as M from '../src/api/mock/supervision.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/supervision/SupervisionView.vue';
const jouer = (api = {}) => jouerEcran(VUE, { 'supervision.js': { ...S, getSupervision: async () => M.getSupervision(), getSupervisionFlux: async (p) => M.getSupervisionFlux(p),
  relancerFlux: async (p) => M.relancerFlux(p), ...api } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/integrations'.*view: 'SupervisionView', need: 'grant_role'/);
  assert.match(src('router.js'), /SupervisionView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  for (const [nom, params] of [['get_supervision', []], ['get_supervision_flux', ['cle']], ['relancer_flux', ['cle', 'reference']]]) {
    assert.deepEqual(signatures['portal_app.api.integrations.supervision.' + nom], params);
    assert.match(src('api/supervision.js'), new RegExp(`'${nom}'`));
    assert.match(src('api/mock/index.js'), new RegExp(`supervision\\.${nom}'`));
  }
});

test('un état par flux, en mots', () => {
  const f = { etat: 'ok', echecs_ouverts: 0, en_retard: 0, en_attente: 0, reussites: 1, echecs: 0, jours: 30, dernier_passage: '2026-12-31 16:05:09.123', libelle: 'A' };
  assert.equal(S.etat(f).texte, 'À jour');
  assert.equal(S.etat({ ...f, etat: 'echec', echecs_ouverts: 2 }).texte, '2 échecs');
  assert.equal(S.etat({ ...f, etat: 'retard', en_retard: 1 }).texte, '1 geste en retard');
  assert.equal(S.etat({ ...f, etat: 'jamais' }).texte, 'Aucun passage');
  assert.equal(S.etat({ ...f, etat: 'echec', empechement: 'Moodle n’est pas relié.' }).texte, 'Non relié');
  assert.equal(S.moment(f.dernier_passage), '31 décembre 2026 à 16 h 05');
  assert.equal(S.moment(null), '—');
  assert.equal(S.jour('2027-01-04'), '4 janvier 2027');
  assert.equal(S.compte(f), 'Sur 30 jours : 1 réussite, 0 échec.');
  assert.equal(S.compte({ ...f, en_attente: 3, en_retard: 1 }), 'Sur 30 jours : 1 réussite, 0 échec · 2 gestes prévus à leur date.');
  assert.equal(S.bilan([f]).ok, true);
  assert.match(S.bilan([f, { ...f, etat: 'echec', echecs_ouverts: 1, libelle: 'B' }]).lead, /^1 flux demande un geste/);
});

test('le geste du flux : rien sans relance, rien quand rien ne passe', () => {
  assert.equal(S.gesteDuFlux({ relance: 'operation' }), 'Relancer maintenant');
  assert.equal(S.gesteDuFlux({ relance: 'lignes', echecs_ouverts: 2, en_retard: 0 }), 'Relancer tout');
  assert.equal(S.gesteDuFlux({ relance: 'lignes', echecs_ouverts: 1, en_retard: 0 }), '');
  assert.equal(S.gesteDuFlux({ relance: null, relance_note: 'x' }), '');
  assert.equal(S.gesteDuFlux({ relance: 'operation', empechement: 'x' }), '');
});

test('l’issue d’une relance est le passage relu, réussi ou non', () => {
  const avec = (statut, message) => S.issue({ passage: 'P1', passages: [{ name: 'P1', statut, message }] });
  assert.deepEqual(avec('Réussi', 'Le compte est créé.'), { variant: 'success', lead: 'Fait.', text: 'Le compte est créé.' });
  assert.equal(avec('Échec', 'Panne').variant, 'warning');
  assert.equal(avec('Sans objet', 'x').lead, 'Plus rien à faire.');
  assert.equal(avec('En cours').lead, 'Reprise lancée.');
  assert.equal(S.issue({ passage: 'P2', passages: [] }).variant, 'warning');
});

test('ouvrir un flux montre ses échecs ; relancer relit la liste et le détail', async () => {
  const appels = [];
  const e = await jouer({ relancerFlux: async (p) => { appels.push(p); return M.relancerFlux(p); } });
  assert.equal(e.lire('state'), 'ready');
  assert.equal(e.lire('dit').ok, false);
  e.l.ouvrir('moodle-inscriptions'); await calme();
  const [ligne] = e.lire('lignes');
  assert.match(await texteRendu(VUE, e.l), /Mapping Moodle introuvable/);
  for (const attendu of ['Encore en échec.', 'Encore en échec.', 'Fait.']) {
    await e.l.relancer('moodle-inscriptions', ligne.reference); await calme();
    assert.equal(e.lire('message').lead, attendu);
  }
  assert.deepEqual(appels[0], { cle: 'moodle-inscriptions', reference: ligne.reference });
  assert.equal(e.lire('lignes').length, 0);
  assert.equal(e.lire('data').flux.find((f) => f.cle === 'moodle-inscriptions').etat, 'ok');
  assert.match(await texteRendu(VUE, e.l), /Échecs ouverts Aucun\./);
});

test('un refus se dit, une lecture en échec aussi, et la page reste', async () => {
  const e = await jouer({ relancerFlux: async () => { throw new Error('Une reprise de ce flux est déjà en cours.'); } });
  e.l.ouvrir('moodle-comptes'); await calme();
  await e.l.relancer('moodle-comptes'); await calme();
  assert.match(e.lire('refus'), /déjà en cours/);
  assert.equal(e.lire('busy'), false);
  e.l.ouvrir('moodle-comptes');
  assert.equal(e.lire('ouvert'), '');
  assert.equal((await jouer({ getSupervision: async () => { throw new Error('Refusé.'); } })).lire('state'), 'error');
});

test('lot 6 : un outil fermé n’est pas une panne ; il a son nom de geste, et sa liste à part', async () => {
  const outil = { domaine: 'D29', etat: 'jamais', relance: 'operation', geste: 'Poser le jeu d’essai', en_place: 0, ferme: 'Réservé aux sites d’essai.', libelle: 'X' };
  assert.deepEqual(S.etat(outil), { ton: 'brouillon', texte: 'Fermé sur ce site' });
  assert.equal(S.gesteDuFlux(outil), '');
  assert.equal(S.gesteDuFlux({ ...outil, ferme: null }), 'Poser le jeu d’essai');
  assert.equal(S.compte({ ...outil, en_place: 6 }), '6 fiches en place.');
  assert.equal(S.bilan([outil]).ok, true);
  assert.deepEqual(S.familles([outil, { domaine: 'D28' }]).map((g) => g.cle), ['interfaces', 'outils']);
  const e = await jouer();
  e.l.ouvrir('outil-diplomes'); await calme();
  const lu = await texteRendu(VUE, e.l);
  assert.match(lu, /Outils d’installation et d’essai · 2/);
  assert.match(lu, /PORTAL_P6_SEED_ENABLED/);
  assert.doesNotMatch(lu, /Poser le jeu d’essai/);
  e.l.ouvrir('outil-reprise'); await calme();
  await e.l.relancer('outil-reprise'); await calme();
  assert.equal(e.lire('message').lead, 'Reprise lancée.');
});

test('lot 7 : une garde se vérifie, elle ne passe pas ; tombée, elle se compte à part', async () => {
  const garde = { cle: 'gardes-du-cadre', famille: 'gardes', domaine: 'D01', gardes: 31, echecs_ouverts: 0, etat: 'ok', dernier_passage: '2027-01-01 08:05:00' };
  assert.equal(S.compte(garde), '31 méthodes sont bien gardées.');
  assert.equal(S.compte({ ...garde, gardes: 30, echecs_ouverts: 1, etat: 'echec' }), '30 méthodes sont bien gardées, 1 ne l’est plus.');
  assert.match(S.quand(garde), /^Vérifié : 1 janvier 2027 à 8 h 05$/);
  assert.match(S.quand({ dernier_passage: '2027-01-01 08:05:00' }), /^Dernier passage/);
  assert.equal(S.quand({}), 'Jamais passé');
  const e = await jouer();
  e.l.ouvrir('gardes-du-cadre'); await calme();
  const lu = await texteRendu(VUE, e.l);
  for (const dit of [/Ce que le campus protège · 1/, /Connexion à Moodle/, /Inscriptions venues de l’admission/, /31 méthodes sont bien gardées/]) assert.match(lu, dit);
});

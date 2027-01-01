// tests/s2-42-acces-systemes.mjs — S2, MANDAT-42 lot 6 (D28) : les systèmes autorisés, leur clé, les accès aux boîtiers sans réseau.
//   Exécution : `node --test tests/s2-42-acces-systemes.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as A from '../src/views/supervision/acces.js';
import * as M from '../src/api/mock/supervision-acces.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/supervision/AccesSystemesView.vue';
const API = Object.fromEntries(Object.entries(M).map(([k, f]) => [k, async (p) => f(p)]));
const jouer = (api = {}) => jouerEcran(VUE, { 'acces.js': A, 'supervision-acces.js': { ...API, ...api } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/acces-systemes'.*view: 'AccesSystemesView', need: 'grant_role'/);
  assert.match(src('router.js'), /AccesSystemesView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  for (const [nom, params] of [['get_external_clients', []], ['create_external_client', ['nom', 'code', 'droits', 'source', 'filiere', 'limite']], ['change_external_client_key', ['code', 'motif']],
    ['set_external_client_active', ['code', 'actif', 'motif']], ['get_offline_access', []], ['grant_offline_access', ['genre', 'sujet', 'boitier', 'renouveler']], ['revoke_offline_access', ['genre', 'name']]]) {
    assert.deepEqual(signatures['portal_app.api.external.clients.' + nom], params);
    assert.match(src('api/supervision-acces.js'), new RegExp(`'${nom}'`));
    assert.match(src('api/mock/index.js'), new RegExp(`external\\.clients\\.${nom}'`));
  }
});

test('un formulaire dit ce qui lui manque, et n’envoie une source que pour des identités', () => {
  assert.equal(A.codeDepuis('Portail de l’ISEP — Été'), 'portail-de-l-isep-ete');
  const f = { ...A.systemeVide(), nom: ' Portail ISEP ' };
  assert.match(A.manqueSysteme(A.systemeVide()), /nom/);
  assert.match(A.manqueSysteme({ ...f, code: 'A B' }), /minuscules/);
  assert.match(A.manqueSysteme(f), /au moins un droit/);
  assert.match(A.manqueSysteme({ ...f, droits: [A.IDENTITES] }), /d’où viennent/i);
  assert.equal(A.manqueSysteme({ ...f, droits: ['allow_isep_export'] }), '');
  assert.deepEqual(A.envoiSysteme({ ...f, droits: ['allow_isep_export'], source: 'admission' }), { nom: 'Portail ISEP', code: 'portail-isep', droits: ['allow_isep_export'], source: null, filiere: null, limite: 60 });
  assert.match(A.manqueAcces(A.accesVide()), /adresse/);
  assert.match(A.manqueAcces({ genre: 'enseignant', sujet: '', boitier: '' }), /enseignant/);
  assert.match(A.manqueAcces({ genre: 'enseignant', sujet: 'E', boitier: ' ' }), /boîtier/);
});

test('un état par accès, en mots', () => {
  assert.equal(A.etatSysteme({ actif: 1, a_changer: 1 }).texte, 'Clé à changer');
  assert.equal(A.etatSysteme({ actif: 0, a_changer: 1 }).texte, 'Suspendu');
  assert.equal(A.etatAcces({ actif: 0, expire: 1 }).texte, 'Date passée');
  assert.equal(A.etatAcces({ actif: 0, expire: 0 }).texte, 'Fermé');
  assert.equal(A.bilanAcces([{ nom: 'A', actif: 1, a_changer: 1 }]).lead, 'Une clé à changer.');
  assert.equal(A.bilanAcces([{ nom: 'A', actif: 0, a_changer: 1 }]).variant, 'success');
});

test('une clé neuve se lit une fois ; tant qu’elle est là, aucun autre geste ne part', async () => {
  const e = await jouer();
  assert.equal(e.lire('state'), 'ready');
  assert.deepEqual(A.bilanAcces(e.lire('data').clients).text, 'Boîtier du bâtiment A.');
  const boitier = e.lire('data').clients.find((c) => c.code === 'boitier-a');
  e.l.demander('cle', boitier);
  e.lire('demande').motif = 'Six mois passés';
  e.l.confirmer(boitier); await calme();
  const { valeur } = e.lire('secret');
  assert.match(valeur, /^cle-de-demonstration/);
  assert.equal(e.lire('occupe'), true);
  assert.match(await texteRendu(VUE, e.l), new RegExp(valeur));
  assert.equal(e.lire('data').clients.find((c) => c.code === 'boitier-a').a_changer, 0, 'la liste est relue');
  e.l.ranger();
  assert.equal(e.lire('occupe'), false);
  assert.doesNotMatch(await texteRendu(VUE, e.l), new RegExp(valeur));
});

test('autoriser un système, le suspendre, le rouvrir', async () => {
  const envois = [];
  const e = await jouer({ createExternalClient: async (p) => { envois.push(p); return M.createExternalClient(p); } });
  e.l.commencer('systeme');
  e.l.creer(); await calme();
  assert.match(e.lire('manque'), /nom/);
  assert.equal(envois.length, 0);
  Object.assign(e.lire('systeme'), { nom: 'Bibliothèque', droits: ['allow_student_read'] });
  e.l.creer(); await calme();
  assert.equal(envois[0].code, 'bibliotheque');
  assert.equal(e.lire('form'), '');
  e.l.ranger();
  const c = () => e.lire('data').clients.find((x) => x.code === 'bibliotheque');
  for (const [geste, actif] of [['suspendre', 0], ['rouvrir', 1]]) {
    e.l.demander(geste, c()); e.lire('demande').motif = 'Essai';
    e.l.confirmer(c()); await calme();
    assert.equal(c().actif, actif);
    assert.equal(e.lire('demande'), null);
  }
});

test('donner, renouveler et fermer un accès de boîtier ; un refus garde le formulaire', async () => {
  const e = await jouer();
  e.l.commencer('acces');
  Object.assign(e.lire('acces'), { genre: 'enseignant', sujet: 'ENS-0002', boitier: 'boitier-b' });
  e.l.donner(); await calme();
  assert.match(e.lire('secret').titre, /Le code de Bio Exemple/);
  e.l.ranger();
  e.l.commencer('acces');
  Object.assign(e.lire('acces'), { genre: 'enseignant', sujet: 'ENS-0002', boitier: 'boitier-b' });
  e.l.donner(); await calme();
  assert.match(e.lire('refus'), /renouvelez-le/);
  assert.equal(e.lire('form'), 'acces');
  const a = () => e.lire('data').acces.find((x) => x.sujet === 'ENS-0002');
  e.l.demander('renouveler', a()); e.l.confirmer(a()); await calme();
  assert.ok(e.lire('secret').valeur);
  e.l.ranger();
  e.l.demander('fermer', a()); e.l.confirmer(a()); await calme();
  assert.equal(a().actif, 0);
  assert.equal((await jouer({ getOfflineAccess: async () => { throw new Error('Refusé.'); } })).lire('state'), 'error');
});

test('la documentation se lit et se télécharge depuis la page', async () => {
  const liens = { lienDocumentation: '/api/method/portal_app.external.openapi.swagger_ui.serve', lienFichierOpenApi: '/api/method/portal_app.external.openapi.swagger_ui.spec' };
  for (const lien of Object.values(liens)) assert.ok(src('api/supervision-acces.js').includes(`'${lien}'`));
  const e = await jouer(liens);
  const lu = await texteRendu(VUE, e.l);
  assert.match(lu, /Lire la documentation/);
  assert.match(lu, /Télécharger le fichier/);
});

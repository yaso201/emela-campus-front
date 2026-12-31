// tests/s2-42-services-portail.mjs — S2, MANDAT-42 lot 7 (D19) : les tuiles de l'accueil, tenues depuis Gestion.
//   Exécution : `node --test tests/s2-42-services-portail.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as V from '../src/views/etudiants/servicesPortail.js';
import * as M from '../src/api/mock/students.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/etudiants/ServicesPortailView.vue';
const PS = 'portal_app.api.bff.portal_services.';
const faux = Object.fromEntries(Object.entries(M).map(([n, f]) => [n, async (p) => f(p)]));
const jouer = (api = {}) => jouerEcran(VUE, { 'servicesPortail.js': V, 'students.js': { ...faux, ...api } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/services-portail'.*view: 'ServicesPortailView', need: 'grant_role'/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  assert.deepEqual(signatures[PS + 'list_portal_services'], []);
  for (const cle of signatures[PS + 'save_portal_service']) assert.match(src('api/students.js'), new RegExp(`\\b${cle}:`));
  for (const nom of ['list_portal_services', 'save_portal_service']) assert.match(src('api/mock/index.js'), new RegExp(`portal_services\\.${nom}'`));
});

test('la tuile posée par l’installation se lit, sans bouton ; les autres se modifient et se retirent', async () => {
  const e = await jouer();
  const texte = await texteRendu(VUE, e.l);
  assert.match(texte, /Sur l’accueil · 2/);
  assert.match(texte, /Retirés · 1/);
  assert.match(texte, /Posé par l’installation/);
  assert.equal((texte.match(/Modifier/g) || []).length, 2);
  assert.match(texte, /Étudiants et Enseignants/);
});

test('ajouter, se faire refuser une adresse, corriger, retirer, remettre', async () => {
  const envois = [];
  const e = await jouer({ savePortalService: async (p) => { envois.push(p); return M.savePortalService(p); } });
  e.lire('ouvrir')({});
  const saisie = { service_name: 'Orientation', target_url: 'http://exemple.invalid', audience: 'Instructor,Student', icon: 'help', display_order: 5 };
  await e.lire('enregistrer')(saisie); await calme();
  assert.match(e.lire('erreur'), /https/);
  assert.ok(e.lire('choisi'));
  await e.lire('enregistrer')({ ...saisie, target_url: 'https://orientation.exemple.invalid' }); await calme();
  assert.equal(e.lire('choisi'), null);
  assert.equal(e.lire('message').lead, 'Service ajouté.');
  assert.deepEqual([envois.at(-1).audience, envois.at(-1).is_active], [['Instructor', 'Student'], true]);
  const pose = () => e.lire('data').items.find((x) => x.service_name === 'Orientation');
  await e.lire('basculer')(pose()); await calme();
  assert.equal(e.lire('message').lead, 'Service retiré.');
  assert.equal(pose().is_active, false);
  await e.lire('basculer')(pose()); await calme();
  assert.equal(pose().is_active, true);
});

test('un service retiré se modifie sans revenir sur l’accueil', async () => {
  const e = await jouer();
  const retire = e.lire('data').items.find((x) => !x.is_active);
  e.lire('ouvrir')(retire);
  await e.lire('enregistrer')({ service_name: 'Forum fermé', target_url: retire.target_url, audience: 'Student', icon: 'help', display_order: 40 }); await calme();
  assert.equal(e.lire('data').items.find((x) => x.name === retire.name).is_active, false);
});

test('un seul choix de public, chacun puis tous ; vide, la liste le dit', async () => {
  const audiences = [{ value: 'Student', label: 'Étudiants' }, { value: 'Instructor', label: 'Enseignants' }];
  assert.deepEqual(V.champs({ audiences, icons: [] }, {}).find((c) => c.key === 'audience').options.map((o) => o.value), ['Student', 'Instructor', 'Instructor,Student']);
  assert.equal(V.pourQui({ audience: [] }, audiences), 'Tous les comptes');
  const vide = await jouer({ listPortalServices: async () => ({ items: [], audiences, icons: [] }) });
  assert.match(await texteRendu(VUE, vide.l), /Aucun service/);
  assert.equal((await jouer({ listPortalServices: async () => { throw new Error('Refusé.'); } })).lire('state'), 'error');
});

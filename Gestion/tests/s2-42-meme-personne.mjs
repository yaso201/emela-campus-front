// tests/s2-42-meme-personne.mjs — S2, MANDAT-42 lot 7 (DEC-394, Q-39-8) : dire que deux fiches sont la même personne.
//   Exécution : `node --test tests/s2-42-meme-personne.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as P from '../src/views/comptes/memePersonne.js';
import * as M from '../src/api/mock/accounts.js';
import { calme, jouerEcran, racine, texteRendu } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/comptes/MemePersonneView.vue';
const SP = 'portal_app.api.identity.same_person.';
const faux = Object.fromEntries(Object.entries(M).map(([n, f]) => [n, async (p) => f(p)]));
const jouer = (api = {}) => jouerEcran(VUE, { 'memePersonne.js': P, 'accounts.js': { ...faux, ...api } });

test('la page est sous la clé de la garde, et ses chemins sont ceux du serveur', () => {
  assert.match(src('nav.js'), /path: '\/administration\/fiches-a-relier'.*view: 'MemePersonneView', need: 'grant_role'/);
  assert.match(src('router.js'), /MemePersonneView,/);
  const signatures = JSON.parse(src('api/server-signatures.json'));
  assert.deepEqual([signatures[SP + 'list_records_to_link'], signatures[SP + 'link_same_person']], [[], ['email', 'reason', 'seen']]);
  for (const nom of ['list_records_to_link', 'link_same_person']) assert.match(src('api/mock/index.js'), new RegExp(`same_person\\.${nom}'`));
});

test('les fiches se montrent ; celles qu’un autre lien tient n’ont pas de bouton, mais une raison', async () => {
  const e = await jouer();
  const texte = await texteRendu(VUE, e.l);
  assert.match(texte, /À confirmer · 1/);
  assert.match(texte, /PERS-00031 · naissance le 11\/02\/1994 · Actif/);
  assert.match(texte, /À corriger d’abord · 1/);
  assert.match(texte, /déjà un autre compte/);
  assert.equal((texte.match(/C’est la même personne…/g) || []).length, 1);
});

test('confirmer envoie ce qui a été vu, puis relit la liste', async () => {
  const appels = [];
  const e = await jouer({ linkSamePerson: async (p) => { appels.push(p); return M.linkSamePerson(p); } });
  const x = P.reliables(e.lire('data').items)[0];
  e.lire('ouvrir')(x);
  await e.lire('relier')({ reason: 'court' }); await calme();
  assert.match(e.lire('erreur'), /Motif/);
  assert.ok(e.lire('choisie'));                                  // la fenêtre reste ouverte, la saisie aussi
  await e.lire('relier')({ reason: 'Vérifié au service du personnel.' }); await calme();
  assert.deepEqual(appels.at(-1).seen, x.seen);
  assert.match(e.lire('message').text, /3 liens posés/);
  assert.equal(P.reliables(e.lire('data').items).length, 0);
  assert.equal(e.lire('choisie'), null);
});

test('ce que l’écran dit avant l’acte', async () => {
  assert.match(P.consequence({ suspended: true }), /ne pourra plus se connecter/);
  assert.match(P.consequence({}), /aucun droit/);
  assert.equal(P.bilan([]).variant, 'success');
  assert.equal(P.enUneLigne({ records: [{ type_label: 'Identité', label: 'Awa Essai', ref: 'P1' }, { type_label: 'Compte', label: null, ref: 'awa@exemple.invalid' }] }), 'Identité : Awa Essai · Compte : awa@exemple.invalid');
  assert.equal(P.bilan([{ refusal: 'x' }]).lead, 'Rien à relier.');
  assert.match(P.bilan([{}, {}]).lead, /^2 adresses/);
  assert.equal((await jouer({ listRecordsToLink: async () => { throw new Error('Refusé.'); } })).lire('state'), 'error');
});

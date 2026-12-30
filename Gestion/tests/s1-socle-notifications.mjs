// tests/s1-socle-notifications.mjs — S1, MANDAT-39 lot 17 : reprendre une notification qui n'est pas partie.
//   Exécution : `node --test tests/s1-socle-notifications.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as N from '../src/views/administration/notification.js';
import * as M from '../src/api/mock/socle-notifications.js';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');

test('un onglet de l’établissement, sous la clé de la garde', () => {
  assert.match(src('nav.js'), /key: 'socle-notifications'.*need: 'write:charpente'/);
  assert.match(src('views/administration/SocleTabs.vue'), /socle-notifications/);
});

test('seule une notification déjà créée se renvoie ; les autres se refont depuis l’acte', () => {
  assert.equal(N.renvoyable({ source_doctype: 'Portal Notification', source_name: 'PN' }), true);
  assert.equal(N.renvoyable({ source_doctype: 'Portal Notification', source_name: null }), false);
  assert.equal(N.renvoyable({ source_doctype: 'Reorientation Request', source_name: 'R' }), false);
  assert.equal(N.genre({ object_type: 'inconnu' }), 'Échec de notification');
  assert.match(N.sousTitre(N.PLAFOND), /les plus récents/);
});

test('renvoyer : la ligne partie quitte la liste ; un nouvel échec avertit et reste ; un refus se dit', async () => {
  let lectures = 0; let refuse = false;
  const { l, lire } = await jouerEcran('views/administration/NotificationsView.vue', { 'socle.js': {
    listFailedNotifications: async () => { lectures++; return M.listFailedNotifications(); },
    replayNotification: async (n) => { if (refuse) throw new Error('Aucun envoi n’est prévu.'); return M.replayNotification({ log_name: n }); } } });
  const [partie, tenace] = lire('lignes');
  await l.renvoyer(partie);
  assert.equal(lire('dit').ok, true); assert.match(lire('dit').text, /remise en file/, '« en file » n’est pas « reçue »');
  assert.ok(!lire('lignes').some((x) => x.name === partie.name));
  await l.renvoyer(tenace);
  assert.equal(lire('dit').ok, false); assert.match(lire('dit').text, /encore échoué \(essai 3\)/);
  assert.ok(lire('lignes').some((x) => x.name === tenace.name));
  assert.equal(lectures, 3);
  refuse = true; await l.renvoyer(tenace);
  assert.equal(lire('dit'), null); assert.match(lire('refus'), /Aucun envoi/);
});

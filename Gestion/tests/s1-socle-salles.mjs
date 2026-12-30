// tests/s1-socle-salles.mjs — S1, MANDAT-39 lot 1 : les écrans « Salles » et « Départements ».
//
// 1. `modifications` : seuls les champs changés partent, et un champ vidé part à `null` (jamais perdu en silence).
// 2. Les formes du simulacre du socle : une création se relit, un nom pris est refusé.
// 3. Les contrats de source : la clé de la barre est celle de la garde du serveur, les écritures affichent la ligne
//    RENDUE par le serveur, puis relisent la liste.
//   Exécution : `node --test tests/s1-socle-salles.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { modifications } from '../src/views/administration/modifications.js';
import * as M from '../src/api/mock/socle.js';

const ici = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(ici, '..', 'src', rel), 'utf8');
const CHAMPS = [{ key: 'room_name' }, { key: 'seating_capacity' }, { key: 'room_number' }];
const AVANT = { room_name: 'Amphi A', seating_capacity: 240, room_number: 'A-001' };

test('une modification n’envoie que ce qui change', () => {
  assert.deepEqual(modifications(CHAMPS, AVANT, { room_name: 'Amphi A', seating_capacity: '250', room_number: 'A-001' }), { seating_capacity: '250' });
});

test('un champ vidé part à null, un formulaire inchangé ne part pas', () => {
  assert.deepEqual(modifications(CHAMPS, AVANT, { room_name: 'Amphi A', seating_capacity: '240' }), { room_number: null });
  assert.equal(modifications(CHAMPS, AVANT, { ...AVANT, seating_capacity: '240' }), null);
  assert.equal(modifications([{ key: 'room_number' }], { room_number: null }, {}), null);
});

test('une case à cocher se compare à 0 et 1', () => {
  const champ = [{ key: 'is_group' }];
  assert.equal(modifications(champ, { is_group: 0 }, { is_group: false }), null);
  assert.equal(modifications(champ, { is_group: 1 }, { is_group: true }), null);
  assert.deepEqual(modifications(champ, { is_group: 1 }, { is_group: false }), { is_group: 0 });
});

test('simulacre : la salle créée se relit, le nom pris est refusé', () => {
  const lue = M.createRoom({ room_name: 'Salle d’essai', seating_capacity: '30' });
  assert.equal(lue.seating_capacity, 30);
  assert.ok(M.listRooms({}).items.some((s) => s.name === lue.name));
  assert.throws(() => M.createRoom({ room_name: 'salle d’essai', seating_capacity: 1 }), /déjà/);
});

test('le site : choisi, relu avec son nom, retiré à null', () => {
  const lue = M.createRoom({ room_name: 'Salle à site', seating_capacity: 20, site: '12' });
  assert.equal(lue.site_name, 'Site 2');
  assert.deepEqual(M.listRooms({ __empty: true }).sites.map((s) => s.name), ['11', '12']); // le premier formulaire aussi
  const values = modifications([{ key: 'site' }], lue, { });
  assert.deepEqual(values, { site: null });
  assert.equal(M.updateRoom({ name: lue.name, values }).site_name, null);
  assert.match(src('views/administration/SallesView.vue'), /\(fermé\)/);
});

test('simulacre : le département créé porte le nom de son parent', () => {
  const lu = M.createDepartment({ department_name: 'Mathématiques', parent_department: 'Sciences et technologies - ULN', is_group: 0 });
  assert.equal(lu.parent_name, 'Sciences et technologies');
  assert.deepEqual(M.listDepartments({ __empty: true }).items, []);
});

test('la barre ouvre les écrans du socle sur write:charpente, et la route existe', () => {
  const nav = src('nav.js');
  const router = src('router.js');
  for (const vue of ['SallesView', 'DepartementsView']) {
    assert.match(nav, new RegExp("view: '" + vue + "', need: 'write:charpente'"));
    assert.match(router, new RegExp('import ' + vue + ' from'));
  }
});

test('chaque écriture passe par useActe et dit la ligne rendue par le serveur', () => {
  for (const vue of ['SallesView', 'DepartementsView']) {
    const s = src('views/administration/' + vue + '.vue');
    assert.match(s, /await jouer\(async \(\) => \{/, vue);
    assert.match(s, /\(\) => load\(\{\}\)\)/, vue);
    assert.doesNotMatch(s, /done\.value = [^;]*saisie/, vue + ' : le message ne cite pas la saisie');
  }
});

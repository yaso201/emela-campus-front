// S2 — MANDAT-42, lot 7 (DEC-394, Q-40-23) : une dérogation financière a une date de fin, et celles qui courent se lisent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import * as outils from '../src/views/blocages/blocages.js';
import { leverBlocages, listerBlocages } from '../src/api/mock/blocages.js';

const LE = new Date(2027, 0, 1, 23, 30); // tard le soir : la date locale, pas celle de Greenwich
const bloque = { student: 'ETU-1', student_name: 'Awa Sossa', moodle_closed: true, moodle_kept_closed_by: null, since: '2026-12-01',
  blocks: [{ name: 'BLK-1', reason: 'Impayé', since: '2026-12-01' }] };
const derogation = { student: 'ETU-9', student_name: 'Yao Agossou', until: '2027-01-20', reason: 'Échéancier signé', by: 'Comptabilité', on: '2026-12-20' };

test('la date va de demain à un an', () => {
  assert.deepEqual(outils.bornes(LE), { min: '2027-01-02', max: '2028-01-02' });
  for (const [date, dit] of [['', /Choisissez/], ['2027-01-01', /après aujourd’hui/], ['2028-01-03', /un an au plus/]]) {
    assert.match(outils.erreurDate(date, LE), dit, date);
  }
  assert.deepEqual(['2027-01-02', '2028-01-02'].map((d) => outils.erreurDate(d, LE)), ['', '']);
});

async function ecran({ students = [bloque], derogations = [derogation], lever } = {}) {
  const partis = [];
  const lus = { students, derogations };
  const api = { listFinancialBlocks: async () => ({ count: lus.students.length, ...lus }),
    liftFinancialBlocks: async (p) => { partis.push(p); if (lever) return lever(p); return { blocks_resolved: 1, moodle_status: 'reactivated', notified: true, until: p.until }; } };
  return { ...(await jouerEcran('views/BlocagesView.vue', { 'blocages.js': { ...outils, ...api } })), partis, lus };
}

test('sans date, ou avec une date passée, rien ne part ; avec elle, la phrase dit jusqu’à quand', async () => {
  const { l, lire, partis } = await ecran();
  await l.ouvrir(); l.motif.value = 'Échéancier signé';
  for (const date of ['', '2020-01-01']) { l.fin.value = date; await l.lever(); }
  assert.deepEqual(partis, []);
  const { max } = outils.bornes();
  l.fin.value = max; await l.lever(); await calme();
  assert.deepEqual(partis, [{ student_id: 'ETU-1', reason: 'Échéancier signé', until: max }]);
  assert.ok(lire('fait').phrase.includes('Aucun nouveau blocage jusqu’au ' + outils.jour(max)));
});

test('une dérogation se lit même quand personne n’est bloqué ; sa date se change, avec un motif', async () => {
  const { l, lire, partis } = await ecran({ students: [] });
  assert.equal(lire('etat'), 'empty');
  assert.deepEqual(lire('derogations').map((d) => d.student), ['ETU-9']);
  l.ouvrirDerogation(derogation);
  assert.equal(lire('fin'), '2027-01-20');
  l.fin.value = outils.bornes().min; await l.changer(derogation);
  assert.deepEqual(partis, [], 'sans motif');
  l.motif.value = ' Délai ramené '; await l.changer(derogation); await calme();
  assert.deepEqual(partis, [{ student_id: 'ETU-9', reason: 'Délai ramené', until: outils.bornes().min }]);
  assert.match(lire('fait').phrase, /La dérogation de Yao Agossou court jusqu’au/);
  assert.deepEqual([lire('derogation'), lire('motif'), lire('fin')], [null, '', '']);
});

test('un refus du serveur se dit, et la saisie reste', async () => {
  const { l, lire } = await ecran({ lever: async () => { throw new Error('Une dérogation dure un an au plus.'); } });
  l.ouvrirDerogation(derogation); l.fin.value = outils.bornes().max; l.motif.value = 'Suite'; await l.changer(derogation);
  assert.deepEqual([lire('refus'), lire('motif'), lire('derogation')], ['Une dérogation dure un an au plus.', 'Suite', 'ETU-9']);
});

test('la maquette refuse comme le serveur, et range la levée parmi les dérogations', () => {
  const [premier] = listerBlocages().students;
  assert.throws(() => leverBlocages({ student_id: premier.student, reason: 'x' }), /date de fin/);
  assert.throws(() => leverBlocages({ student_id: premier.student, reason: 'x', until: '2020-01-01' }), /après aujourd'hui/);
  leverBlocages({ student_id: premier.student, reason: 'Échéancier', until: outils.bornes().min });
  const apres = listerBlocages();
  assert.ok(!apres.students.some((x) => x.student === premier.student));
  assert.equal(apres.derogations[0].student, premier.student); // la plus proche de sa fin d'abord
});

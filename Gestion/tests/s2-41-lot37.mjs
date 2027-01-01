// tests/s2-41-lot37.mjs — S2, MANDAT-41, lot 37 : les séances finies se disent tenues depuis le planning.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rapportDesTenues } from '../src/api/planning.js';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const VUE = 'views/planning/SeancesADireTenues.vue';
const S = (name, v) => ({ name, course_name: 'Réseau', custom_session_type: 'CM', student_group: 'LIS-TD1', instructor_name: 'Rosine Fictive', schedule_date: '2031-01-20',
  from_time: '08:00:00', to_time: '10:00:00', custom_status: 'Planifié', ended: true, roll_call: null, ...v });
const SEMAINE = [S('A', { roll_call: { present: 24 } }), S('B', { custom_status: 'Confirmé' }), S('C', { ended: false }), S('D', { custom_status: 'Annulé' }), S('E', { custom_status: 'Réalisé' })];
async function panneau(seances, plus = {}) {
  const props = { seances, busy: false, rapport: null, ...plus };
  const e = await jouerEcran(VUE, {}, props);
  await calme();
  return { ...e, texte: async () => (await texteRendu(VUE, { ...e.l, ...props })).replaceAll('&#39;', "'") };
}

test('seules les séances finies, ni annulées ni déjà tenues, se proposent ; celles dont l’appel est terminé sont cochées', async () => {
  const e = await panneau(SEMAINE);
  assert.deepEqual(e.lire('aDire').map((s) => s.name), ['A', 'B']);
  assert.deepEqual(e.lire('choisies'), ['A']);
  const lu = await e.texte();
  assert.match(lu, /lundi 20 janvier, 8 h 00 – 10 h 00/);
  assert.match(lu, /Appel terminé · 24 présents/);
  assert.match(lu, /Appel non terminé/);
  assert.match(lu, /ne se reprend pas/);
  assert.match(lu, /Dire tenue · 1/);
});

test('tout cocher, puis tout décocher', async () => {
  const e = await panneau(SEMAINE);
  e.l.toutCocher();
  assert.deepEqual(e.lire('choisies'), ['A', 'B']);
  e.l.toutCocher();
  assert.deepEqual(e.lire('choisies'), []);
});

test('une semaine sans séance finie ne montre pas le panneau', async () => {
  assert.doesNotMatch(await (await panneau([S('C', { ended: false })])).texte(), /à dire tenues/);
});

test('le rapport du serveur nomme les séances refusées, et pourquoi', () => {
  const r = rapportDesTenues({ total: 2, succeeded_count: 1, failed_count: 1, succeeded: [{ schedule: 'A', status: 'held' }],
    failed: [{ schedule: 'B', status: 'error', message: 'Cette séance n’est pas encore finie.' }], retry_ids: [] });
  assert.deepEqual([r.total, r.ok, r.ko], [2, 1, 1]);
  assert.deepEqual(r.lines.map((l) => [l.id, l.status, l.reason && l.status === 'ko' ? l.reason : l.detail]), [['B', 'ko', 'Cette séance n’est pas encore finie.'], ['A', 'ok', 'Tenue']]);
});

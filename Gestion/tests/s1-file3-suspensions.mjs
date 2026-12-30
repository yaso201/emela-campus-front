// S1 — MANDAT-40, lot 23 (T4-33) : les suspensions en cours et les accès Moodle à rouvrir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran } from './s1-structure-ecran.mjs';
import { ligneActive, ligneFermee } from '../src/views/dossiers/suspensions.js';

const echue = { name: 'D1', student: 'ETU-1', period_end: '2026-01-18' };

test('le terme est celui de la reprise quand l’appel en a fixé une ; l’appel pendant se dit', () => {
  assert.equal(ligneActive({ ...echue, student_name: 'Awa' }).qui, 'Awa');
  assert.equal(ligneFermee(echue).qui, 'ETU-1');
  assert.match(ligneFermee(echue).pourquoi, /18 janvier 2026/);
  assert.match(ligneActive({ ...echue, appealed_on: '2026-01-10', appeal_decision: 'Confirmée', resume_end: '2026-02-01' }).pourquoi, /1er février 2026/);
  assert.match(ligneFermee({ ...echue, appealed_on: '2026-01-10' }).pourquoi, /Appel déposé le 10 janvier/);
});

async function panneau({ lecture, acte } = {}) {
  let fermes = [echue];
  const partis = [];
  const e = await jouerEcran('views/dossiers/SuspensionsPanel.vue', {
    'client.js': { isDenied: (x) => x.status === 403 },
    'dossiers-read.js': { listActiveSuspensions: async () => ({ active: [] }),
      listSuspensionsNeedingReactivation: async () => { if (lecture) throw lecture; return { needing_reactivation: fermes }; } },
    'dossiers.js': { reactivateMoodleAfterExpiry: async (p) => { partis.push(p); if (acte) throw acte; fermes = []; } },
  });
  return { ...e, partis };
}

test('rouvrir se confirme, part une fois, et la liste se relit', async () => {
  const { l, lire, partis } = await panneau();
  await l.rouvrir(lire('fermes')[0]);
  assert.deepEqual([partis.length, lire('aConfirmer')], [0, 'D1']);
  await l.rouvrir(lire('fermes')[0]);
  assert.deepEqual([partis, lire('fermes').length, lire('message').ok], [[{ name: 'D1' }], 0, true]);
});

test('un refus se dit ; un lecteur sans droit ne voit rien, une panne se voit', async () => {
  const r = await panneau({ acte: new Error('La période n’est pas échue.') });
  await r.l.rouvrir(r.lire('fermes')[0]); await r.l.rouvrir(r.lire('fermes')[0]);
  assert.deepEqual(r.lire('message'), { ok: false, texte: 'La période n’est pas échue.' });
  assert.equal((await panneau({ lecture: Object.assign(new Error('non'), { status: 403 }) })).lire('erreur'), '');
  assert.match((await panneau({ lecture: new Error('Service indisponible') })).lire('erreur'), /Service indisponible/);
});

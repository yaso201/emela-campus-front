// S2 — MANDAT-41, lot 30 : le panneau des suspensions se relit après un acte posé sur la page (un appel jugé, une suspension levée).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextTick, reactive } from 'vue';
import { jouerEcran } from './s1-structure-ecran.mjs';
import { ligneFermee } from '../src/views/dossiers/suspensions.js';

test('un acte terminé relit les suspensions', async () => {
  let lectures = 0;
  const props = reactive({ acteEnCours: false });
  await jouerEcran('views/dossiers/SuspensionsPanel.vue', {
    'client.js': { isDenied: () => false },
    'dossiers-read.js': { listActiveSuspensions: async () => { lectures += 1; return { active: [] }; },
      listSuspensionsNeedingReactivation: async () => ({ needing_reactivation: [] }) },
    'dossiers.js': {},
  }, props);
  const avant = lectures;
  props.acteEnCours = true; await nextTick();
  assert.equal(lectures, avant, 'rien pendant l’acte');
  props.acteEnCours = false; await nextTick();
  assert.equal(lectures, avant + 1);
});

test('un appel déposé ne fait pas dire que l’accès est resté fermé', () => {
  const { pourquoi } = ligneFermee({ name: 'D1', student: 'E1', appealed_on: '2027-02-18', period_end: '2027-03-02' });
  assert.match(pourquoi, /se rouvre avec l’appel ; s’il est resté fermé, rouvrez-le ici/);
});

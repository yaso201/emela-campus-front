// tests/s1-dettes-charge.mjs — S1, MANDAT-40, lot 18 (T4-08, T4-09) : les effectifs par type viennent de la même lecture que la
// liste des groupes ; les séances tenues d'un enseignant se lisent à la demande, avec leurs réserves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');

async function seances(rendu) {
  const partis = [];
  const params = Vue.ref({ academic_year: '2026-2027' });
  const e = await jouerEcran('views/repartition/SeancesTenues.vue', { 'service.js': { getServiceRealized: async (p) => { partis.push(p); return rendu; } },
    'useAcademicContext.js': { useAcademicContext: () => ({ params }) } }, { enseignant: 'INS-1' });
  return { ...e, partis, params };
}

test('les séances tenues ne se lisent qu\'ouvertes, et suivent l\'année du bandeau', async () => {
  const e = await seances({ total_hours: 2, sessions: [{ name: 'CS-1', hours: 2 }] });
  assert.equal(e.partis.length, 0);
  e.l.ouvert.value = true;
  await calme();
  assert.deepEqual([e.partis, e.lire('etat')], [[{ instructor: 'INS-1', academic_year: '2026-2027' }], 'ready']);
  e.params.value = { academic_year: '2027-2028' };
  await calme();
  assert.equal(e.partis[1].academic_year, '2027-2028');
});

test('des heures toutes hors périmètre ne se lisent pas « aucune séance » ; les réserves se disent', async () => {
  const e = await seances({ total_hours: 7.5, sessions: [], out_of_scope_hours: 7.5, mutualized_deduplicated: 1, zero_duration_sessions: 2 });
  e.l.ouvert.value = true;
  await calme();
  assert.equal(e.lire('etat'), 'ready');
  assert.deepEqual(e.lire('reserves').map((r) => r.split(',')[0]), ['7', '1 séance(s) mutualisée(s) comptée(s) une fois', '2 séance(s) sans durée']);
  const vide = await seances({ total_hours: 0, sessions: [] });
  vide.l.ouvert.value = true;
  await calme();
  assert.equal(vide.lire('etat'), 'empty');
});

test('groupes : une seule lecture rend la liste et les effectifs par type', async () => {
  const partis = [];
  const G = await import('../src/api/groups.js');
  const e = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'A-S1' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'groups.js': { ...G, getGroup: async () => ({}), getCohortOverview: async (p) => { partis.push(p); return {
      groups: [{ name: 'G1', custom_group_type: 'TD', active_count: 20 }, { name: 'G2', custom_group_type: 'TD', active_count: 18 }, { name: 'G3', active_count: 3 }],
      totals_by_type: { TD: 38, 'Sans type': 3 } }; } },
  });
  await calme();
  assert.deepEqual(partis[0], { academic_year: 'A', program: 'LIS' });
  assert.deepEqual(e.lire('effectifs'), [{ type: 'TD', membres: 38, n: 2 }, { type: 'Sans type', membres: 3, n: 1 }]);
  assert.ok(!readFileSync(path.join(racine, 'views/GroupsView.vue'), 'utf8').includes('listGroups'));
});

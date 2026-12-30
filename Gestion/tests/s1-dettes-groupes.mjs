// tests/s1-dettes-groupes.mjs — S1, MANDAT-40, lot 9 : D-BACK-REECRITURE-SANS-VERSION-AUTRES-01, l'écran des groupes.
// Avant : `update_group` partait sans version ; deux personnes sur le même groupe, la seconde effaçait la première.
//   Exécution : `node --test tests/s1-dettes-groupes.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/groups.js');

async function groupes() {
  const base = { name: 'G1', student_group_name: 'TD 1', group_based_on: 'Activity', max_strength: 30, modified: '2026-12-30 10:00:00.000001' };
  const partis = [];
  const e = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'groups.js': { ...vrai,
      getCohortOverview: async () => ({ groups: [{ ...base, active_count: 1 }], totals_by_type: {} }),
      getGroup: async () => ({ ...base, students: [], instructors: [] }),
      listGroupCandidates: async () => [],
      addStudentsToGroup: async () => { base.modified = '2026-12-30 11:00:00.000001'; return { rows: [] }; },
      updateGroup: async (p) => {
        partis.push(structuredClone(p));
        if (p.modified !== base.modified) throw Object.assign(new Error('Ce groupe a été modifié.'), { status: 409 });
        Object.assign(base, p.values, { modified: '2026-12-30 13:00:00.000001' });
        return { name: 'G1', modified: base.modified };
      } },
  });
  e.l.selectedId.value = 'G1'; await calme();
  return { e, base, partis };
}

test('la modification part avec la version lue ; changée ailleurs, elle se refuse, se relit, et se refait', async () => {
  const { e, base, partis } = await groupes();
  e.l.openEdit();
  Object.assign(base, { max_strength: 12, modified: '2026-12-30 12:00:00.000001' });   // quelqu'un d'autre
  await e.l.submitEdit({ student_group_name: 'TD 1 bis' });
  assert.equal(partis[0].modified, '2026-12-30 10:00:00.000001');
  assert.deepEqual([base.student_group_name, e.lire('editOpen'), e.lire('editPerime')], ['TD 1', true, true]);
  await e.l.relireEdition(); await calme();
  assert.deepEqual([e.lire('enEdition').max_strength, e.lire('createError'), e.lire('editPerime'), e.lire('editRelu')], [12, '', false, true]);
  await e.l.submitEdit({ student_group_name: 'TD 1 bis' });
  assert.deepEqual([base.student_group_name, e.lire('editOpen')], ['TD 1 bis', false]);
});

test('après son propre ajout de membres, modifier le groupe n\'est pas refusé', async () => {
  const { e, base, partis } = await groupes();
  e.l.togglePick('ETU-1', true);
  await e.l.populate(); await calme();
  e.l.openEdit();
  await e.l.submitEdit({ max_strength: 40 });
  assert.equal(partis.at(-1).modified, '2026-12-30 11:00:00.000001', 'la version de la liste, dépassée par l\'ajout, est partie');
  assert.equal(base.max_strength, 40);
});

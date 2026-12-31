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

/** Un groupe dont le serveur tient les membres : ce que l'écran relit après un acte (lot 66). */
async function peuplement(membres = []) {
  const tous = ['E1', 'E2', 'E3']; const partis = [];
  const actifs = () => membres.filter((m) => m.active);
  const e = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'groups.js': { ...vrai,
      getCohortOverview: async () => ({ groups: [{ name: 'G1', active_count: actifs().length }], totals_by_type: { Promotion: actifs().length } }),
      getGroup: async () => ({ name: 'G1', students: membres.map((m) => ({ ...m })), instructors: [] }),
      listGroupCandidates: async () => tous.filter((t) => !actifs().some((m) => m.student === t)).map((student) => ({ student })),
      addStudentsToGroup: async ({ students }) => { partis.push(students);
        students.forEach((x) => { const m = membres.find((y) => y.student === x); if (m) m.active = 1; else membres.push({ student: x, active: 1 }); });
        return { lines: [] }; },
      deactivateStudentsInGroup: async ({ students }) => { membres.forEach((m) => { if (students.includes(m.student)) m.active = 0; }); return {}; } },
  });
  e.l.selectedId.value = 'G1'; await calme();
  return { e, partis, compte: () => [e.lire('selected').active_count, e.lire('members').filter((m) => m.active).length] };
}

test('après un ajout ou un retrait, l’effectif de la liste suit les membres (lot 66)', async () => {
  const { e, compte } = await peuplement();
  e.l.togglePick('E1', true); e.l.togglePick('E2', true);
  await e.l.populate(); await calme();
  assert.deepEqual(compte(), [2, 2]);
  await e.l.deactivateMember({ student: 'E1' }); await calme();
  assert.deepEqual(compte(), [1, 1]);
  assert.deepEqual(e.lire('addable').map((s) => s.student), ['E1', 'E3'], 'un membre retiré redevient candidat sans recharger la page');
  assert.match(e.lire('queueItems')[0].subtitle, /^1 membre ·/);
});

test('un membre désactivé se réintègre, par sa ligne ou parmi les candidats (lot 66)', async () => {
  const { e, partis, compte } = await peuplement([{ student: 'E1', active: 0 }, { student: 'E2', active: 1 }]);
  assert.deepEqual([[...e.lire('memberIds')], e.lire('addable').map((s) => s.student)], [['E2'], ['E1', 'E3']]);
  await e.l.reintegrer({ student: 'E1' }); await calme();
  assert.deepEqual([partis, compte()], [[['E1']], [2, 2]]);
});

test('« Tout cocher » coche les candidats qu’on peut ajouter, puis les décoche (lot 66)', async () => {
  const { e } = await peuplement([{ student: 'E2', active: 1 }]);
  e.l.toutCocher();
  assert.deepEqual([e.lire('selectedStudents'), e.lire('toutEstCoche')], [['E1', 'E3'], true]);
  e.l.toutCocher();
  assert.deepEqual([e.lire('selectedStudents'), e.lire('toutEstCoche')], [[], false]);
});

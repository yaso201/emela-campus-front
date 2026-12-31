// S1 — MANDAT-40, lot 43 : le formulaire d'un groupe envoie son type et son module.
// Avant : « Par module » partait sans module (« Please select Course »), et aucun TD ni TP ne naissait depuis emela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

const MODULES = [{ course: 'Algèbre', course_name: 'Algèbre', module_code: 'LIS-S1-01a' }];
async function formulaire(props = {}) {
  const partis = [];
  const e = await jouerEcran('views/groupes/GroupForm.vue', {}, { modules: MODULES, onSubmit: (v) => partis.push(v), ...props });
  return { ...e, form: e.lire('form'), partis };
}

test('un TD propose le découpage par module, et attend son module', async () => {
  const { l, lire, form, partis } = await formulaire();
  form.student_group_name = 'TD 1'; form.custom_group_type = 'TD'; l.deduireDecoupage();
  assert.deepEqual([form.group_based_on, lire('besoinModule'), lire('complete')], ['Course', true, false]);
  assert.deepEqual(lire('choix'), [{ course: 'Algèbre', label: 'LIS-S1-01a · Algèbre' }]);
  form.course = 'Algèbre';
  assert.equal(lire('complete'), true);
  l.submit();
  assert.deepEqual(partis, [{ student_group_name: 'TD 1', group_based_on: 'Course', custom_group_type: 'TD', course: 'Algèbre' }]);
});

test('une promotion se passe de module, même choisi avant', async () => {
  const { l, form, partis } = await formulaire();
  Object.assign(form, { student_group_name: 'L1', group_based_on: 'Batch', custom_group_type: 'Promotion', course: 'Algèbre' });
  l.submit();
  assert.deepEqual([partis[0].custom_group_type, partis[0].course], ['Promotion', null]);
});

test('en modification : le module se fige avec des membres ; un TD ancien, sans module, se modifie encore', async () => {
  const plein = await formulaire({ initial: { student_group_name: 'TD 1', group_based_on: 'Course', custom_group_type: 'TD', course: 'Analyse', active_count: 3 } });
  assert.deepEqual([plein.lire('moduleFixe'), plein.lire('choix')[0].course], [true, 'Analyse']);
  plein.form.custom_group_type = 'Section'; plein.form.group_based_on = 'Batch'; plein.l.submit();
  assert.equal(plein.partis[0].course, 'Analyse');
  const ancien = await formulaire({ initial: { student_group_name: 'TD 0', group_based_on: 'Activity', custom_group_type: 'TD', active_count: 3 } });
  assert.equal(ancien.lire('complete'), true);
  ancien.form.custom_group_type = 'TP';
  assert.equal(ancien.lire('complete'), false);
});

test('la page lit les modules de la filière à l’ouverture, et crée avec le contexte', async () => {
  const lus = []; const crees = [];
  const { l, lire } = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'structure.js': { listGroupPlans: async (p) => { lus.push(p); return { modules: MODULES }; } },
    'groups.js': { ...(await import('../src/api/groups.js')), listGroupCandidates: async () => [], getGroup: async () => null,
      getCohortOverview: async () => ({ groups: [{ name: 'G', student_group_name: 'TD 1', custom_group_type: 'TD', course: 'Algèbre', group_based_on: 'Course', active_count: 2 }], totals_by_type: {} }),
      createGroup: async (v) => { crees.push(v); return { name: 'G2' }; } },
  });
  await calme();
  assert.equal(lire('queueItems')[0].subtitle, '2 membres · TD · Algèbre');
  l.openCreate(); await calme();
  assert.deepEqual([lus, lire('modules')], [[{ program: 'LIS', academic_year: 'A' }], MODULES]);
  await l.submitGroup({ student_group_name: 'TD 2', group_based_on: 'Course', custom_group_type: 'TD', course: 'Algèbre' });
  assert.deepEqual([crees[0].course, crees[0].program, crees[0].academic_year], ['Algèbre', 'LIS', 'A']);
});

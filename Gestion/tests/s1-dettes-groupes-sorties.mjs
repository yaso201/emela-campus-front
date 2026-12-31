// tests/s1-dettes-groupes-sorties.mjs — S1, MANDAT-40, lot 70 : qui a quitté la formation se dit dans son groupe.
// Avant : une personne démissionnaire se lisait « Actif », en vert ; le serveur rendait son statut, l'écran l'ignorait.
//   Exécution : `node --test tests/s1-dettes-groupes-sorties.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/groups.js');

const M = (student, academic_status, academic_status_label, active = 1) => ({ student, student_name: `Nom ${student}`, active, academic_status, academic_status_label });

async function groupe(students, candidats = []) {
  const g = { name: 'G1', student_group_name: 'L1', active_count: students.length, max_strength: 30 };
  const e = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'groups.js': { ...vrai, getCohortOverview: async () => ({ groups: [g], totals_by_type: {} }), getGroup: async () => ({ ...g, students, instructors: [] }), listGroupCandidates: async () => candidats },
  });
  e.l.selectedId.value = 'G1'; await calme();
  return e;
}

test('une sortie se nomme et appelle un geste ; un membre désactivé n’appelle plus rien', async () => {
  const e = await groupe([M('E1', 'ACT', 'Actif'), M('E2', 'DEM', 'Démissionnaire'), M('E3', 'EXC', 'Exclu', 0), M('E4', 'COA', 'Congé académique')]);
  assert.deepEqual(e.lire('members').map((s) => e.l.statutADire(s)), ['', 'Démissionnaire', 'Exclu', 'Congé académique']);
  assert.match(e.lire('partis'), /^Nom E2 \(Démissionnaire\) a quitté la formation/);
});

test('plusieurs sorties : la phrase est au pluriel ; aucune, elle se tait', async () => {
  assert.match((await groupe([M('E1', 'DEM', 'Démissionnaire'), M('E2', 'DIP', 'Diplômé')])).lire('partis'), /^Nom E1 \(Démissionnaire\), Nom E2 \(Diplômé\) ont quitté/);
  assert.equal((await groupe([M('E1', 'ACT', 'Actif'), M('E2', null, null)])).lire('partis'), '');
});

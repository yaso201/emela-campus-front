// S2 — MANDAT-41, lot 39 : les derniers parcours joués à l'écran (groupes, calendrier, clôture, dossier).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/groups.js');

async function groupe(students, candidats) {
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
const C = (student, academic_status) => ({ student, student_name: `Nom ${student}`, academic_status, active: 1 });

test('« Tout cocher » laisse de côté qui a quitté la formation ou la filière ; la ligne reste, et se coche à la main', async () => {
  const e = await groupe([C('M1', 'ACT')], [C('E1', 'ACT'), C('E2', 'DEM'), C('E3', 'COA'), C('E4', 'DIP'), C('E5', null), { ...C('E6', 'REO'), left_for: 'LRC' }]);
  assert.deepEqual(e.lire('addable').map((s) => s.student), ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], 'la liste ne filtre pas (Q-26-2)');
  e.l.toutCocher();
  assert.deepEqual([...e.lire('picked')], ['E1', 'E3', 'E5']);
  assert.equal(e.lire('toutEstCoche'), true);
  e.l.togglePick('E2', true);
  assert.deepEqual(e.lire('selectedStudents').length, 4);
});

test('une liste vide dit sa raison : tout le monde est déjà là, ou personne n’est inscrit', async () => {
  assert.equal((await groupe([C('M1', 'ACT')], [])).lire('rienAPeupler')[0], 'Aucun étudiant à ajouter');
  assert.equal((await groupe([], [])).lire('rienAPeupler')[0], 'Aucun étudiant éligible');
});

test('le rapport d’un ajout dit chaque refus en entier, et ne réserve la colonne du geste qu’à une ligne qui en a un', async () => {
  const motif = 'Effectif maximal atteint (2). Retirez un membre ou augmentez la capacité du groupe.';
  const lines = [{ id: 'A', label: 'Nom A', status: 'ok', detail: 'Ajouté au groupe.' }, { id: 'B', label: 'Nom B', status: 'ko', reason: motif }];
  const e = await jouerEcran('components/BatchReport.vue', {}, { title: 'Peuplement', report: { ok: 1, ko: 1, total: 2, lines }, failuresFirst: true });
  assert.deepEqual(e.lire('orderedLines').map((l) => l.id), ['B', 'A']);
  assert.equal(e.lire('avecReprise'), false);
  const source = readFileSync(new URL('../src/components/BatchReport.vue', import.meta.url), 'utf8');
  const ligne = source.split('\n').find((l) => l.includes("line.status === 'ko' ? 'text-ln-error'"));
  assert.ok(ligne && !ligne.includes('truncate'), 'un motif coupé ne dit pas la raison');
});

test('un candidat réorienté porte sa nouvelle filière dans la liste', async () => {
  const source = readFileSync(new URL('../src/views/GroupsView.vue', import.meta.url), 'utf8');
  assert.match(source, /v-if="s\.left_for"[^>]*Réorienté en « /);
});

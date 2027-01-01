// S2 — MANDAT-41, lot 39 : les derniers parcours joués à l'écran (groupes, calendrier, clôture, dossier).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/groups.js');

async function groupe(students, candidats, autres = [], plus = {}) {
  const g = { name: 'G1', student_group_name: 'L1', active_count: students.length, max_strength: 30, ...plus };
  const e = await jouerEcran('views/GroupsView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), label: Vue.ref('LIS'), load: async () => {} }) },
    'groups.js': { ...vrai, getCohortOverview: async () => ({ groups: [g, ...autres], totals_by_type: {} }), getGroup: async () => ({ ...g, students, instructors: [] }), listGroupCandidates: async () => candidats },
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

test('un transfert propose d’abord les groupes du même module, avec leurs places', async () => {
  const G = (name, course, active_count, max_strength, custom_group_type = 'TD') => ({ name, student_group_name: name, course, active_count, max_strength, custom_group_type });
  const e = await groupe([C('M1', 'ACT')], [], [G('ALG-TD2', 'Algèbre', 2, 2), G('ANA-TD1', 'Analyse', 1, 30), G('ALG-CM', 'Algèbre', 9, 0, 'CM')], { course: 'Algèbre', custom_group_type: 'TD' });
  assert.deepEqual(e.lire('transferTargets').map((l) => [l.titre, l.groupes.map((g) => `${g.name} · ${e.l.placesDe(g)}`)]), [
    ['Même type, même module', ['ALG-TD2 · 2 membres sur 2, plein']],
    ['Autres groupes : l’étudiant perd celui-ci', ['ANA-TD1 · 1 membre sur 30', 'ALG-CM · 9 membres']]]);
});

test('les deux écrans d’un groupe disent ce que fait le serveur : un groupe plein ne reçoit plus personne', () => {
  for (const f of ['views/groupes/GroupForm.vue', 'views/GroupsView.vue']) {
    const gabarit = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').split('<script setup>')[0].replace(/<!--[\s\S]*?-->/g, '');
    assert.doesNotMatch(gabarit, /jamais refusé|ne se refuse pas/, f);
    assert.match(gabarit, /ne reçoit plus personne/, f);
  }
});

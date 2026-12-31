// S1 — MANDAT-40, lot 42 (E-30) : sans semestre au bandeau, le panneau des résultats le demande et n'appelle pas le serveur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computed, ref } from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

test('la lecture attend un semestre, puis part', async () => {
  const appels = [];
  const term = ref('');
  const { lire } = await jouerEcran('views/notes/CohortResultsPanel.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: computed(() => ({ academic_year: '2026-2027', term: term.value || undefined })) }) },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'cohort.js': { listSemesterResults: async (p) => { appels.push(p); return { rows: [{ student: 'E1' }] }; }, computeSemesterResults: async () => ({}) },
    'structure.js': { listPrograms: async () => [{ name: 'P1' }], getProgram: async () => ({ levels: [{ name: 'N1' }] }) },
  });
  await calme();
  assert.equal(lire('sansSemestre'), true);
  assert.deepEqual(appels, []);
  term.value = 'S1';
  await calme();
  assert.equal(lire('sansSemestre'), false);
  assert.ok(appels.length > 0 && appels.every((p) => p.academic_term === 'S1' && p.academic_level === 'N1'));
});

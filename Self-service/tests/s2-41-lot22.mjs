// tests/s2-41-lot22.mjs — S2, MANDAT-41, lot 22 (E-41-18) : à l'accueil, un cours du jour est « En cours », « À venir » ou « Passé » selon l'heure.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { getSessionVisualState } from '../src/utils/planning.js';

const vue = readFileSync(new URL('../src/components/ui/PlanningEntry.vue', import.meta.url), 'utf8');
const ligne = (plus) => ({ title: 'Algèbre', date: '2027-01-12', time: '09:00 – 11:00', from_time: '09:00:00', to_time: '11:00:00', status: 'Planifié', ...plus });
const a = (heure) => new Date(`2027-01-12T${heure}`);

test('une ligne de l’accueil suit l’heure, et un cours annulé reste annulé', () => {
  assert.deepEqual(['08:30:00', '09:30:00', '11:30:00'].map((h) => getSessionVisualState(ligne(), a(h))), ['upcoming', 'current', 'past']);
  assert.equal(getSessionVisualState(ligne({ status: 'Annulé' }), a('08:30:00')), 'cancelled');
});

test('chaque état a sa pastille et sa couleur ; « Passé » ne se dit que du passé', () => {
  for (const e of ['upcoming', 'current', 'cancelled']) assert.match(vue, new RegExp(`state\\.value === '${e}'\\) return \\{`));
  for (const e of ['upcoming', 'current', 'past', 'cancelled']) assert.match(vue, new RegExp(`${e}: 'bg-`));
  assert.match(vue, /'current'\) return \{ status: 'in-review', label: 'En cours' \}/);
});

test('une note se lit à deux décimales, celles du seuil (DEC-358)', async () => {
  const { noteSur20 } = await import('../src/components/results/note.js');
  assert.deepEqual([11.96, 12, 0, null, '', 'x'].map(noteSur20), ['11,96 /20', '12,00 /20', '0,00 /20', '—', '—', '—']);
  for (const f of ['components/results/SemesterBlock.vue', 'components/results/UEBlock.vue', 'components/results/ModulesTable.vue', 'pages/ResultsPage.vue']) {
    assert.doesNotMatch(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), /toFixed/, f);
  }
});

test('les statistiques de l’enseignant jugent au seuil du serveur, jamais à 10', () => {
  const vue = readFileSync(new URL('../src/pages/StatistiquesPage.vue', import.meta.url), 'utf8');
  assert.doesNotMatch(vue, /≥\s*10|toFixed/);
  assert.match(vue, /stats\.value\?\.pass_threshold/);
});

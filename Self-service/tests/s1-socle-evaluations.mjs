// S1 — MANDAT-39, lot 20 (T4-41) : l'enseignant lit les résultats publiés de ses évaluations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireEvaluations, lireQuestion, echelle } from '../src/components/results/evaluationsRecues.js';
import { findStaticRoute, routeAdmits, PROFILES } from '../src/router/routes.js';
import { SIDE_NAV_ITEMS } from '../src/components/layout/navItems.js';

const ligne = (x) => ({ name: 'R1', campaign: 'EVAL-1', course_label: 'Algèbre', group_label: 'L1-A', campaign_type: 'Finale', end_date: '2026-11-09',
  response_count: 6, publication_status: 'Publié', question_text: 'Le cours est clair', question_type: 'Échelle 1-5', category: 'Clarté', mean_score: 4.25,
  distribution: '{"3.0": 2, "5.0": 4}', ...x });

test('une échelle : la moyenne sur son maximum, chaque note, même à zéro', () => {
  const q = lireQuestion(ligne());
  assert.equal(q.moyenne, '4,25 sur 5');
  assert.deepEqual(q.parts.map((p) => [p.libelle, p.nombre]), [['5', 4], ['4', 0], ['3', 2], ['2', 0], ['1', 0]]);
  assert.deepEqual([echelle('Échelle 1-10'), echelle('Echelle 1-5'), echelle('Choix simple')], [10, 5, null]);
});

test('une question à choix : jamais de moyenne, les options par nombre', () => {
  const q = lireQuestion(ligne({ question_type: 'Choix multiple', mean_score: 0, response_count: 8, distribution: { TD: 2, Projet: 6 } }));
  assert.equal(q.moyenne, '');
  assert.equal(q.plusieurs, true);
  assert.deepEqual(q.parts.map((p) => [p.libelle, p.nombre, p.largeur]), [['Projet', 6, 75], ['TD', 2, 25]]);
});

test('les campagnes : la plus récente d’abord ; peu de réponses se dit ; un vide ou un JSON cassé ne casse rien', () => {
  const lus = lireEvaluations([ligne(), ligne({ name: 'R2', campaign: 'EVAL-2', end_date: '2026-12-01', campaign_type: 'Intermédiaire', publication_status: 'Publié avec avertissement' }),
    ligne({ name: 'R3', category: 'Accueil', distribution: '{' })]);
  assert.deepEqual(lus.map((c) => [c.cle, c.moment, c.questions.length]), [['EVAL-2', 'En cours de module', 1], ['EVAL-1', 'En fin de module', 2]]);
  assert.match(lus[0].avertissement, /prudence/);
  assert.equal(lus[1].avertissement, '');
  assert.equal(lus[1].jusquau, '9 novembre 2026');
  assert.equal(lus[1].questions[0].theme, 'Accueil');
  assert.deepEqual(lireEvaluations(null), []);
});

test('la page est au seul enseignant, au menu comme à la route', () => {
  const route = findStaticRoute('/evaluations-recues');
  assert.deepEqual(PROFILES.filter((p) => routeAdmits(route, p)), ['instructor']);
  assert.deepEqual(SIDE_NAV_ITEMS.find((i) => i.to === '/evaluations-recues').profiles, ['instructor']);
});

test('la page dit l’attente, l’échec, le vide', () => {
  const page = readFileSync(new URL('../src/pages/EvaluationsRecuesPage.vue', import.meta.url), 'utf8');
  assert.match(page, /teaching_eval\.eval_core\.api\.results\.get_instructor_results/);
  for (const etat of ['BlockSkeleton', 'BlockError', 'EmptyState', ':retry=']) assert.ok(page.includes(etat), etat);
});

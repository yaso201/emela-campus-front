// S1 — MANDAT-40, lot 27 : l'étudiant relit ses avertissements et son contrat de remédiation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireSuivi } from '../src/components/dossier/suiviPedagogique.js';

const ligne = (x) => ({ name: 'PRECO-1', academic_term: '2026-2027 (S1)', status: 'Ouverte', details: 'Texte', ...x });

test('un avertissement clos reste au dossier : la page ne le dit jamais terminé', () => {
  const [a] = lireSuivi([ligne({ kind: 'Avertissement solennel', status: 'Clôturée', closed_on: '2027-02-01' })]);
  assert.deepEqual([a.titre, a.ton, a.termine, a.contenu], ['Avertissement solennel', 'avertissement', null, 'Texte']);
});

test('le contrat : objectifs, accompagnement, constat, puis sa fin', () => {
  const [c] = lireSuivi([ligne({ kind: 'Contrat de remédiation', objectives: 'Valider UE1', support_plan: 'Tutorat', finding: 'Partiellement atteints', status: 'Clôturée', closed_on: '2027-07-10' })]);
  assert.deepEqual([c.objectifs, c.accompagnement, c.constat, c.termine], ['Valider UE1', 'Tutorat', 'Objectifs atteints en partie', '2027-07-10']);
});

test('la réorientation recommandée est dite un conseil ; objectifs et constat n’y paraissent pas', () => {
  const [r] = lireSuivi([ligne({ kind: 'Recommandation de réorientation', objectives: 'x', finding: 'Atteints' })]);
  assert.match(r.note, /conseil/);
  assert.deepEqual([r.objectifs, r.constat, r.termine], ['', '', null]);
});

test('le signalement au jury et un type inconnu ne sont pas montrés ; une lecture vide non plus', () => {
  assert.deepEqual(lireSuivi([ligne({ kind: 'Signalement au jury' }), ligne({ kind: 'Autre' })]), []);
  assert.deepEqual(lireSuivi(null), []);
});

test('la page des documents porte la section, avec la lecture du serveur', () => {
  assert.match(readFileSync('src/pages/DocumentsPage.vue', 'utf8'), /<SuiviPedagogique \/>/);
  assert.match(readFileSync('src/components/dossier/SuiviPedagogique.vue', 'utf8'), /early_warning\.get_my_preconisations/);
});

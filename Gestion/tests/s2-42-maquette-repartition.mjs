// S2 — MANDAT-42, lot 29 (E-42-27 ; A-42-64 à A-42-66) : lignes J1-4 et J2-3 de la recette.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filtrerArbre } from '../src/views/structure/filtreArbre.js';

const vue = (n) => readFileSync(new URL(`../src/views/${n}`, import.meta.url), 'utf8');
const ARBRE = [
  { id: 'S1', level: 1, label: '2024-2025 (LIS-S1)' },
  { id: 'TC-S1-02', level: 2, parent: 'S1', label: 'TC-S1-02 Algorithmique & Programmation Python' },
  { id: 'm1', level: 3, parent: 'TC-S1-02', code: 'TC-S1-02a', label: 'Algorithmique fondamentale' },
  { id: 'm2', level: 3, parent: 'TC-S1-02', code: 'TC-S1-02b', label: 'Programmation Python appliquée' },
  { id: 'S2', level: 1, label: '2024-2025 (LIS-S2)' },
  { id: 'LIS-S2-02', level: 2, parent: 'S2', label: 'LIS-S2-02 Bases de données avancées' },
];
const ids = (q) => filtrerArbre(ARBRE, q).map((n) => n.id);

test('un module trouvé garde son unité et son semestre, pas ses voisins', () => {
  assert.deepEqual(ids('s1-02A'), ['S1', 'TC-S1-02', 'm1']);
});

test('une unité trouvée garde ses modules ; accents et casse sans effet', () => {
  assert.deepEqual(ids('algorithmique & prog'), ['S1', 'TC-S1-02', 'm1', 'm2']);
  assert.deepEqual(ids('DONNEES'), ['S2', 'LIS-S2-02']);
});

test('sans texte, l’arbre est rendu tel quel ; sans résultat, il est vide', () => {
  assert.equal(filtrerArbre(ARBRE, '  '), ARBRE);
  assert.deepEqual(ids('introuvable'), []);
});

test('la maquette écoute la case, et dit quand rien ne répond', () => {
  const src = vue('StructureView.vue');
  assert.match(src, /@filter="filtre = \$event"/);
  assert.match(src, /filtrerArbre\(allNodes\.value, filtre\.value\)/);
  assert.match(src, /rienTrouve \? 'Aucun résultat'/);
});

test('les crédits se comparent au plafond du semestre de l’unité, jamais à la somme de l’année', () => {
  const src = vue('StructureView.vue');
  assert.match(src, /allNodes\.value\.find\(\(n\) => n\.id === selectedUe\.value\?\.parent\)/);
  assert.doesNotMatch(src, /credits\(d\.ects\)/);
});

test('une répartition sans module prêt dit ce qui manque, et y mène', () => {
  const src = vue('RepartitionView.vue');
  assert.match(src, /aucunModulePret \? 'Aucun module n’est prêt à être réparti\./);
  assert.match(src, /v-if="aucunModulePret" :to="\{ name: 'group-plans' \}"/);
});

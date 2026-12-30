// S1 — MANDAT-40, lot 25 (T4-26, T4-28) : l'étudiant signe et dépose, le tuteur signe.
//   Exécution : `node --test tests/s1-stage.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';
import { SIDE_NAV_ITEMS, navItemsFor } from '../src/components/layout/navItems.js';
import { findStaticRoute, routeAdmits } from '../src/router/routes.js';
import { ATTENTES, attente, lireClos, numeroAdmis, refusDuRapport } from '../src/components/stage/stage.js';

const lire = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const balises = (p) => parse(lire(p)).descriptor.template.ast.children.flatMap(function plat(n) {
  return [n, ...(n.children || []).flatMap(plat)];
}).filter((n) => n.tag);
const dir = (n, nom, arg) => n.props.find((p) => p.name === nom && (!arg || p.arg?.content === arg))?.exp?.content;

test('chaque statut vivant dit ce qu’on attend ; un statut clos, rien', () => {
  for (const statut of ['Fiche soumise', 'Convention générée', 'Convention signée étudiant', 'Convention signée tuteur entreprise',
    'En cours', 'Rapport déposé', 'Soutenance planifiée']) assert.ok(attente(statut)?.label, statut);
  for (const statut of ['Refusé', 'Annulé', 'Noté', undefined]) assert.equal(attente(statut), null);
  assert.equal(ATTENTES['Convention signée étudiant'].route, undefined, 'l’étudiant a déjà signé : la page l’appelait encore à le faire');
});

test('le rapport : un PDF de 20 Mo au plus', () => {
  const f = (name, size = 10) => ({ name, size });
  assert.equal(refusDuRapport(f('Rapport.PDF')), '');
  assert.equal(refusDuRapport(f('r.pdf', 20 * 1024 * 1024)), '');
  assert.match(refusDuRapport(f('r.pdf', 20 * 1024 * 1024 + 1)), /20 Mo/);
  assert.match(refusDuRapport(f('r.docx')), /PDF/);
  assert.match(refusDuRapport(null), /Choisissez/);
});

test('le numéro du tuteur : la règle du serveur', () => {
  for (const n of ['+2290197000066', '+22997000066']) assert.ok(numeroAdmis(n), n);
  for (const n of ['+2290297000066', '+33612345678', '0197000066', '+229 0197000066', '']) assert.ok(!numeroAdmis(n), n);
});

test('le stage clos se dit : noté, plafonné, invalidé, refusé, annulé', () => {
  const c = (o) => lireClos({ company_name: 'BN', ...o });
  assert.equal(c({ status: 'Noté', final_grade: 14.5, grade_cap_applied: 'Aucun' }).detail, 'Note : 14,5 sur 20.');
  assert.match(c({ status: 'Noté', final_grade: 10, grade_cap_applied: '10/20' }).detail, /plafonnée à 10\/20/);
  assert.match(c({ status: 'Noté', final_grade: 0, grade_cap_applied: 'Invalidé' }).titre, /invalidé/);
  assert.match(c({ status: 'Refusé', reason: 'Complet' }).detail, /Complet/);
  assert.match(c({ status: 'Annulé', reason: '' }).titre, /annulé/);
  assert.equal(lireClos(null), null);
});

test('la page porte le geste que le serveur nomme, et ne renvoie plus à elle-même', () => {
  const page = balises('pages/InternshipPage.vue');
  const geste = page.find((n) => n.tag === 'GesteEtudiant');
  assert.equal(dir(geste, 'if'), 'internship.my_act');
  assert.equal(dir(geste, 'on', 'fait'), 'loadInternship');
  assert.ok(!page.some((n) => /nextAction\.route/.test(dir(n, 'bind', 'on-action') || '')), 'un bouton « Accéder » renvoyait à la page déjà ouverte');
  for (const a of Object.values(ATTENTES)) assert.notEqual(a.aide, '/internship');
  const formes = balises('components/stage/GesteEtudiant.vue').filter((n) => n.tag === 'form');
  assert.deepEqual(formes.map((n) => dir(n, 'if') || dir(n, 'else-if')), ["stage.my_act === 'sign'", "stage.my_act === 'report'"]);
  assert.deepEqual(balises('components/stage/GesteEtudiant.vue').filter((n) => n.tag === 'button').map((n) => dir(n, 'bind', 'disabled')),
    ['envoi || !lu || !nom.trim()', 'envoi || !fichier']);
});

test('« Stages suivis » est à l’enseignant, et à lui seul', () => {
  const route = findStaticRoute('/stages-suivis');
  for (const p of ['student', 'dossier', 'director', 'employee', 'generic', 'candidate']) {
    assert.ok(!routeAdmits(route, p), p);
    assert.ok(!navItemsFor(SIDE_NAV_ITEMS, p).some((i) => i.to === '/stages-suivis'), p);
  }
  assert.ok(navItemsFor(SIDE_NAV_ITEMS, 'instructor').some((i) => i.to === '/stages-suivis'));
  assert.equal(dir(balises('components/stage/StagesSuivis.vue').find((n) => dir(n, 'if') === "s.my_act === 'sign'"), 'if'), "s.my_act === 'sign'");
});

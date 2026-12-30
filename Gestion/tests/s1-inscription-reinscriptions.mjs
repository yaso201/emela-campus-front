// tests/s1-inscription-reinscriptions.mjs — S1, MANDAT-40, lot 15 (T4-03) : l'onglet des réinscriptions, joué contre un petit
// serveur qui garde ce qu'on lui envoie. L'écran ne dit « inscrit » que de ce que sa relecture confirme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');

const ligne = (key, plus = {}) => ({ kind: 'deliberation', key, student: key, student_name: 'Étudiant ' + key, program: 'LIS', program_label: 'Licence IS',
  deliberation: 'DEL-1', decision: 'APD', academic_status_label: 'Actif', current_level: 'LIS-L1', suggested_level: 'LIS-L2', level_note: '', blocked_reason: null, year_decided: true, ...plus });

async function onglet(items, { refuse = [], garde = true, reoriented = [] } = {}) {
  const partis = [];
  let attendus = [...items];
  let reo = [...reoriented];
  const params = Vue.ref({ academic_year: '2027-2028' });
  const acte = (nom, qui) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse.includes(qui(p))) throw new Error('Refusé : ' + qui(p));
    if (garde) attendus = attendus.filter((x) => x.key !== qui(p));
    return { name: 'PE-' + qui(p), created: true };
  };
  const e = await jouerEcran('views/inscriptions/ReinscriptionPanel.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params }) },
    'groups.js': {
      listReenrollments: async (p) => structuredClone({ ...p, previous_year: '2026-2027', year_closed: false, terms: ['S1'],
        levels: { LIS: [{ name: 'LIS-L1', level_name: 'Licence 1' }, { name: 'LIS-L2', level_name: 'Licence 2' }] }, items: attendus, reoriented: reo }),
      reenrollFromLeave: acte('conge', (p) => p.leave_request),
      reenrollFromDeliberation: acte('passage', (p) => p.student),
      activateReorientedStudent: async (p) => { partis.push(['rentree', p]); if (garde) reo = reo.filter((x) => x.key !== p.reorientation); return { changed: true }; },
    },
  });
  await calme();
  return { ...e, partis, params };
}

test('le niveau proposé se pose, et chaque fondement joue son acte', async () => {
  const e = await onglet([ligne('A'), ligne('COA-1', { kind: 'leave', student: 'B', suggested_level: 'LIS-L1' })]);
  await e.l.lancer(e.lire('items'));
  assert.deepEqual(e.partis, [
    ['passage', { student: 'A', deliberation: 'DEL-1', academic_year: '2027-2028', academic_term: null, academic_level: 'LIS-L2' }],
    ['conge', { leave_request: 'COA-1', academic_year: '2027-2028', academic_term: null, academic_level: 'LIS-L1' }]]);
  assert.deepEqual([e.lire('fait').report.ok, e.lire('fait').report.ko, e.lire('items').length], [2, 0, 0]);
});

test('un refus n’arrête pas les autres et se dit sur sa ligne', async () => {
  const e = await onglet([ligne('A'), ligne('B')], { refuse: ['A'] });
  e.l.cocherTout(true);
  await e.l.lancer(e.lire('choisis'));
  const { report } = e.lire('fait');
  assert.deepEqual([report.ok, report.ko], [1, 1]);
  assert.equal(report.lines[0].reason, 'Refusé : A');
  assert.deepEqual(e.lire('items').map((x) => x.key), ['A']);
});

test('un succès que la relecture dément se dit en échec', async () => {
  const e = await onglet([ligne('A')], { garde: false });
  await e.l.lancer(e.lire('items'));
  assert.match(e.lire('fait').report.lines[0].reason, /l’attend encore/);
});

test('sans niveau, ou bloqué, un étudiant ne se coche pas ; le lot est borné', async () => {
  const e = await onglet([ligne('A', { suggested_level: null }), ligne('B', { blocked_reason: 'Suspendu.' }),
    ...Array.from({ length: 30 }, (_, i) => ligne('C' + i))]);
  e.l.cocherTout(true);
  assert.equal(e.lire('choisis').length, 25);
  assert.ok(e.lire('choisis').every((x) => x.key.startsWith('C')));
});

test('une autre année repart sans les choix de la précédente', async () => {
  const e = await onglet([ligne('A')]);
  e.l.niveau['deliberation:A'] = 'LIS-L1';
  e.params.value = { academic_year: '2028-2029' };
  await calme();
  assert.equal(e.l.niveau['deliberation:A'], 'LIS-L2');
});

test('la rentrée d’un réorienté se constate, et se relit', async () => {
  const r = { key: 'REO-1', student: 'R', student_name: 'Rita', target_label: 'Licence IS' };
  const ok = await onglet([], { reoriented: [r] });
  await ok.l.constater(r);
  assert.deepEqual([ok.partis[0], ok.lire('fait').ok], [['rentree', { reorientation: 'REO-1' }], true]);
  const muet = await onglet([], { reoriented: [r], garde: false });
  await muet.l.constater(r);
  assert.equal(muet.lire('fait').ok, false);
});

test('l’onglet est à la scolarité seule', () => {
  const vue = readFileSync(path.join(racine, 'views/EnrollmentView.vue'), 'utf8');
  assert.match(vue, /can\('write:groups'\) \? \[\{ key: 'reinscriptions'/);
});

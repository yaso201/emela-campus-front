// S2 — MANDAT-41, lot 34 : deux évaluations d'un même module se distinguent, et une campagne née trop tard le dit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/views/pilotage/campagnes.js';
import * as M from '../src/api/mock/pilotage.js';

const QM = ['Quality Manager'];
const base = { name: 'E1', course_name: 'Réseau', student_group: 'LIS-TD1', academic_term: '2026-2027 (S1)', campaign_type: 'Finale', status: 'Ouverte', end_date: '2027-01-10', evaluation_scope: 'Module' };

test('le module entier, l’enseignement de quelqu’un, ou rien quand le module n’a qu’une évaluation', () => {
  assert.match(C.enLigne({ ...base, instructor_name: null }).subtitle, /^le module entier · LIS-TD1 · en fin de module/);
  assert.match(C.enLigne({ ...base, evaluation_scope: 'Enseignant', instructor_name: 'Rosine H.' }).subtitle, /^Rosine H\. · LIS-TD1/);
  assert.match(C.enLigne({ ...base, instructor_name: 'Rosine H.' }).subtitle, /^LIS-TD1 · /);
  assert.equal(C.sousTitre({ ...base, evaluation_scope: 'Enseignant', instructor_name: 'Rosine H.' }), 'Rosine H. · LIS-TD1 · 2026-2027 (S1)');
});

test('les évaluations d’un même module, dans la liste, ne se lisent plus pareilles', () => {
  const lignes = M.listCampaigns({}, QM).campaigns.filter((c) => c.course_name === 'Sécurité des réseaux').map((c) => C.enLigne(c).subtitle);
  assert.equal(lignes.length, 2);
  assert.equal(new Set(lignes.map((l) => l.replace(/\d+ réponses? sur \d+/, ''))).size, 2);
});

test('une campagne dont les dates sont passées ne promet pas de s’ouvrir', () => {
  const tardive = { ...base, status: 'Planifiée', start_date: '2026-09-11', end_date: '2026-09-14' };
  assert.equal(C.enLigne(tardive).due, 'dates passées');
  assert.doesNotMatch(C.effet('Ouverte', tardive), /sans attendre/);
  assert.equal(C.datesPassees({ ...tardive, end_date: '2027-01-10' }, '2027-01-10'), false, 'le dernier jour compte encore');
  assert.equal(C.datesPassees({ ...tardive, status: 'Ouverte' }, '2027-01-10'), false);
});

test('sa fiche dit quoi faire à qui peut agir, et seulement le constat aux autres', () => {
  assert.equal(C.troptard({ acts: [{ status: 'Ouverte' }] }), 'Elle ne s’ouvrira pas seule. Ouvrez-la avec un nouveau dernier jour, ou annulez-la.');
  assert.equal(C.troptard({ acts: [] }), 'Elle ne s’ouvrira pas seule.');
  const fiche = readFileSync(new URL('../src/views/pilotage/CampagnePanneau.vue', import.meta.url), 'utf8');
  assert.match(fiche, /v-else-if="datesPassees\(fiche\)"[^>]*:text="troptard\(fiche\)"/);
});

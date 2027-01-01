// S2 — MANDAT-41, lot 45 : la décision dont un reliquat découle a été remplacée par un autre jury (recours, Art. 53). L'enregistrement ne la propose
// plus ; le reliquat déjà enregistré le dit, et se retire pour ce motif.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const fiche = await import('../src/composables/useFiche.js');
const REMPLACE = { deliberation: 'D2', decision: 'APD', date: '2027-01-12' };
const ligne = (x) => ({ name: 'RLQ-1', student: 'E1', student_name: 'Bio Fictif', ue_label: 'Fondements', course_ue: 'F-01', academic_year: '2026-2027', route: 'Condition',
  jury_decision: 'PCO', jury_decision_label: 'Passage conditionnel (Art. 33.4)', status: 'Prescrit', status_label: 'Prescrit', deadline: '2027-09-01', ects_credits: 18, ue_average: 10,
  available_acts: [], blocked_acts: [], module_grades: [], replaced_by: null, ...x });
const candidat = (x) => ({ student: 'E2', student_name: 'Codjo Fictif', jury_decision: 'PCO', jury_decision_label: 'Passage conditionnel (Art. 33.4)', annual_average: 10, thresholds: [], debts: [], ...x });

async function page({ items = [], candidats = [], replaced = [], jury = '' } = {}) {
  const e = await jouerEcran('views/ReliquatsView.vue', { 'useSession.js': { useSession: () => ({ can: () => true }) }, 'useFiche.js': { ...fiche, lienDirect: () => (jury ? { jury } : {}) },
    'reliquats.js': { listDebts: async () => ({ items, count: items.length, counts: {} }), listDebtDeliberations: async () => ({ items: [{ name: 'D1', program: 'LIC', program_label: 'Licence', to_record: 0 }] }),
      listDebtCandidates: async () => ({ items: candidats, replaced, default_deadlines: { Condition: '2027-09-01' }, deadline_source: '' }) } });
  await calme(); await calme();
  return { ...e, vu: await texteRendu('views/ReliquatsView.vue', e.l) };
}

test('l’enregistrement nomme l’étudiant dont la décision est remplacée, au lieu de proposer sa dette', async () => {
  const replaced = [{ student: 'E1', student_name: 'Bio Fictif', ...REMPLACE }];
  const { vu } = await page({ jury: 'D1', replaced, candidats: [candidat()] });
  assert.match(vu, /Bio Fictif\s*: rien à enregistrer, un autre jury a décidé depuis \(Admission de plein droit, jury du 12 janvier 2027\)/);
  assert.match(vu, /Codjo Fictif/);
  const seul = (await page({ jury: 'D1', replaced })).vu;
  assert.match(seul, /rien à enregistrer/);
  assert.doesNotMatch(seul, /n’a prononcé ni passage/, 'ce jury en avait prononcé un');
  assert.match((await page({ jury: 'D1' })).vu, /n’a prononcé ni passage/);
});

test('le reliquat dit que sa décision est remplacée, et ce qu’il reste à faire', async () => {
  const { l } = await page({ items: [ligne()] });
  assert.equal(l.direRemplacee(ligne({ replaced_by: REMPLACE })), 'Un autre jury a décidé depuis : Admission de plein droit, jury du 12 janvier 2027. Si ce reliquat n’a plus lieu d’être, la scolarité retire la prescription.');
  assert.match(l.direRemplacee(ligne({ status: 'Résultat saisi', replaced_by: REMPLACE })), /À vérifier avant de valider le résultat\.$/);
  const source = readFileSync(new URL('../src/views/ReliquatsView.vue', import.meta.url), 'utf8');
  assert.match(source, /<StateBanner v-if="r\.replaced_by"[^>]+:text="direRemplacee\(r\)"/);
  assert.match(source, /value: 'remplacee', label: 'Décision remplacée par un autre jury'/);
});

// S2 — MANDAT-41, lot 32 : la démission et l'abandon, vus par la direction des études : des faits lisibles, et ce qu'attend le dossier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const faits = async (detail, labels = {}) => texteRendu('views/dossiers/FactsPanel.vue', (await jouerEcran('views/dossiers/FactsPanel.vue', {}, { detail, labels })).l);
const actes = async (props) => {
  const { l } = await jouerEcran('views/dossiers/ActsPanel.vue', { 'dossiers.js': {} }, { available: [], blocked: [], waitingRoles: [], waitingNote: '', busy: false, choices: {}, ...props });
  return { l, lu: () => texteRendu('views/dossiers/ActsPanel.vue', { ...l, available: [], blocked: [], ...props }) };
};

test('les relevés figés au constat se lisent en phrases, jamais en JSON', async () => {
  const semaine = { start_date: '2027-09-01', end_date: '2027-09-07', total_sessions: 4, present_count: 1, absent_count: 3, leave_count: 0 };
  const lu = await faits({ snapshot_attendance: JSON.stringify({ as_of: '2027-09-07', term: { ...semaine, total_sessions: 12, leave_count: 2, absent_count: 9 }, weekly: [{}, {}, {}, semaine] }),
    snapshot_evaluations: JSON.stringify({ as_of: '2027-09-07', integrated_grade_lines_in_term: 0, note: 'limite' }) });
  assert.match(lu, /Semestre, au 07\/09\/2027 : 12 séances relevées : 1 présence, 9 absences non justifiées, 2 absences justifiées/);
  assert.match(lu, /Du 01\/09\/2027 au 07\/09\/2027 : 4 séances relevées/);
  assert.match(lu, /Au 07\/09\/2027 : aucune note enregistrée sur le semestre/);
  assert.doesNotMatch(lu, /as_of|\{/);
});

test('sans relevé, la page le dit ; un texte écrit à la main passe tel quel', async () => {
  assert.match(await faits({ snapshot_attendance: '{"as_of": "2027-09-07", "term": {}, "weekly": [{}, {}]}' }), /aucune séance relevée Les quatre dernières semaines : aucune séance relevée/);
  assert.match(await faits({ snapshot_attendance: 'Assiduité : 12 absences' }), /Assiduité : 12 absences/);
  assert.match(await faits({ snapshot_evaluations: '{}' }), /Aucun relevé/);
});

test('une personne se lit par son nom, sans son adresse ; le canal se lit en français', async () => {
  const lu = await faits({ registered_by: 'de@exemple.invalid', deposit_channel: 'Self-service' }, { registered_by: 'Essai DE' });
  assert.match(lu, /Enregistrée par Essai DE/);
  assert.doesNotMatch(lu, /@|Self-service/);
});

test('sans acte pour un rôle, le panneau dit ce que le dossier attend', async () => {
  assert.match(await (await actes({ waitingNote: 'L’étudiant peut se rétracter jusqu’au 28/09/2027 inclus.' })).lu(), /se rétracter jusqu’au 28\/09\/2027/);
  assert.match(await (await actes({})).lu(), /n’attend plus aucun acte/);
  assert.match(readFileSync(new URL('../src/views/DossiersView.vue', import.meta.url), 'utf8'), /:waiting-note="detailOf\.waiting_note \|\| ''"/);
});

test('le motif que l’étudiant reçoit est annoncé avant d’être écrit', async () => {
  for (const act of ['refuseResignation', 'pronounceAbandonment', 'dismissAbandonment']) {
    const acte = { act, outcomes: null, requires_reason: true };
    const { l, lu } = await actes({ available: [acte] });
    l.start(acte);
    assert.match(await lu(), /Motif obligatoire \(l’étudiant le reçoit\)/, act);
  }
});

test('le semestre d’un constat se choisit dans l’année du bandeau', () => {
  const vue = readFileSync(new URL('../src/views/DossiersView.vue', import.meta.url), 'utf8');
  assert.match(vue, /<OpenDossierForm v-if="openForm" :terms="yearTerms \|\| \[\]"/);
});

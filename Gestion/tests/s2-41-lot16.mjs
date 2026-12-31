// tests/s2-41-lot16.mjs — S2, MANDAT-41, lot 16 : le calendrier et le planning se parlent ; le réorienté encore dans son ancien groupe se dit.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { jouerEcran, texteRendu, calme } = await import('./s1-structure-ecran.mjs');
const attendre = async () => { await new Promise((r) => setTimeout(r, 15)); await calme(); };

async function saisie(holiday) {
  const e = await jouerEcran('views/planning/SessionChecks.vue', { 'planning.js': {
    checkScheduleConflicts: async () => ({ conflicts: {}, has_conflicts: false, holiday }), getInstructorDayLoad: async () => null, getModulePlanningSummary: async () => null,
  } }, { seance: { student_group: 'G1', instructor: '', room: '', schedule_date: '2026-11-01', from_time: '10:00', to_time: '12:00', course: '', custom_session_type: 'CM', avant: null }, delai: 1 });
  await attendre();
  return e;
}

test('une séance posée un jour férié le dit, sans rien bloquer ; un jour ordinaire ne dit rien', async () => {
  const fete = await saisie('Toussaint');
  assert.deepEqual(fete.lire('faits').map((f) => f.text), ['Le 01/11/2026 est férié : Toussaint.']);
  assert.deepEqual(fete.lire('verdict'), { bloque: '', supplement: '' });
  for (const rien of [null, undefined]) assert.deepEqual((await saisie(rien)).lire('faits'), []);
});

async function calendrier(rendu) {
  const e = await jouerEcran('views/CalendarView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'charpente.js': { getAcademicCalendar: async () => ({ current_academic_year: '2026-2027', years: [{ name: '2026-2027', year_start_date: '2026-09-01', year_end_date: '2027-08-31', is_current: true, closed: false, terms: [], holidays: [] }] }),
      addHoliday: async () => { if (rendu instanceof Error) throw rendu; return rendu; }, createAcademicYear: async () => ({}), createAcademicTerm: async () => ({}), removeHoliday: async () => ({}), setCurrentAcademicYear: async () => ({}) },
    'structure.js': { updateAcademicYear: async () => ({}), updateAcademicTerm: async () => ({}) },
  });
  await calme();
  await e.l.submit(async () => { if (rendu instanceof Error) throw rendu; return rendu; }, { holiday_date: '2026-11-02', year: '2026-2027' }, e.l.seancesDuFerie); await calme();
  return e;
}

test('un férié ajouté dit les séances qui restent posées ce jour-là', async () => {
  const deux = await calendrier({ sessions_that_day: 2 });
  assert.match(deux.lire('done'), /enregistrée/);
  assert.equal(deux.lire('ecart'), '2 séances restent posées le lundi 2 nov. 2026. Déplacez-les ou annulez-les au planning si le cours n’a pas lieu.');
  assert.match((await calendrier({ sessions_that_day: 1 })).lire('ecart'), /^Une séance reste posée le lundi 2 nov\. 2026\. Déplacez-la ou annulez-la/);
  assert.equal((await calendrier({ sessions_that_day: 0 })).lire('ecart'), '');
  const refus = await calendrier(new Error('Déjà férié.'));
  assert.deepEqual([refus.lire('ecart'), refus.lire('formError')], ['', 'Déjà férié.']);
});

test('le réorienté encore dans son ancien groupe se propose avec les partis, sous son vrai motif', async () => {
  const e = await jouerEcran('views/groupes/EtudiantsPartis.vue', { 'groups.js': { listDepartedMembers: async () => ({ items: [{ student: 'E9', student_name: 'Amina', status: 'REO', status_label: 'Réorienté en « Réseaux »', since: '2026-09-10', groups: [{ name: 'G1', label: 'L2-GL' }] }] }), removeDepartedStudent: async () => ({}) } });
  await calme();
  assert.match(await texteRendu('views/groupes/EtudiantsPartis.vue', e.l), /partis ou réorientés[\s\S]*Réorienté en « Réseaux » depuis le 10 septembre 2026[\s\S]*Retirer du groupe/);
});

const { sansReferences } = await import('../src/api/references.js');

test('un refus perd les références internes, et rien d’autre', () => {
  for (const [serveur, lu] of [
    ['Le motif de rejet est obligatoire (DEC-294).', 'Le motif de rejet est obligatoire.'],
    ['La personne qui a saisi le résultat (Mme Fictive) ne le valide pas : deux personnes (DEC-370 (2)).', 'La personne qui a saisi le résultat (Mme Fictive) ne le valide pas : deux personnes.'],
    ['DEC-048 — le statut « DEM » ne permet pas de conférer DIP.', 'Le statut « DEM » ne permet pas de conférer DIP.'],
    ['DC-T7-1 — la demande précède la reprise d’au moins 15 jours ouvrables.', 'La demande précède la reprise d’au moins 15 jours ouvrables.'],
    ['Le code de l’UE « LIS-S1-01 » ne change plus : elle porte un usage aval — 3 notes. (DEC-290 — UE)', 'Le code de l’UE « LIS-S1-01 » ne change plus : elle porte un usage aval — 3 notes.'],
    ['La dérogation est OBLIGATOIRE (DEC-292-C4, Art. 9.2 ; le jury reste souverain).', 'La dérogation est OBLIGATOIRE (Art. 9.2, le jury reste souverain).'],
    ['Période disciplinaire ACTIVE (exclusion temporaire, Art. 18.5) : aucune nouvelle inscription (Q2/DEC-334).', 'Période disciplinaire ACTIVE (exclusion temporaire, Art. 18.5) : aucune nouvelle inscription.'],
    ['Un MHC doit bloquer le semestre. Ref: DEC-047.', 'Un MHC doit bloquer le semestre.'],
    ['Résultat gelé : la délibération DELIB-2026-00012 (LRC, L1) est clôturée (D-GEL-SEMESTER-RESULT-01) ; appelez le jury.', 'Résultat gelé : la délibération DELIB-2026-00012 (LRC, L1) est clôturée ; appelez le jury.'],
    ['Pièce ATT-2026-0003 déjà émise le 02/01/2027.', 'Pièce ATT-2026-0003 déjà émise le 02/01/2027.'],
    ['', ''],
  ]) assert.equal(sansReferences(serveur), lu);
});

const { amener } = await import('../src/composables/useSousLesYeux.js');

test('le bandeau né au-dessus de l’écran vient sous les yeux ; visible ou plus bas, il ne fait rien bouger', () => {
  const bandeau = (bottom) => { const e = { vus: [], getBoundingClientRect: () => ({ bottom }), scrollIntoView: (o) => e.vus.push(o) }; return e; };
  for (const [bas, bouge] of [[-240, true], [60, true], [180, false], [1900, false]]) {
    const e = bandeau(bas);
    assert.deepEqual([amener(e), e.vus], [bouge, bouge ? [{ block: 'nearest' }] : []], String(bas));
  }
  assert.equal(amener(null), false);
});

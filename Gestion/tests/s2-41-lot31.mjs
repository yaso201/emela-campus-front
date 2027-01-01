// S2 — MANDAT-41, lot 31 : la diplomation jouée à l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran, calme, texteRendu } from './s1-structure-ecran.mjs';
import { adresseDe, ligneDeFile } from '../src/api/queues.js';

const dossier = (x) => ({ name: 'GRAD-1', student: 'E1', student_name: 'Fictive', program: 'LIC', program_label: 'Licence', presented: true, eligible: true, conditions: [],
  documents: [], jury: { opened: false, members: [] }, available_acts: [], annual_average: 12, ...x });

test('ajourné : l’écran dit la suite du dossier, pas une émission', async () => {
  const e = await jouerEcran('views/GraduationView.vue', { 'graduation.js': { listGraduationDossiers: async () => ({
    items: [dossier({ status: 'Ajourné', decision: 'Ajourné' }), dossier({ name: 'GRAD-2', status: 'Diplômé', decision: 'Diplômé' })], outcomes: [], count: 2, eligible: 2, decided: 2 }) } });
  await calme();
  assert.match(e.lire('hint'), /apporte son complément.*rouvre le dossier/);
  assert.doesNotMatch(e.lire('hint'), /attestation sous 15 jours/);
  e.l.select('GRAD-2');
  await calme();
  assert.match(e.lire('hint'), /attestation sous 15 jours/);
});

test('« À traiter » mène au jury dont les reliquats restent à enregistrer ; un reliquat s’ouvre toujours par son numéro', () => {
  const jury = ligneDeFile({ domain: 'reliquats', doctype: 'Deliberation', name: 'DELIB-9', act: 'enregistrer les reliquats décidés par le jury (1 étudiant)', program: 'LIC' });
  assert.deepEqual(adresseDe(jury), { jury: 'DELIB-9' });
  assert.deepEqual(adresseDe(ligneDeFile({ domain: 'reliquats', doctype: 'UE Debt', name: 'RLQ-1', act: 'valider' })), { numero: 'RLQ-1' });
});

const fiche = await import('../src/composables/useFiche.js');
const JURYS = [{ name: 'D1', program: 'LIC', program_label: 'Licence', academic_term: '2026-2027 (S1)', to_record: 0 },
  { name: 'D2', program: 'LIC', program_label: 'Licence', academic_term: '2026-2027 (S2)', to_record: 1 }, { name: 'D3', program: 'LIC', program_label: 'Licence', to_record: 2 }];
async function reliquats({ query = {}, peut = () => true } = {}) {
  const lus = [];
  const e = await jouerEcran('views/ReliquatsView.vue', { 'useSession.js': { useSession: () => ({ can: peut }) }, 'useFiche.js': { ...fiche, lienDirect: () => query },
    'reliquats.js': { listDebts: async () => ({ items: [], count: 0, counts: {} }), listDebtDeliberations: async () => ({ items: JURYS }),
      listDebtCandidates: async ({ deliberation }) => { lus.push(deliberation); return { deliberation, items: [], default_deadlines: { Condition: '2027-09-01' }, deadline_source: '' }; } } });
  await calme(); await calme();
  return { ...e, lus, vu: () => texteRendu('views/ReliquatsView.vue', e.l) };
}

test('ouvert depuis « À traiter », l’enregistrement porte sur ce jury ; sinon, sur le premier qui attend', async () => {
  const demande = await reliquats({ query: { jury: 'D3' } });
  assert.deepEqual(demande.lus, ['D3']);
  assert.match(await demande.vu(), /Licence · 2 étudiants à enregistrer/);
  const seul = await reliquats();
  assert.deepEqual(seul.lus, [], 'sans demande, rien ne s’ouvre');
  assert.doesNotMatch(await seul.vu(), /Aucun étudiant n’a d’UE en dette/, 'un jury peut en avoir laissé');
  await seul.l.ouvrirPrescription();
  assert.deepEqual(seul.lus, ['D2']);
});

test('qui n’enregistre pas les reliquats n’ouvre pas leur enregistrement', async () => {
  assert.deepEqual((await reliquats({ query: { jury: 'D3' }, peut: (d) => d !== 'prescribe:debts' })).lus, []);
});

test('une année ouverte devient celle de l’écran, et le bandeau relit les années', async () => {
  const annee = (name, x) => ({ name, year_start_date: name.slice(0, 4) + '-09-01', year_end_date: name.slice(5) + '-08-31', terms: [], holidays: [], ...x });
  const items = [annee('2026-2027', { is_current: true })];
  let relus = 0;
  const e = await jouerEcran('views/CalendarView.vue', { 'useSession.js': { useSession: () => ({ can: () => true }) }, 'useAcademicContext.js': { useAcademicContext: () => ({ relire: async () => { relus += 1; } }) },
    'charpente.js': { getAcademicCalendar: async () => ({ years: [...items], current_academic_year: '2026-2027' }), createAcademicYear: async (p) => { items.unshift(annee(p.academic_year_name)); return {}; } } });
  await calme();
  assert.equal(e.lire('selectedId'), '2026-2027');
  assert.equal(relus, 0, 'la lecture d’ouverture ne relit pas le bandeau');
  await e.l.ouvrirAnnee({ academic_year_name: '2027-2028', year_start_date: '2027-09-01', year_end_date: '2028-08-31' });
  await calme();
  assert.equal(e.lire('selectedId'), '2027-2028', '« Ajouter un semestre » visait l’ancienne année');
  assert.match(e.lire('done'), /2027-2028 est ouverte/);
  assert.equal(relus, 1);
});

test('le bandeau relu garde le choix fait et montre l’année neuve ; une lecture en échec ne le vide pas', async () => {
  globalThis.location = { search: '', href: 'http://gestion.test/' };
  globalThis.history = { replaceState() {} };
  const { academicContext: CONTEXT } = await import('../src/api/mock/fixtures.js');
  const { useAcademicContext } = await import('../src/composables/useAcademicContext.js');
  const c = useAcademicContext();
  await c.load();
  const lues = () => c.years.value.map((y) => y.id);
  const avant = lues();
  const annee = c.params.value.academic_year;
  c.setTerm('T-2');
  CONTEXT.years = [{ id: 'AY-2027', label: '2027-2028' }, ...CONTEXT.years];
  await c.relire();
  assert.deepEqual([lues(), c.params.value], [['AY-2027', ...avant], { academic_year: annee, term: 'T-2' }]);
  globalThis.location.search = '?simulate=error';
  await c.relire();
  globalThis.location.search = '';
  assert.deepEqual([lues().length, c.params.value.term], [avant.length + 1, 'T-2']);
});

test('les réinscriptions disent la décision du jury en toutes lettres', async () => {
  const ligne = { kind: 'deliberation', key: 'E1', student: 'E1', student_name: 'Fictive', program: 'LIC', program_label: 'Licence', decision: 'PRE', deliberation: 'D2',
    academic_term: '2026-2027 (S2)', decided_on: '2027-07-15', year_decided: true, last_year: '2026-2027', current_level: 'L1', suggested_level: 'L2', level_note: '' };
  const e = await jouerEcran('views/inscriptions/ReinscriptionPanel.vue', {});
  assert.equal(e.l.fondement(ligne), 'Jury : Passage avec reliquats');
  assert.equal(e.l.fondement({ ...ligne, decision: null }), 'Jury : sans décision');
  assert.equal(e.l.fondement({ kind: 'leave' }), 'Retour de congé');
});

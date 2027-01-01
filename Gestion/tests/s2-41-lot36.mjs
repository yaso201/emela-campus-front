// tests/s2-41-lot36.mjs — S2, MANDAT-41, lot 36 : le conseil pédagogique et la répartition de service joués à l'écran.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Vue from 'vue';
import * as conseil from '../src/api/council.js';
import * as service from '../src/api/service.js';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const net = (t) => t.replaceAll('&#39;', "'");
const session = { useSession: () => ({ can: () => true }) };
const SUJET = { student: 'E-1', student_name: 'Ama Fictive', criteria_snapshot: '11 séances', presence: 'present', notes: 'Venue avec un parent.', preconisation_list: [] };
const SEANCE = (v) => ({ name: 'CPS-1', academic_term: 'T', date: '2031-01-20', status: 'Tenue', agenda: [{ ...SUJET, preconisations: 0 }], subject: SUJET, ...v });
async function seance(lue, sessions = [{ name: 'CPS-1', session_date: '2031-01-20', status: 'Tenue' }]) {
  const envois = []; const lues = [];
  const e = await jouerEcran('views/CouncilSessionView.vue', { 'useSession.js': session,
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }) }) },
    'council.js': { ...conseil, getCouncilSession: async (p) => { lues.push(p.name); return { ...lue, sessions }; }, addCouncilPreconisation: async (p) => { envois.push(p); } } });
  await calme();
  return { ...e, envois, lues, texte: async () => net(await texteRendu('views/CouncilSessionView.vue', e.l)) };
}

test('une préconisation se rend depuis la séance, et s’y rattache', async () => {
  const e = await seance(SEANCE());
  assert.match(await e.texte(), /Observation : Venue avec un parent\. .*Ajouter une préconisation…/);
  await e.l.preconiser({ student: 'E-1', kind: 'Contrat de remédiation', details: 'd' });
  assert.deepEqual(e.envois, [{ student: 'E-1', kind: 'Contrat de remédiation', details: 'd', academic_term: 'T', source_session: 'CPS-1' }]);
  assert.equal(e.lire('fait'), 'Ama Fictive : préconisation « Contrat de remédiation » rattachée à cette séance.');
  assert.deepEqual(e.lues, [undefined, 'CPS-1'], 'la séance est relue après l’acte');
});

test('avant le jour de la séance, aucune préconisation ne s’ajoute', async () => {
  assert.doesNotMatch(await (await seance(SEANCE({ status: 'Brouillon' }))).texte(), /Ajouter une préconisation/);
  assert.doesNotMatch(await (await seance(SEANCE({ status: 'Convoquée', can_close: false }))).texte(), /Ajouter une préconisation/);
  assert.match(await (await seance(SEANCE({ status: 'Convoquée', can_close: true }))).texte(), /Ajouter une préconisation/);
});

test('plusieurs séances dans le semestre : chacune s’ouvre', async () => {
  const e = await seance(SEANCE(), [{ name: 'CPS-2', session_date: '2031-02-20', status: 'Brouillon' }, { name: 'CPS-1', session_date: '2031-01-20', status: 'Tenue' }]);
  await e.l.ouvrirSeance('CPS-2');
  assert.deepEqual(e.lues, [undefined, 'CPS-2']);
});

test('le formulaire : l’étudiant se choisit par son nom, et le contrat demande ses objectifs', async () => {
  const e = await jouerEcran('views/council/PreconisationForm.vue', {}, {});
  const vu = async () => net(await texteRendu('views/council/PreconisationForm.vue', { ...e.l, sujet: null, seance: '', error: '', busy: false }));
  assert.doesNotMatch(await vu(), /EDU-STU|identifiant/i);
  e.l.choisi.value = { student: 'E-1', student_name: 'Ama Fictive' };
  Object.assign(e.l.form, { kind: 'Contrat de remédiation', details: 'd' });
  assert.equal(e.lire('complete'), false);
  Object.assign(e.l.form, { objectives: 'o', support_plan: 's' });
  assert.equal(e.lire('complete'), true);
  e.l.form.kind = 'Signalement au jury';
  assert.match(await vu(), /Ama Fictive E-1 .*l’étudiant ne le voit pas/);
});

/* ── La répartition ─────────────────────────────────────────────────────────────────────────────────────────── */
const LIGNE = (v) => ({ name: 'SRV-1', instructor: 'I-1', instructor_name: 'Kofi Fictif', course: 'Algo', activity_type: 'TD', student_group: 'TD1-A', hours: 20,
  validation_status: 'Brouillon', academic_year: 'B', program: 'LIS', ...v });
async function repartition(lines) {
  const e = await jouerEcran('views/RepartitionView.vue', { 'useSession.js': session,
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'B', term: 'T' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), load: async () => {} }) },
    'service.js': { ...service, getServicePlan: async () => service.adaptPlan({ program: 'LIS', academic_year: 'B', lines, missing: [], teachers: [] }), getServiceCoverage: async () => ({ modules: [] }) } });
  await calme();
  return net(await texteRendu('views/RepartitionView.vue', e.l));
}

test('le motif du renvoi se lit une fois par module, sous ses lignes', async () => {
  const texte = await repartition([LIGNE({ return_reason: 'Reprise complète : les groupes.' }), LIGNE({ name: 'SRV-2', activity_type: 'CM', return_reason: 'Reprise complète : les groupes.' })]);
  assert.equal(texte.match(/Renvoyé par la direction des études : Reprise complète : les groupes\./g).length, 1);
  assert.doesNotMatch(await repartition([LIGNE()]), /Renvoyé par la direction/);
});

test('une ligne reprise avec le groupe de l’année d’avant se signale', async () => {
  const texte = await repartition([LIGNE({ group_year: 'A' }), LIGNE({ name: 'SRV-2', activity_type: 'CM', student_group: null })]);
  assert.match(texte, /Le planning de B ne proposera pas leur enseignant\./);
  assert.match(texte, /TD1-A groupe de A 20 h/);
  assert.doesNotMatch(await repartition([LIGNE()]), /groupe de A|ne proposera pas/);
});

test('une proposition d’une autre année se dit, et l’écran y mène', async () => {
  const rien = service.adaptProposals([], [LIGNE({ academic_year: 'C' }), LIGNE({ academic_year: 'C' }), LIGNE({ academic_year: 'B' })], 'B');
  assert.deepEqual(rien, { items: [], autres_annees: [{ year: 'C', count: 2 }] });
  assert.match(service.adaptProposals([LIGNE()]).items[0].subtitle, /^1 ligne · 20 h/);
  const choisies = [];
  const e = await jouerEcran('views/RepartitionValidationView.vue', { 'useSession.js': session,
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'B' }), setYear: (y) => choisies.push(y) }) },
    'service.js': { ...service, listServiceProposals: async () => rien } });
  await calme();
  assert.match(net(await texteRendu('views/RepartitionValidationView.vue', e.l)), /C : 2 lignes proposées Passer à C/);
});

test('le rapport d’un acte nomme la ligne et dit la cause d’un échec', () => {
  const r = service.batchToReport({ total: 2, succeeded_count: 1, failed_count: 1, succeeded: [{ line: 'SRV-1', label: 'Algo · TD · Kofi Fictif' }], failed: [{ line: 'SRV-2', label: 'Algo · CM', message: 'Sans enseignant.' }] }, { labelKey: 'label' });
  assert.deepEqual(r.lines.map((l) => [l.id, l.label, l.reason]), [['SRV-1', 'Algo · TD · Kofi Fictif', undefined], ['SRV-2', 'Algo · CM', 'Sans enseignant.']]);
});

test('aucun code interne à l’écran de la couverture ; sans enseignant, le bilan ne charge rien', async () => {
  const { l } = await jouerEcran('views/TeacherLoadView.vue', { 'useSession.js': session, 'vue-router': { useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({}) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'B' }) }) } });
  assert.equal(Vue.unref(l.subtitle), 'Aucun enseignant choisi');
  const { readFileSync } = await import('node:fs');
  assert.doesNotMatch(readFileSync(new URL('../src/views/repartition/CoveragePanel.vue', import.meta.url), 'utf8').split('<script')[0].replace(/<!--[\s\S]*?-->/g, ''), /F3-PROV/);
});

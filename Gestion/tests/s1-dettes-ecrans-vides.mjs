// S1 — MANDAT-40, lot 50 (E-34, E-31) : un écran vide ou illisible ne « charge » pas pour toujours ; un jury clos se dit clos.
// Vu contre le vrai serveur, sur les données de la boucle : l'accueil de la gestion et le jury du semestre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const session = { useSession: () => ({ can: () => true, user: Vue.ref({}) }) };
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T', program: 'P' }), terms: Vue.ref([]), term: Vue.ref(null), years: Vue.ref([]), year: Vue.ref(null), programs: Vue.ref([]), program: Vue.ref('P') }) };
const route = { useRoute: () => ({ path: '/x', params: { teacher: 'E1' }, query: { deliberation: 'D' } }), useRouter: () => ({ push() {}, replace() {} }) };
const filiere = { useProgramScope: () => ({ program: Vue.ref('P'), options: Vue.ref([]), locked: Vue.ref(true), load: async () => {} }) };
const casse = async () => { throw new Error('panne'); };
const tout = (nom, f) => new Proxy({}, { get: (_, k) => (k === nom ? f : async () => ({})), has: () => true });

for (const [vue, module, fonction, vide, phrase] of [
  ['WorkQueueView', 'queues.js', 'listWorkQueue', { items: [] }, /^Aucun objet/],
  ['CalendarView', 'charpente.js', 'getAcademicCalendar', { years: [] }, /^Aucune année ouverte/],
  ['RolesView', 'roles.js', 'listRoleGrants', { items: [] }, /^Aucune personne dotée/],
  ['TeacherLoadView', 'service.js', 'getTeacherLoad', null, /^Aucun bilan/],
  ['RepartitionView', 'service.js', 'getServicePlan', { groups: [] }, /^Aucun module/],
]) {
  test(vue + ' : vide ou illisible, le sous-titre le dit', async () => {
    const lu = async (f) => { const e = await jouerEcran(`views/${vue}.vue`, { 'useSession.js': session, 'useAcademicContext.js': contexte, 'vue-router': route, 'useProgramScope.js': filiere, [module]: tout(fonction, f) }); await calme(); return e.lire('subtitle'); };
    assert.match(await lu(async () => vide), phrase);
    assert.equal(await lu(casse), 'Lecture impossible');
  });
}

async function jury(status, pv_attachment = null) {
  const api = await import('../src/api/deliberation.js');
  const rang = api.deliberationRowToView({ student: 'E1', student_name: 'Ama K.', decision: null, ue_results: [], cps_history: null, semester_result: { name: 'SR', academic_term: '2026-2027 (S1)', semester_average: 12, unacquired: [] } });
  const { l, lire } = await jouerEcran('views/DeliberationView.vue', { 'useSession.js': session, 'useAcademicContext.js': contexte, 'vue-router': route,
    'deliberation.js': { ...api, listDeliberationRoster: async () => ({ count: 1, items: [rang] }), listDeliberations: async () => ({ items: [] }) },
    'grades.js': { ...await import('../src/api/grades.js'), getDeliberationDashboard: async () => ({ name: 'D', status, pv_attachment, can_close: status === 'En cours', jury: { members: [], missing: [], article: 'Art. 31.3' } }) },
    'structure.js': { listStructureOptions: async () => ({}), getStructureTree: async () => ({ nodes: [] }) } });
  await calme();
  return { sous: lire('subtitle'), vu: await texteRendu('views/DeliberationView.vue', l) };
}
test('un jury clos se dit clos, donne son procès-verbal, et ne propose plus d’acte', async () => {
  const clos = await jury('Clôturée', '/private/files/pv.md');
  assert.match(clos.sous, /^Délibération close/);
  assert.match(clos.vu, /Procès-verbal/);
  assert.doesNotMatch(clos.vu, /Clore la délibération…|Instruire…/);
  const ouvert = await jury('En cours');
  assert.match(ouvert.vu, /Clore la délibération…/);
  assert.match(ouvert.vu, /Instruire…/);
  assert.doesNotMatch(ouvert.vu, /Procès-verbal|Exporter/);
});

// S2 — MANDAT-41, lot 5 (DEC-392) : la page a sa clé de lecture ; clore appartient à la présidence de chaque jury.
test('qui lit le jury trouve l’écran du jury dans la barre ; un autre lecteur, non', async (t) => {
  const avant = globalThis.window;
  globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} };
  t.after(() => { globalThis.window = avant; });
  // Les droits sont ceux de la matrice du serveur : les profils du simulacre portent tous `deliberate`.
  const barre = async (...droits) => {
    const { lire } = await jouerEcran('App.vue', { 'useSession.js': { useSession: () => ({ can: (k) => droits.includes(k), user: Vue.ref({}), person: Vue.ref({}), roles: Vue.ref([]), spaces: Vue.ref([]), open: async () => {}, ready: Vue.ref(true), failure: Vue.ref(null) }) },
      'queues.js': { workQueueCounts: async () => ({ by_domain: {} }) },
      'vue-router': { useRoute: () => ({ path: '/a-traiter', name: 'queue', query: {} }), useRouter: () => ({ push() {}, replace() {} }) } });
    return lire('navGroups').flatMap((g) => g.items.map((i) => i.key));
  };
  assert.ok((await barre('read:deliberation')).includes('deliberation'));
  assert.ok(!(await barre('read:structure', 'read:debts')).includes('deliberation'));
});

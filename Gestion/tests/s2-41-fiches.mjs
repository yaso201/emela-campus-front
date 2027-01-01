// tests/s2-41-fiches.mjs — S2, MANDAT-41, lot 8 : « À traiter » mène au bon objet (D15, D17), et les moyennes ajustées se relisent (D14).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { FILE_DOMAINES, adresseDe } from '../src/api/queues.js';
import { ecart, filtrer } from '../src/views/notes/moyennes.js';

const attendre = () => { let suite; return { p: new Promise((r) => { suite = r; }), suite }; };

/** Le composable, avec l'adresse `?numero=` voulue : ses imports sont résolus par l'outil des écrans. */
async function fiche(numero, liste, lire) {
  const { useFiche } = await import('../src/composables/useFiche.js');
  const { createRouter, createMemoryHistory } = await import('vue-router');
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] });
  await router.push({ path: '/', query: numero ? { numero } : {} });
  let f;
  const app = Vue.createRenderer({ insert() {}, remove() {}, patchProp() {}, createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null }).createApp({ setup() { f = useFiche(liste, lire); return () => null; } });
  app.use(router); app.mount({});
  return f;
}
const A = { name: 'A', etat: 'liste' }, B = { name: 'B', etat: 'liste' };

test('l’objet demandé s’ouvre, relu seul ; ensuite l’adresse ne commande plus', async () => {
  const lus = [];
  const f = await fiche('B', Vue.ref([A, B]), async ({ name }) => { lus.push(name); return { name, etat: 'relu' }; });
  await f.suivre();
  assert.deepEqual([f.choisie.value, f.fiche.value.etat, f.horsListe.value], ['B', 'relu', false]);
  f.choisie.value = 'A';
  await calme();
  await f.suivre();
  assert.deepEqual([f.choisie.value, lus], ['A', ['B', 'A', 'A']], 'la relecture après un acte garde l’objet ouvert');
});

test('hors de la liste, il s’ouvre quand même ; introuvable, on le dit et la liste s’ouvre', async () => {
  const f = await fiche('Z', Vue.ref([A]), async ({ name }) => ({ name, etat: 'relu' }));
  await f.suivre();
  assert.deepEqual([f.fiche.value.name, f.horsListe.value], ['Z', true]);
  const g = await fiche('Z', Vue.ref([A]), async ({ name }) => { if (name === 'Z') throw new Error('Dossier introuvable : Z.'); return A; });
  await g.suivre();
  assert.deepEqual([g.choisie.value, g.introuvable.value], ['A', 'Dossier introuvable : Z.']);
  await g.ouvrir('A');
  assert.equal(g.introuvable.value, '', 'le message part au premier choix');
});

test('une lecture lente ne revient pas par-dessus un autre choix, et un échec garde la ligne de la liste', async () => {
  const lente = attendre();
  const f = await fiche('', Vue.ref([A, B]), ({ name }) => (name === 'A' ? lente.p : Promise.reject(new Error('coupé'))));
  const premier = f.ouvrir('A');
  await f.ouvrir('B');
  lente.suite({ name: 'A', etat: 'relu' });
  await premier;
  assert.deepEqual([f.choisie.value, f.fiche.value, f.introuvable.value], ['B', B, '']);
});

test('chaque domaine de la file porte le numéro de l’objet, sauf ceux dont l’écran n’en ouvre pas un seul', () => {
  const sans = Object.keys(FILE_DOMAINES).filter((domain) => !Object.values(adresseDe({ domain, name: 'X' })).includes('X'));
  assert.deepEqual(sans.filter((k) => k !== 'groupes_departs').sort(), ['justificatifs', 'maquettes', 'service', 'verifications']);
});

test('la file ouvre une demande de modification dans son onglet', async () => {
  const pousses = [];
  const { lire } = await jouerEcran('views/WorkQueueView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true }) }, 'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}) }) },
    'vue-router': { useRouter: () => ({ push: (r) => pousses.push(r) }) }, 'queues.js': { FILE_DOMAINES, adresseDe, listWorkQueue: async () => ({ items: [] }) } });
  lire('openDomain')({ domain: 'modifications_note', name: 'GMR-1' });
  lire('openDomain')({ domain: 'reliquats', name: 'UED-1' });
  assert.deepEqual(pousses, [{ path: '/notes', query: { onglet: 'demandes', numero: 'GMR-1' } }, { path: '/notes/reliquats', query: { numero: 'UED-1' } }]);
});

const LIGNE = { parent: 'UER-1', course: 'C1', module_code: 'INF101', course_name: 'Réseaux', student: 'E26', student_name: 'Awa Dossou', academic_term: 'S1',
  proposed_average: 9.75, module_average: 10, adjustment_reason: 'Copie relue', validated_by_name: 'Paul Zinsou', validated_at: '2027-02-09 10:00:00' };

test('l’écart entre le calcul et la moyenne validée', () => {
  assert.equal(ecart(LIGNE), '+0,25');
  assert.equal(ecart({ ...LIGNE, module_average: 9.5 }), '−0,25');
  assert.deepEqual([ecart({ ...LIGNE, proposed_average: null }), ecart({ ...LIGNE, module_average: 9.75 })], ['', '']);
  assert.equal(filtrer([LIGNE], 'reseaux awa').length, 1, 'sans accent, dans le désordre');
  assert.equal(filtrer([LIGNE], 'chimie').length, 0);
});

test('les moyennes ajustées : qui, quoi, pourquoi', async () => {
  const appels = [];
  const { l } = await jouerEcran('views/notes/MoyennesAjustees.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'grades.js': { listAdjustedModuleAverages: async (p) => { appels.push(p); return [LIGNE, { ...LIGNE, parent: 'UER-2', proposed_average: null }]; } } });
  await calme();
  assert.deepEqual(appels, [{ academic_year: '2026-2027' }]);
  const vu = (await texteRendu('views/notes/MoyennesAjustees.vue', l)).replace(/\s+/g, ' ');
  for (const dit of ['2 moyennes ajustées', 'Awa Dossou', 'Copie relue', '+0,25', 'Incomplète', '9 février 2027', 'Paul Zinsou']) assert.ok(vu.includes(dit), dit);
});

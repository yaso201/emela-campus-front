// S2 — MANDAT-41, lot 44 : un second jury. Le premier a clos sans juger tout le monde, ou l'étudiant a fait un recours (Art. 53) : l'écran dit ce qui est
// déjà jugé, et n'attend que les autres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { dejaJuge } from '../src/views/notes/decisions.js';
import { deliberationRowToView } from '../src/api/deliberation.js';

const ANCIENNE = { deliberation: 'DELIB-1', decision: 'PCO', date: '2027-01-12' };
const ligne = (x) => deliberationRowToView({ student: 'E1', student_name: 'Ama Fictive', decision: null, attendance_exceeded: 0, attendance: {}, ...x });
const JUGEE = ligne({ earlier_decision: ANCIENNE });
const LAISSEE = ligne({ student: 'E2', student_name: 'Bio Fictif', earlier_decision: null });
const JURY = { members: [{ seat: 'Président', user: 'dir', person: 'R. Fictif' }], missing: [], article: 'Art. 31.3', president: { user: 'dir', person: 'R. Fictif' }, representative: null, presides: true };
const DASH = { name: 'DELIB-2', program: 'LIC', program_label: 'Licence', status: 'En cours', jury: JURY, can_close: true, minutes: null, session: {} };

async function tableau(items, status = 'En cours') {
  const e = await jouerEcran('views/DeliberationView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true, person: Vue.ref({ email: 'dir' }) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), terms: Vue.ref([]), term: Vue.ref(null) }) },
    'vue-router': { useRoute: () => ({ path: '/deliberation', query: { deliberation: 'DELIB-2' } }), useRouter: () => ({ push() {}, replace() {} }) },
    'grades.js': { ...await import('../src/api/grades.js'), getDeliberationDashboard: async () => ({ ...DASH, status }) },
    'deliberation.js': { ...await import('../src/api/deliberation.js'), listDeliberationRoster: async () => ({ count: items.length, items }) } });
  await calme();
  return { ...e, vu: await texteRendu('views/DeliberationView.vue', e.l) };
}

test('le tableau dit ce qu’un jury clos a déjà décidé, et ne compte que les autres', async () => {
  const { vu, lire } = await tableau([JUGEE, LAISSEE]);
  assert.match(vu, /Déjà jugé : Passage conditionnel, jury du 12 janvier 2027/);
  assert.match(vu, /Revoir…/);
  assert.match(vu, /Instruire…/);
  assert.equal(lire('sansDecision'), 1);
  assert.equal((await tableau([JUGEE])).lire('missingRoster'), false);
});

test('le second jury clos, les étudiants du premier ne sont pas dits « sans décision »', async () => {
  const { lire } = await tableau([JUGEE, { ...LAISSEE, decision: 'APD', new_academic_status: 'ACT' }], 'Clôturée');
  assert.equal(lire('sansDecision'), 0);
  assert.equal((await tableau([LAISSEE], 'Clôturée')).lire('sansDecision'), 1);
});

test('la clôture ne nomme que les étudiants sans décision, et ne compte que les siennes', async () => {
  const rows = [JUGEE, LAISSEE, ligne({ student: 'E3', student_name: 'Codjo Fictif', decision: 'APD' })];
  const e = await jouerEcran('views/notes/ClotureDeliberation.vue', { 'useSession.js': { useSession: () => ({ person: Vue.ref({ email: 'dir' }) }) }, 'grades.js': {} }, { dash: DASH, rows });
  const vu = await texteRendu('views/notes/ClotureDeliberation.vue', { ...e.l, dash: DASH, rows });
  assert.match(vu, /1 étudiant est sans décision\s*:\s*Bio Fictif/);
  assert.doesNotMatch(vu, /Ama Fictive/);
  assert.match(vu, /ses notes de ce semestre ne se saisissent plus : s’il en manque, attendez-les/);
  assert.equal(e.lire('decides'), 1);
});

test('instruire de nouveau : la fenêtre dit quelle décision sera remplacée', () => {
  assert.equal(dejaJuge(ANCIENNE), 'Passage conditionnel, jury du 12 janvier 2027');
  assert.equal(dejaJuge({ decision: 'APD', date: null }), 'Admission de plein droit');
  // le banc ne rend pas le texte d'un StateBanner : la source tient sa condition (vu à l'écran, L44)
  assert.match(readFileSync(new URL('../src/views/notes/DecisionForm.vue', import.meta.url), 'utf8'), /<StateBanner v-if="row\.earlier_decision"[^>]+dejaJuge\(row\.earlier_decision\)[^>]+remplacera celle-ci à la clôture/);
});

// tests/s2-41-lot6-droits.mjs — S2, MANDAT-41, lot 6 (DEC-394) : le Program Manager décide des demandes (Q-39-16), le Responsable de
// formation lit les réorientations (Q-40-14).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { effetAcceptation } from '../src/views/notes/demande.js';
import { NAV_ITEMS } from '../src/nav.js';

globalThis.location.hash = '';
const session = (...cles) => ({ useSession: () => ({ can: (k) => cles.includes(k) }) });
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '26' }), years: Vue.ref([]), terms: Vue.ref([]), term: Vue.ref(null) }) };

async function notes(...cles) {
  const lus = [];
  const e = await jouerEcran('views/GradeControlView.vue', { 'useSession.js': session(...cles), 'useAcademicContext.js': contexte,
    'grades.js': { listSubmissionsForControl: async (p) => { lus.push(p); return []; } } });
  await calme();
  return { ...e, lus };
}

test('notes : le Program Manager n’a que les demandes, et l’écran ne lit pas les dépôts pour lui', async () => {
  const pm = await notes('decide:grade_changes');
  assert.deepEqual([pm.lire('onglets').map((o) => o.k), pm.lire('onglet'), pm.lus], [['demandes'], 'demandes', []]);
  const em = await notes('control:grades', 'decide:grade_changes');
  assert.deepEqual([em.lire('onglets').length, em.lire('onglet'), em.lus.length], [5, 'controle', 1]);
  const sansDemandes = await notes('control:grades');
  assert.equal(sansDemandes.lire('onglets').some((o) => o.k === 'demandes'), false);
});

test('notes : qui n’a pas l’onglet des moyennes n’y est pas renvoyé', () => {
  assert.match(effetAcceptation({}, false), /la scolarité ajuste ensuite/);
  assert.match(effetAcceptation({}), /onglet « Moyennes de module »/);
});

async function dossiers(...cles) {
  const e = await jouerEcran('views/DossiersView.vue', { 'useSession.js': session(...cles), 'useAcademicContext.js': contexte,
    'dossiers-read.js': { listDossiers: async () => ({ items: [{ name: 'REO-1', kind: 'reorientation', kind_label: 'Réorientation', student_name: 'Awa', status: 'Soumise' }], kinds: ['reorientation'] }), getDossier: async () => null } });
  await calme();
  return { ...e, texte: () => texteRendu('views/DossiersView.vue', e.l) };
}

test('dossiers : le Responsable de formation voit des réorientations, sans filtre ni acte d’ouverture', async () => {
  const rf = await dossiers('read:reorientations');
  assert.equal(rf.lire('reorientationSeule'), true);
  rf.l.selectedId.value = null; await calme();
  const vu = await rf.texte();
  assert.match(vu, /Réorientations/);
  assert.doesNotMatch(vu, /Six procédures|six procédures|Ouvrir un dossier|Toutes/);
  const em = await dossiers('read:dossiers', 'read:reorientations');
  assert.equal(em.lire('reorientationSeule'), false);
  em.l.selectedId.value = null; await calme();
  assert.match(await em.texte(), /six procédures[\s\S]*Toutes/i);
});

test('la barre ouvre « Notes » et « Dossiers » par l’une ou l’autre clé', () => {
  const cle = (k) => { const n = NAV_ITEMS.find((x) => x.key === k); return [n.need, n.ouNeed]; };
  assert.deepEqual([cle('grades'), cle('dossiers')], [['control:grades', 'decide:grade_changes'], ['read:dossiers', 'read:reorientations']]);
});

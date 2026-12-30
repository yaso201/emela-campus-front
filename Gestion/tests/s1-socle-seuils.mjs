// tests/s1-socle-seuils.mjs — S1, MANDAT-39 lot 16 : les revues du seuil de congés, et l'assiduité d'un étudiant.
//   Exécution : `node --test tests/s1-socle-seuils.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';
import * as S from '../src/views/administration/seuil.js';
import * as M from '../src/api/mock/socle-absences.js';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const permis = { useSession: () => ({ can: () => true }) };
const TERME = { id: 'T1', label: 'S1', start: '2031-01-06', end: '2031-05-30' };
const contexte = { useAcademicContext: () => ({ terms: Vue.ref([TERME]), params: Vue.ref({ academic_year: 'A', term: 'T1' }) }) };

test('l’écran est au menu sous la clé de la garde des revues', () => {
  assert.match(src('nav.js'), /view: 'SeuilsView', need: 'decide:absences'/);
  assert.match(src('router.js'), /SeuilsView,/);
});

test('la synthèse se lit en parts, et ses seuils par les phrases du serveur', () => {
  const s = M.getAttendanceSummary({ student: 'ETU-0001' });
  const lignes = Object.fromEntries(S.lignesDeSynthese(s));
  assert.equal(lignes['Absences non justifiées'], '5 (10,4 %)');
  assert.equal(lignes['Toutes les absences'], '26 (54,2 %)');
  const { rules } = M.listThresholdReviews();
  assert.deepEqual(S.seuilsFranchis(s, rules).map((x) => x.slice(0, 6)), ['> 20 %', '> 10 %'], 'le plus grave d’abord');
  assert.deepEqual(S.seuilsFranchis({ alerts: [] }, rules), []);
});

test('le calcul à la main ne part que sur les dates du semestre', () => {
  assert.match(S.manqueAuCalcul(null), /Choisissez le semestre/);
  assert.match(S.manqueAuCalcul({ id: 'T1' }), /dates/);
  assert.equal(S.manqueAuCalcul(TERME), '');
});

test('l’issue du calcul se dit telle que le serveur la rend', () => {
  const dit = (o) => S.resultatDuCalcul({ created: 0, existing: 0, students_checked: 1, reviews: [], ...o }, 'Awa');
  assert.match(dit({ created: 1, reviews: ['R1'] }), /R1 est ouverte/);
  assert.match(dit({ existing: 1, reviews: ['R1'] }), /existe déjà/);
  assert.match(dit({ skipped: 1 }), /sous le seuil/);
  assert.match(dit({ students_checked: 0 }), /Aucune présence/);
});

test('l’assiduité d’un étudiant : lue sur le semestre, puis calculée sur ses dates ; un refus se dit', async () => {
  const joues = []; let refuse = false;
  const { l, lire } = await jouerEcran('views/administration/AssiduiteEtudiant.vue', {
    'socle.js': { getAttendanceSummary: async (p) => { joues.push(p); return M.getAttendanceSummary(p); },
      computeThresholdReviews: async (p) => { joues.push(p); if (refuse) throw new Error('Refusé ici.'); return M.computeThresholdReviews(p); } },
  }, { student: { student: 'ETU-0001', student_name: 'Awa Modèle' }, term: TERME, rules: [] });
  await l.calculer();
  assert.deepEqual(joues.slice(0, 2), [{ student: 'ETU-0001', academic_term: 'T1' }, { student: 'ETU-0001', start_date: TERME.start, end_date: TERME.end }]);
  assert.match(lire('fait'), /ATR-0007 existe déjà/);
  refuse = true; await l.calculer();
  assert.equal(lire('fait'), ''); assert.equal(lire('refus'), 'Refusé ici.');
});

test('décider une revue : le refus reste dans la fenêtre, la pièce ne part qu’une fois, la liste est relue', async () => {
  const demandes = []; let montees = 0; let refuse = true;
  const { l, lire } = await jouerEcran('views/administration/SeuilsView.vue', {
    'useSession.js': permis, 'useAcademicContext.js': contexte, 'client.js': { uploadFile: async () => { montees++; return { file_url: '/private/files/pv.pdf' }; } },
    'socle.js': { listThresholdReviews: async (p) => { demandes.push(p.status); return M.listThresholdReviews(p); },
      decideThresholdReview: async (p) => { assert.equal(p.council_minutes_url, '/private/files/pv.pdf'); if (refuse) throw new Error('Seule une revue ouverte se décide.'); return M.decideThresholdReview(p); } },
  });
  assert.equal(lire('semestre').id, 'T1');
  l.choisie.value = lire('lignes')[0];
  const fichier = { name: 'pv.pdf' };
  await l.decider({ suite: 'Academic Warning', motif: 'Trop de congés', fichier });
  assert.match(lire('formError'), /revue ouverte/); assert.ok(lire('choisie'));
  refuse = false;
  await l.decider({ suite: 'Academic Warning', motif: 'Trop de congés', fichier });
  assert.equal(montees, 1);
  assert.match(lire('fait'), /Avertissement académique/);
  assert.equal(lire('etat'), 'empty');
  l.filtre.value = 'Decided'; await calme();
  assert.equal(lire('lignes').length, 2);
  assert.deepEqual(demandes, ['Open', 'Open', 'Decided']);
});

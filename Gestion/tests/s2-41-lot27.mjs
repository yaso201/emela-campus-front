// S2 — MANDAT-41, lot 27 : sur un stage, la scolarité lit ce qui bloque la convention et qui chaque acte prévient.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { ACTES, attente, SANS_COMPTE } from '../src/views/stages/actes.js';

const stage = (plus = {}) => ({ name: 'STG-1', student: 'ETU-1', student_name: 'Awa Sossa', status: 'Convention signée tuteur entreprise', acts: ['cancel'], company_name: 'Sahel',
  academic_tutor_name: 'Dr Rita Zinsou', tutor_can_sign: true, company_grade: null, link_sent_at: null, monthly_reports: [], ...plus });

test('un tuteur sans compte ne signera jamais : l’attente le dit, et le stage est à traiter', async () => {
  assert.match(attente(stage()).texte, /doit signer, depuis son espace/);
  assert.deepEqual([attente(stage({ tutor_can_sign: false })).texte, attente(stage({ tutor_can_sign: false })).bloque], [SANS_COMPTE, true]);
  const ecran = async (s) => { const e = await jouerEcran('views/StagesView.vue', { 'stages.js': { listInternships: async () => ({ internships: [s], count: 1 }) } }); await calme(); return e; };
  assert.equal((await ecran(stage())).lire('resume'), '1 en cours · rien à traiter');
  const { liaisons, l, lire } = await ecran(stage({ tutor_can_sign: false }));
  assert.equal(lire('resume'), '1 en cours · 1 à traiter');
  assert.match(await texteRendu('views/StagesView.vue', liaisons || l), /Dr Rita Zinsou \(pas de compte actif : ne pourra pas signer\)/);
});

test('avant le tour du tuteur, son compte manquant se voit déjà, sans changer ce qu’on attend', () => {
  const tot = attente(stage({ status: 'Convention générée', tutor_can_sign: false }));
  assert.match(tot.texte, /L’étudiant doit signer/);
  assert.equal(tot.bloque, undefined);
});

test('chaque acte dit qui il prévient : plus de SMS promis, et l’entreprise reste à écrire', () => {
  assert.match(ACTES.schedule_defense.texte(stage()), /L’étudiant et son tuteur académique sont prévenus/);
  assert.doesNotMatch(ACTES.schedule_defense.texte(stage()), /SMS/);
  assert.match(ACTES.cancel.texte(stage()), /L’entreprise, elle, n’est pas prévenue par l’application/);
});

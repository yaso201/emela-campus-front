// S1 — MANDAT-40, lot 26 : la scolarité mène le stage à son terme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import * as actes from '../src/views/stages/actes.js';

const stage = (plus = {}) => ({ name: 'STG-1', student: 'ETU-1', student_name: 'Awa Sossa', status: 'Fiche soumise', acts: ['resend_link', 'cancel'], company_name: 'Sahel',
  company_supervisor_email: 'c@entreprise.test', link_sent_at: '2027-01-01 09:00:00', link_expires_at: '2027-01-11 09:00:00', company_grade: null, ...plus });

test('une note oubliée, illisible ou hors barème n’est pas une note', () => {
  assert.deepEqual(['12,5', '12.5', ' 0 ', 20, '20'].map(actes.lireNote), [12.5, 12.5, 0, 20, 20]);
  for (const s of ['', null, undefined, 'abc', '1,2,3', '-1', '20,5', '1e1', 'NaN']) assert.equal(actes.lireNote(s), null, String(s));
});

test('ce que le stage attend se dit, avec l’âge du lien', () => {
  const avant = new Date('2027-01-05T08:00:00');
  assert.match(actes.attente(stage(), avant).texte, /valable jusqu’au 11 janvier 2027/);
  assert.match(actes.attente(stage(), new Date('2027-01-12T08:00:00')).texte, /échu depuis le 11 janvier/);
  const sout = { status: 'Soutenance planifiée', link_sent_at: null };
  assert.match(actes.attente(stage(sout)).texte, /à demander/);
  assert.match(actes.attente(stage({ ...sout, company_grade: 0 })).texte, /a noté 0 sur 20/);
});

test('le plafond pour absences se dit avant d’enregistrer', () => {
  const a = { weights: { report: 40, oral: 40, company: 20 }, company_grade: 16, internship_grade: 15.6, final_grade: 14, grade_cap_applied: '14/20' };
  assert.match(actes.lireApercu(a), /Plafonnée à 14\/20 pour absences ; elle aurait été 15,6/);
  assert.match(actes.lireApercu({ ...a, grade_cap_applied: 'Invalidé' }), /invalidé/);
  assert.doesNotMatch(actes.lireApercu({ ...a, grade_cap_applied: 'Aucun' }), /absences/);
});

async function formulaire(acte, faux = {}, s = stage()) {
  const partis = [];
  const noter = (nom) => async (p) => { partis.push([nom, p]); return faux[nom] ? faux[nom](p) : {}; };
  const noms = ['cancelInternship', 'finalizeInternshipGrade', 'recordPaperReport', 'requestCompanyEvaluation', 'resendCompanyLink', 'scheduleDefense', 'previewInternshipGrade'];
  const api = Object.fromEntries(noms.map((n) => [n, noter(n)]));
  // `actes.js` appelle le vrai module : ses actes sont rejoués ici sur l'API simulée.
  const joues = { ...actes, ACTES: { ...actes.ACTES, grade: { ...actes.ACTES.grade, jouer: (x, v) => api.finalizeInternshipGrade({ internship_name: x.name, grade_report: actes.lireNote(v.rapport), grade_oral: actes.lireNote(v.oral) }) } } };
  return { ...(await jouerEcran('views/stages/ActeStage.vue', { 'stages.js': api, 'actes.js': joues }, { acte, stage: s })), partis };
}
const apercu = (final_grade) => ({ weights: { report: 40, oral: 40, company: 20 }, company_grade: 16, internship_grade: final_grade, final_grade, grade_cap_applied: 'Aucun' });

test('la note ne part que telle que le serveur vient de la calculer', async () => {
  const { l, lire, partis } = await formulaire('grade', { previewInternshipGrade: async (p) => apercu(p.grade_report), finalizeInternshipGrade: async () => ({ final_grade_capped: 13 }) });
  l.v.rapport = '13';
  await l.calculer(); await l.enregistrer();
  assert.deepEqual([partis, lire('reste')], [[], 'Saisissez deux notes, de 0 à 20.']);
  l.v.oral = '14,5'; await calme();
  await l.enregistrer();
  assert.deepEqual([partis, lire('reste')], [[], 'La note finale se calcule d’abord.']);
  await l.calculer();
  assert.deepEqual([lire('apercu').final_grade, lire('reste')], [13, '']);
  l.v.rapport = '12'; await calme();
  assert.equal(lire('apercu'), null);   // une saisie changée efface le calcul
  await l.calculer(); await l.enregistrer();
  assert.deepEqual(partis.at(-1), ['finalizeInternshipGrade', { internship_name: 'STG-1', grade_report: 12, grade_oral: 14.5 }]);
});

test('un calcul arrivé en retard ne remplace pas la saisie nouvelle', async () => {
  const portes = [];
  const { l, lire } = await formulaire('grade', { previewInternshipGrade: (p) => new Promise((r) => { portes.push(() => r(apercu(p.grade_report))); }) });
  l.v.rapport = '8'; l.v.oral = '10'; await calme();
  const vieux = l.calculer();
  l.v.rapport = '18'; await calme();
  const neuf = l.calculer();
  portes[1](); await neuf; portes[0](); await vieux;
  assert.equal(lire('apercu').final_grade, 18);
});

test('un refus du serveur se lit, le formulaire reste ouvert', async () => {
  const { l, lire } = await formulaire('grade', { previewInternshipGrade: async () => apercu(12), finalizeInternshipGrade: async () => { throw new Error('Aucun module n’est rattaché à l’UE.'); } });
  l.v.rapport = '12'; l.v.oral = '12'; await calme(); await l.calculer(); await l.enregistrer();
  assert.deepEqual([lire('erreur'), lire('occupe')], ['Aucun module n’est rattaché à l’UE.', false]);
});

test('annuler exige un motif, planifier une date', () => {
  const v = { date: '', lieu: '', rapport: '', oral: '', motif: '  ' };
  assert.equal(actes.manque('cancel', v), 'Le motif est obligatoire.');
  assert.equal(actes.manque('schedule_defense', v), 'Choisissez la date.');
  assert.equal(actes.manque('resend_link', v), '');
});

test('la page ouvre sur le stage à traiter, et n’offre que les actes du serveur', async () => {
  const lus = [];
  const vivants = [stage({ name: 'A', status: 'En cours', acts: ['record_report', 'cancel'], link_sent_at: null }), stage({ name: 'B', status: 'Rapport déposé', acts: ['schedule_defense', 'cancel', 'inconnu'], link_sent_at: null })];
  const { l, lire } = await jouerEcran('views/StagesView.vue', { 'stages.js': { listInternships: async (p) => { lus.push(p.closed); return { internships: p.closed ? [] : vivants, count: p.closed ? 0 : 2 }; } } });
  assert.deepEqual([lire('choisi'), lire('actions').map((a) => a.key), lire('resume')], ['B', ['schedule_defense', 'cancel'], '2 en cours · 1 à traiter']);
  await l.choisir('A');
  assert.deepEqual(lire('actions').map((a) => a.key), ['record_report', 'cancel']);
  l.montrer(true); await calme();
  assert.deepEqual([lus, lire('resume')], [[false, true], 'Aucun stage clos']);
});

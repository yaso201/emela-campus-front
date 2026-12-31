// S1 — MANDAT-40, lot 19 (T4-30, T4-31) : les actes de diplomation s'enregistrent depuis l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import { ACTES, COMPOSE, enVigueur, manque, motifDu, prochainDocument } from '../src/views/diplomation/actes.js';
import * as api from '../src/api/graduation.js';

const ISSUES = [{ decision: 'Diplômé', needs_reason: false, needs_deadline: false }, { decision: 'Ajourné', needs_reason: true, needs_deadline: true },
  { decision: 'Non-attribué', needs_reason: true, needs_deadline: false }];
const dossier = (x = {}) => ({ name: 'GRAD-1', status: 'En jury', eligible: true, documents: [], available_acts: ['decide_graduation'], ...x });
const saisie = (x = {}) => ({ rangs: [], manque: 'Siège à pourvoir : Président.', seance: null, bloque: '', decision: '', motif: '', delai: '', ...x });

test('la décision ne part qu’avec ce que le règlement exige', () => {
  const dit = (d, v) => manque('decide_graduation', d, saisie(v), ISSUES);
  assert.match(dit(dossier(), {}), /Choisissez/);
  assert.equal(dit(dossier(), { decision: 'Diplômé' }), '');
  assert.match(dit(dossier({ eligible: false }), { decision: 'Diplômé' }), /motif/, 'l’indulgence se motive');
  assert.match(dit(dossier(), { decision: 'Ajourné', motif: 'x' }), /délai/);
  assert.match(dit(dossier(), { decision: 'Non-attribué', motif: '  ' }), /motif/);
  assert.equal(motifDu(null, dossier()), false);
});

test('le jury : chaque siège tenu ; l’attestation précède le diplôme', () => {
  assert.match(manque('open_graduation_jury', dossier(), saisie(), ISSUES), /Siège/);
  assert.equal(manque('open_graduation_jury', dossier(), saisie({ manque: '' }), ISSUES), '');
  assert.equal(prochainDocument({ documents: [{ registry: null }, {}] }).type, 'attestation_reussite');
  assert.equal(prochainDocument({ documents: [{ registry: 'A-1' }, { registry: null }] }).type, 'diplome');
});

test('chaque acte nommé par le serveur a ses mots et son appel', () => {
  const duServeur = ['present_eligibility', 'open_graduation_jury', 'decide_graduation', 'reopen_after_adjournment',
    'issue_graduation_document', 'award_felicitations', 'attest_national_exam', 'issue_graduation_minutes',
    'revoke_graduation_document']; // S2 — MANDAT-41, lot 6 (Q-40-22)
  assert.deepEqual(Object.keys(ACTES).sort(), [...duServeur].sort());
});

const jouerVue = (dossiers, capacites = {}) => {
  let n = 0;
  return jouerEcran('views/GraduationView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '26' }) }) },
    'graduation.js': { ...api, listGraduationDossiers: async () => { n += 1;
      return { items: dossiers(), count: 260, outcomes: ISSUES, ...capacites }; } },
  }).then((r) => ({ ...r, lectures: () => n }));
};

test('l’écran n’offre que les actes du lecteur, relit après l’acte et choisit le dossier créé', async () => {
  let liste = [dossier({ status: 'Présenté', available_acts: ['open_graduation_jury', 'inconnu'] }), dossier({ name: 'GRAD-2', available_acts: [] })];
  const { l, lire, lectures } = await jouerVue(() => liste);
  assert.deepEqual(lire('actions').map((a) => a.key), ['open_graduation_jury']);
  l.ouvrirActe('open_graduation_jury');
  assert.deepEqual(lire('actions'), [], 'un acte ouvert remplace la barre');
  const avant = lectures();
  await l.fait('Jury ouvert.');
  assert.equal(lectures(), avant + 1);
  assert.deepEqual([lire('acte'), lire('message')], [null, 'Jury ouvert.']);
  l.select('GRAD-2');
  await calme();
  assert.deepEqual([lire('actions').length, lire('message')], [0, '']);
  assert.match(lire('attente'), /jury décide/);
  liste = [dossier({ name: 'GRAD-3' }), ...liste];
  await l.cree({ name: 'GRAD-3', nom: 'Awa' });
  assert.equal(lire('dossier').name, 'GRAD-3');
});

test('un acte refusé garde la saisie et dit le refus ; un délai resté saisi ne part pas avec une autre décision', async () => {
  const envois = [];
  const faux = { decideGraduation: async (p) => { envois.push(p); if (envois.length === 1) throw new Error('Transition refusée.'); return { status: 'Diplômé' }; } };
  const actes = { ACTES: { decide_graduation: { ...ACTES.decide_graduation, jouer: (d, v) => faux.decideGraduation({ name: d.name, ...v }) } }, COMPOSE, enVigueur, manque, motifDu };
  const { l, lire } = await jouerEcran('views/diplomation/ActeDiplomation.vue', { 'actes.js': actes },
    { acte: 'decide_graduation', dossier: dossier(), issues: ISSUES });
  Object.assign(lire('v'), { decision: 'Diplômé', delai: '2027-09-01', motif: 'x' });
  await l.enregistrer();
  assert.equal(lire('erreur'), 'Transition refusée.');
  assert.equal(lire('v').motif, 'x');
  await l.enregistrer();
  assert.deepEqual([envois[1].delai, lire('erreur')], ['', '']);
});

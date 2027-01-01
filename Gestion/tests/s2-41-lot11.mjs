// tests/s2-41-lot11.mjs — S2, MANDAT-41, lot 11 : l'attestation de réussite et le diplôme ont leur forme, leur numéro et leur signataire.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { ACTES, manque } from '../src/views/diplomation/actes.js';
import { ecrire, lister } from '../src/api/mock/diplomation.js';

const source = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const AVANT = { kind: 'Attestation de réussite', type: 'attestation_reussite', due: '15 jours', registry: 'ADOC-1', number: 'AR-2627-S00033', code: 'K7R2M9XA', issued_on: '2027-07-30', specimen: true, document_uuid: 'u 1' };
const DIPLOME = { kind: 'Diplôme', type: 'diplome', due: '3 mois', registry: null };
const dossier = (documents = [AVANT, DIPLOME]) => ({ name: 'GRAD-1', student: 'E1', student_name: 'Afiavi MODÈLE', status: 'Diplômé', status_label: 'Diplômé', program_label: 'Licence', decision: 'Diplômé', conditions: [],
  available_acts: ['issue_graduation_document'], documents, jury: { opened: true, members: [] } });

async function acte(refus = null) {
  const partis = []; const dits = [];
  const actes = { ...(await import('../src/views/diplomation/actes.js')), ACTES: { ...ACTES, issue_graduation_document: { ...ACTES.issue_graduation_document,
    jouer: async (d, v) => { partis.push([d.name, v.signature]); if (refus) throw new Error(refus); return { document_number: 'DL-2627-S00033', specimen: true }; } } } };
  const e = await jouerEcran('views/diplomation/ActeDiplomation.vue', { 'actes.js': actes }, { acte: 'issue_graduation_document', dossier: dossier(), issues: [], onFait: (m) => dits.push(m) });
  return { ...e, partis, dits };
}

test('émettre attend de savoir qui signe, puis part une seule fois avec ce choix', async () => {
  const { l, lire, partis, dits } = await acte();
  assert.equal(lire('reste'), 'Dites qui signe la pièce.');
  await l.enregistrer();
  assert.deepEqual(partis, []);
  const choix = { pret: true, signatory: 'SIG-3', on_behalf_of: 'SIG-1', dit: 'Pour le Directeur et par délégation, le Directeur des études' };
  lire('v').signature = choix;
  assert.equal(lire('reste'), '');
  await Promise.all([l.enregistrer(), l.enregistrer()]);
  assert.deepEqual(partis, [['GRAD-1', choix]]);
  assert.deepEqual(dits, ['Document DL-2627-S00033 émis, en spécimen sans valeur. L’étudiant en est averti.']);
});

test('un refus du serveur se lit et garde le choix', async () => {
  const { l, lire, dits } = await acte('La maquette n’est pas encore validée par la direction.');
  lire('v').signature = { pret: true, signatory: null, on_behalf_of: null, dit: '' };
  await l.enregistrer();
  assert.deepEqual([lire('erreur'), lire('v').signature.pret, dits], ['La maquette n’est pas encore validée par la direction.', true, []]);
});

test('le choix du signataire porte sur la pièce à émettre', () => {
  assert.match(source('views/diplomation/ActeDiplomation.vue'), /<ChoixSignataire v-if="acte === 'issue_graduation_document'"[^>]*:document-type="prochainDocument\(dossier\)\.type"/);
  assert.equal(manque('issue_graduation_document', dossier(), { signature: { pret: false } }, []), 'Dites qui signe la pièce.');
  assert.match(source('api/graduation.js'), /signatory: p\.signatory, on_behalf_of: p\.on_behalf_of/);
});

async function page(documents) {
  const e = await jouerEcran('views/GraduationView.vue', { 'graduation.js': { listGraduationDossiers: async () => ({ items: [dossier(documents)], outcomes: [], count: 1, eligible: 1, decided: 1 }) } });
  await calme();
  return (await texteRendu('views/GraduationView.vue', e.l)).replaceAll('&#39;', "'");
}

test('la page montre le numéro de la pièce, dit le spécimen, et ouvre le PDF de ce qu’on peut lire', async () => {
  const lue = await page();
  assert.match(lue, /AR-2627-S00033/);
  assert.match(lue, /en spécimen sans valeur/);
  assert.match(lue, /Ouvrir le PDF/);
  assert.doesNotMatch(lue, /parchemins|date d'avant sa mise en forme/);
});

test('une pièce d’avant garde son numéro au registre, sans PDF', async () => {
  const lue = await page([{ ...AVANT, number: null, document_uuid: null, specimen: false }, DIPLOME]);
  assert.match(lue, /ADOC-1/);
  assert.match(lue, /date d'avant sa mise en forme/);
  assert.doesNotMatch(lue, /Ouvrir le PDF|spécimen/);
});

test('simulacre : la pièce émise porte son numéro et son signataire ; réémise, un autre numéro', () => {
  const roles = ['Director'];
  const d = lister({}, roles).dossiers.find((x) => x.status === 'Diplômé');
  const un = ecrire.issue_graduation_document({ name: d.name, doc_type: 'diplome', signatory: 'SIG-00003', on_behalf_of: 'SIG-00001' }, roles);
  assert.deepEqual([un.document_number, un.specimen, un.signatory_name], ['DL-2627-S00033', true, 'Bio SPÉCIMEN']);
  ecrire.revoke_graduation_document({ name: d.name, doc_type: 'diplome', reason: 'Nom mal écrit' }, roles);
  assert.notEqual(ecrire.issue_graduation_document({ name: d.name, doc_type: 'diplome', signatory: 'SIG-00001' }, roles).document_number, un.document_number);
});

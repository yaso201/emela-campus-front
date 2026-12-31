// tests/s2-41-signataires.mjs — S2, MANDAT-41, lot 4 (DEC-395) : le Directeur tient la liste des signataires ; qui émet en choisit un, ou une
// délégation, avec celui par défaut déjà posé ; la pièce s'ouvre en PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, texteRendu, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/documents.js');
const { lireChoix, choixParDefaut, saisieDe, valeursDe } = await import('../src/views/documents/signataires.js');
const { lireDocuments, resultatDEmission, resultatDeDelivrance } = await import('../src/views/documents/revocation.js');
const maquette = await import('../src/api/mock/signataires.js');

const DOSSA = { name: 'SIG-1', person_name: 'Dossa', quality: 'Le Directeur' }, AKOUAVI = { name: 'SIG-2', person_name: 'Akouavi', quality: 'La Responsable de la scolarité' },
  BIO = { name: 'SIG-3', person_name: 'Bio', quality: 'Le Directeur des études' };
const OPTIONS = { signatories: [{ ...DOSSA, is_default: false }, { ...AKOUAVI, is_default: true }], default: 'SIG-2', delegates: [BIO], on_behalf_of: [DOSSA, AKOUAVI], specimen: false, issuable: true };

test('le choix posé d’avance : celui par défaut, le seul, ou aucun', () => {
  assert.deepEqual([choixParDefaut(OPTIONS), choixParDefaut({ ...OPTIONS, default: null }), choixParDefaut({ ...OPTIONS, default: null, signatories: [DOSSA] })], ['t:SIG-2', '', 't:SIG-1']);
});

test('ce qui part : le signataire seul, ou le délégué au nom d’une qualité ; jamais l’un sans l’autre', () => {
  assert.deepEqual(lireChoix(OPTIONS, 't:SIG-2', ''), { pret: true, signatory: 'SIG-2', on_behalf_of: null, dit: 'La Responsable de la scolarité, Akouavi' });
  assert.equal(lireChoix(OPTIONS, 'd:SIG-3', '').pret, false);
  assert.deepEqual(lireChoix(OPTIONS, 'd:SIG-3', 'SIG-1'), { pret: true, signatory: 'SIG-3', on_behalf_of: 'SIG-1', dit: 'Pour le Directeur et par délégation, le Directeur des études, Bio' });
  assert.equal(lireChoix({ ...OPTIONS, delegates: [DOSSA] }, 'd:SIG-1', 'SIG-1').pret, false, 'on ne se délègue pas à soi-même');
  assert.equal(lireChoix(OPTIONS, '', '').pret, false);
});

test('sans aucun signataire, seul un spécimen peut sortir', () => {
  const vide = { signatories: [], default: null, delegates: [], on_behalf_of: [], issuable: true };
  assert.deepEqual([lireChoix({ ...vide, specimen: true }, '', '').pret, lireChoix({ ...vide, specimen: false }, '', '').pret], [true, false]);
  // Un délégué sans personne à représenter ne peut pas signer : le spécimen sort sans nom, comme l'écran l'annonce.
  assert.equal(lireChoix({ ...vide, delegates: [BIO], specimen: true }, '', '').pret, true);
});

test('une forme qui attend sa validation : l’écran dit pourquoi, et ne propose ni signataire ni nouvel essai', async () => {
  const e = await choix({ ...OPTIONS, issuable: false, blocked_reason: 'La forme de cette pièce n’est pas encore validée.' });
  const vu = await e.texte();
  assert.match(vu, /pas encore validée/);
  assert.doesNotMatch(vu, /Réessayer|Akouavi/);
  assert.equal(e.partis.at(-1).pret, false);
});

test('une pièce remplacée ne se dit plus valable ; un diplôme sans forme n’offre pas de PDF', () => {
  const ligne = { name: 'AID-1', doc_label: 'Relevé', document_uuid: 'u-1', issue_date: '2026-09-10', verification_code: 'LNM-1', printable: true };
  const [active, remplacee, diplome] = lireDocuments([{ ...ligne, status: 'Active' }, { ...ligne, status: 'Remplacé', revoked_on: '2027-07-28', revocation_reason: 'Relevé définitif' },
    { ...ligne, status: 'Active', printable: false }], 'Awa');
  assert.deepEqual([active.etat, remplacee.etat, remplacee.pill], ['Valable', 'Remplacé', 'echue']);
  assert.match(remplacee.detail, /remplacé le 28 juillet 2027 : Relevé définitif/);
  assert.doesNotMatch(remplacee.detail, /LNM-1/);
  assert.deepEqual([!!active.pdf, diplome.pdf], [true, null]);
});

test('une demande à laquelle une pièce répondait déjà : l’écran dit laquelle, et qui l’a signée', () => {
  const demande = { doc_label: 'Relevé semestriel', student_name: 'Awa' };
  assert.equal(resultatDEmission({ issued_document: 'AID-1', document_number: 'RN-1' }, demande), 'Relevé semestriel de Awa émis, pièce RN-1.');
  assert.match(resultatDEmission({ already_exists: true, document_number: 'RN-1', issue_date: '2026-09-10', signatory_name: 'Bio' }, demande), /RN-1 existait déjà, du 10 septembre 2026, signée par Bio/);
});

async function choix(options, props = {}) {
  const partis = [];
  const e = await jouerEcran('views/documents/ChoixSignataire.vue', { 'documents.js': { getIssuanceOptions: async (p) => { partis.push(p); return typeof options === 'function' ? options(p) : options; } } },
    { documentType: 'releve_annuel', onChoix: (c) => partis.push(c), ...props });
  await calme();
  return { ...e, partis, texte: () => texteRendu('views/documents/ChoixSignataire.vue', { id: 'x', busy: false, ...e.l }) };
}

test('le choix arrive posé ; par délégation, l’écran dit la phrase imprimée', async () => {
  const { l, partis, texte } = await choix(OPTIONS);
  assert.deepEqual(partis[1], { document_type: 'releve_annuel' });
  assert.equal(partis.at(-1).signatory, 'SIG-2');
  assert.match(await texte(), /Sur la pièce : « La Responsable de la scolarité, Akouavi »/);
  l.valeur.value = 'd:SIG-3'; await calme();
  assert.deepEqual([partis.at(-1).pret, l.titulaires.value.length], [false, 2]);
  l.pour.value = 'SIG-1'; await calme();
  assert.deepEqual([partis.at(-1).pret, partis.at(-1).on_behalf_of], [true, 'SIG-1']);
  l.valeur.value = 't:SIG-1'; await calme();
  assert.deepEqual([partis.at(-1).signatory, partis.at(-1).on_behalf_of], ['SIG-1', null]);
});

test('une seule qualité à représenter se pose d’elle-même', async () => {
  const { l, partis } = await choix({ ...OPTIONS, signatories: [], default: null, on_behalf_of: [DOSSA] });
  l.valeur.value = 'd:SIG-3'; await calme();
  assert.deepEqual([partis.at(-1).pret, partis.at(-1).on_behalf_of], [true, 'SIG-1']);
});

test('sans signataire hors essai, l’écran dit qui l’inscrit et rien ne s’émet ; une panne se dit et se relance', async () => {
  const vide = await choix({ signatories: [], default: null, delegates: [], on_behalf_of: [], specimen: false, issuable: true });
  assert.match(await vide.texte(), /Le Directeur l’inscrit dans sa page « Signataires »/);
  assert.equal(vide.partis.at(-1).pret, false);
  let panne = true;
  const e = await choix(() => { if (panne) throw new Error('Service indisponible'); return OPTIONS; });
  assert.match(await e.texte(), /Service indisponible/);
  panne = false; await e.l.lire(); await calme();
  assert.equal(e.partis.at(-1).signatory, 'SIG-2');
});

test('la fiche : « par défaut » entraîne « signe » ; seules les pièces signées partent', () => {
  const types = [{ value: 'releve_annuel', label: 'Relevé' }, { value: 'diplome', label: 'Diplôme' }];
  const f = saisieDe(types, null, '2026-09-10');
  assert.deepEqual([f.valid_from, f.pieces.map((p) => p.signe)], ['2026-09-10', [false, false]]);
  Object.assign(f, { person_name: ' Dossa ', quality: 'Le Directeur' }); Object.assign(f.pieces[1], { signe: true, defaut: true });
  assert.deepEqual(valeursDe(f), { person_name: 'Dossa', quality: 'Le Directeur', valid_from: '2026-09-10', valid_until: null, can_sign_by_delegation: 0, document_types: [{ document_type: 'diplome', is_default: 1 }] });
  const relue = saisieDe(types, { ...DOSSA, valid_from: '2026-01-01', valid_until: null, document_types: [{ document_type: 'diplome', is_default: true }] }, 'x');
  assert.deepEqual(relue.pieces.map((p) => [p.signe, p.defaut]), [[false, false], [true, true]]);
});

async function page({ refus = null, vide = false, panne = false, peut = true } = {}) {
  const partis = [];
  const lu = { can_edit: peut, types: [{ value: 'releve_annuel', label: 'Relevé annuel' }, { value: 'diplome', label: 'Diplôme' }], without_default: ['diplome'], signatories: vide ? [] : [
    { ...AKOUAVI, valid_from: '2026-01-01', valid_until: null, can_sign_by_delegation: false, state: 'actif', signed: 3, document_types: [{ document_type: 'releve_annuel', is_default: true }] },
    { ...DOSSA, valid_from: '2024-01-01', valid_until: '2025-12-31', can_sign_by_delegation: true, state: 'termine', signed: 0, document_types: [] }] };
  const e = await jouerEcran('views/documents/SignatairesView.vue', { 'documents.js': { ...vrai, listSignatories: async () => { if (panne) throw new Error('x'); return lu; },
    saveSignatory: async (p) => { if (refus) throw new Error(refus); partis.push(p); return { name: 'SIG-9' }; } } });
  await calme();
  return { ...e, partis, texte: () => texteRendu('views/documents/SignatairesView.vue', e.l) };
}

test('la liste dit qui signe, quoi, jusqu’à quand, et la pièce qui n’a personne par défaut', async () => {
  const { lire, texte } = await page();
  assert.equal(lire('resume'), '1 personne signe aujourd’hui.');
  assert.match(lire('sansDefaut'), /^Diplôme : la scolarité choisit/);
  const vu = await texte();
  for (const dit of [/Relevé annuel\s*\(par défaut\)/, /depuis le 1er janvier 2026/, /du 1er janvier 2024 au 31 décembre 2025/, /Par délégation/]) assert.match(vu, dit);
});

test('inscrire part une fois et se dit ; un refus laisse la fiche ouverte', async () => {
  const values = { person_name: 'Bio', quality: 'Le Directeur des études', document_types: [] };
  const a = await page();
  a.l.ouvrir(null); await Promise.all([a.l.enregistrer(values), a.l.enregistrer(values)]);
  assert.deepEqual([a.partis, a.lire('ouvert'), a.lire('fait')], [[{ values, name: undefined }], false, 'Bio, le Directeur des études.']);
  const b = await page({ refus: 'déjà le signataire par défaut' });
  b.l.ouvrir(b.lire('lignes')[0]); await b.l.enregistrer(values);
  assert.deepEqual([b.lire('ouvert'), b.lire('refus'), b.lire('fait')], [true, 'déjà le signataire par défaut', '']);
});

test('vide, la page propose d’inscrire ; en panne, elle le dit ; un lecteur ne modifie pas', async () => {
  const vide = await page({ vide: true });
  assert.deepEqual([vide.lire('etat'), vide.lire('lu').can_edit], ['empty', true]);
  assert.match(await vide.texte(), /Inscrire un signataire/);
  assert.equal((await page({ panne: true })).lire('etat'), 'error');
  assert.doesNotMatch(await (await page({ peut: false })).texte(), /Modifier…|Inscrire un signataire/);
});

test('une demande s’émet avec le signataire choisi, sous son numéro', async () => {
  const partis = [];
  const demande = { name: 'DRQ-1', student_name: 'Awa', doc_label: 'Relevé annuel', document_type: 'releve_annuel', academic_year: '2026-2027', status: 'Demandée', issuable: true, programs: [] };
  const e = await jouerEcran('views/DocumentsView.vue', {
    'documents.js': { ...vrai, listDocumentRequests: async () => ({ items: [demande], count: 1, counts: {}, pending: 1 }),
      emitDocument: async (p) => { partis.push(p); return { issued_document: 'AID-1', document_number: 'RA-2627-000001' }; } },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({}) }) }, 'useSession.js': { useSession: () => ({ can: () => true }) } });
  await calme();
  await e.l.act('emettre'); await e.l.emitConfirmed();
  assert.deepEqual([partis, e.lire('confirmingEmit')], [[], true], 'sans signataire, rien ne part');
  e.l.signature.value = { pret: true, signatory: 'SIG-3', on_behalf_of: 'SIG-1' };
  await Promise.all([e.l.emitConfirmed(), e.l.emitConfirmed()]);
  assert.deepEqual([partis, e.lire('confirmingEmit')], [[{ name: 'DRQ-1', signatory: 'SIG-3', on_behalf_of: 'SIG-1' }], false]);
  assert.match(e.lire('done'), /RA-2627-000001/);
});

test('une pièce se lit : son numéro, qui l’a signée, spécimen ou non, et son PDF', () => {
  const [a] = lireDocuments([{ name: 'AID-1', document_number: 'CS-2627-S00001', specimen: true, signatory_name: 'Dossa', issue_date: '2026-09-10', status: 'Active', document_uuid: 'u 1', printable: true, verification_code: 'AB' }], 'Awa');
  assert.match(a.detail, /^CS-2627-S00001, du 10 septembre 2026 · spécimen, sans valeur · signé par Dossa · code AB$/);
  assert.match(a.pdf, /get_document_pdf\?document_uuid=u%201$/);
  assert.match(resultatDeDelivrance({ status: 'already_exists', document_number: 'CS-1', issue_date: '2026-09-10', signatory_name: 'Dossa', verification_code: 'AB' }, 'Awa'), /certificat CS-1.*signé par Dossa/);
});

test('la maquette tient les règles du serveur', () => {
  const lue = maquette.lister(['Director']);
  assert.deepEqual([lue.can_edit, lue.without_default, maquette.lister(['Education Manager']).can_edit], [true, ['supplement_diplome'], false]);
  assert.throws(() => maquette.enregistrer({ values: {} }, ['Education Manager']), /Le Directeur tient la liste/);
  assert.throws(() => maquette.enregistrer({ values: { person_name: 'X', quality: 'Directeur', document_types: [] } }, ['Director']), /avec son article/);
  assert.equal(maquette.choix({ document_type: 'attestation_scolarite' }).on_behalf_of.length, 3, 'une fonction demeure quand la personne part');
});

test('la révocation nomme la pièce par son numéro imprimé, pas par son code interne (lot 12)', async () => {
  const [lue] = lireDocuments([{ name: 'ADOC-1', document_number: 'CS-2627-000001', document_uuid: 'u-1', status: 'Active', document_type: 'x' }], 'Awa');
  for (const [demande, dit] of [[lue.demande, 'Pièce CS-2627-000001 de Awa révoquée.'], [{ ...lue.demande, document_number: null }, 'Pièce ADOC-1 de Awa révoquée.']]) {
    const dits = [], e = await jouerEcran('views/documents/RevocationPiece.vue', { 'documents.js': { revokeDocument: async () => {} } }, { request: demande, relire: async () => {}, onFait: (m) => dits.push(m) });
    e.l.motif.value = 'Erreur de personne';
    await e.l.revoquer();
    assert.deepEqual([dits, e.lire('refus')], [[dit], '']);
  }
});

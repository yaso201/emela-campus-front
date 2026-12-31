// S1 — MANDAT-40, lot 31 (T4-05) : délivrer une attestation de scolarité, lire les documents d'un étudiant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran } from './s1-structure-ecran.mjs';
import { lireDocuments, resultatDeDelivrance } from '../src/views/documents/revocation.js';

const CHOIX = { pret: true, signatory: 'SIG-2', on_behalf_of: null }; // S2 — MANDAT-41, lot 4 : le signataire se choisit avant de délivrer

const piece = { name: 'AID-1', doc_label: 'Certificat de scolarité', academic_year: '2026-2027', issue_date: '2026-09-10', document_uuid: 'u-1',
  verification_code: 'LNM-1', status: 'Active', revocable: true };

test('une pièce valable montre son code ; révoquée, son motif et jamais son code', () => {
  const [a, b] = lireDocuments([piece, { ...piece, status: 'Révoqué', revocable: false, revoked_on: '2026-10-01', revocation_reason: 'Mauvais nom' }], 'Awa');
  assert.deepEqual([a.titre, a.revoquee, a.revocable], ['Certificat de scolarité · 2026-2027', false, true]);
  assert.match(a.detail, /10 septembre 2026 · code LNM-1/);
  assert.match(b.detail, /révoqué le 1er octobre 2026 : Mauvais nom/);
  assert.doesNotMatch(b.detail, /LNM-1/);
  assert.equal(b.revocable, false);
});

test('une attestation déjà délivrée se dit telle, sans annoncer une pièce neuve', () => {
  assert.match(resultatDeDelivrance({ ...piece, status: 'already_exists' }, 'Awa'), /a déjà le certificat AID-1/);
  assert.match(resultatDeDelivrance({ ...piece, status: 'issued' }, 'Awa'), /délivré à Awa/);
});

async function fenetre({ acte, lectures } = {}) {
  const partis = [];
  const e = await jouerEcran('views/documents/DocumentsEtudiant.vue', { 'documents.js': {
    listStudentDocuments: lectures || (async () => (partis.length ? [piece] : [])),
    issueCertificate: async (p) => { if (acte) throw acte; partis.push(p); return { ...piece, status: 'issued' }; },
  } });
  return { ...e, partis };
}

test('délivrer part une fois pour l’étudiant choisi, et la liste se relit', async () => {
  const { l, lire, partis } = await fenetre();
  await l.choisir({ student: 'ETU-1', student_name: 'Awa' });
  assert.deepEqual(lire('lus'), []);
  await l.delivrer();
  assert.deepEqual(partis, [], 'rien ne part sans signataire');
  l.signature.value = CHOIX;
  await Promise.all([l.delivrer(), l.delivrer()]);
  assert.deepEqual([partis, lire('lus').length], [[{ student_id: 'ETU-1', signatory: 'SIG-2', on_behalf_of: null }], 1]);
  assert.match(lire('fait'), /AID-1/);
});

test('un refus se dit ; une lecture en panne se dit et ne passe pas pour « aucun document »', async () => {
  const r = await fenetre({ acte: new Error('Aucune inscription validée') });
  await r.l.choisir({ student: 'ETU-1', student_name: 'Awa' }); r.l.signature.value = CHOIX; await r.l.delivrer();
  assert.deepEqual([r.lire('refus'), r.lire('fait')], ['Aucune inscription validée', '']);
  const p = await fenetre({ lectures: async () => { throw new Error('Service indisponible'); } });
  await p.l.choisir({ student: 'ETU-1', student_name: 'Awa' });
  assert.equal(p.lire('lus'), null);
  assert.match(p.lire('erreur'), /Service indisponible/);
});

test('la réponse du premier étudiant n’écrase pas celle du second', async () => {
  const rendre = {};
  const { l, lire } = await fenetre({ lectures: ({ student_id }) => new Promise((ok) => { rendre[student_id] = ok; }) });
  const un = l.choisir({ student: 'A', student_name: 'A' }), deux = l.choisir({ student: 'B', student_name: 'B' });
  rendre.B([]); await deux; rendre.A([piece]); await un;
  assert.deepEqual(lire('lus'), []);
});

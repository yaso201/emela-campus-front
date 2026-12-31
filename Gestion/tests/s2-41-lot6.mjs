// tests/s2-41-lot6.mjs — S2, MANDAT-41, lot 6 (DEC-394) : le support, les étudiants partis, le quiz du règlement, la révocation.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { ATTENTE, delai, enFile } from '../src/views/support/support.js';
import { aEnvoyer, manqueAuQuiz } from '../src/views/referentiel/obligatoires.js';
import { ACTES, enVigueur, manque, prochainDocument } from '../src/views/diplomation/actes.js';
import { NAV_ITEMS } from '../src/nav.js';
import { PERMISSION_SET } from '../src/permissions.js';

const DEMANDE = { name: 'SREQ-1', subject: 'Attestation', status: 'Nouveau', requester_name: 'Kossi Essai', requester_role: 'Étudiant', service_label: 'Service Scolarité', created: '2026-12-01 09:05:00',
  due_on: '2026-12-03 09:05:00', overdue: true, available_acts: ['take', 'answer', 'transfer'], message: 'Bonjour.', transfer_targets: [{ code: 'FINANCE', label: 'Service Finance' }] };

async function support({ query = {}, refus = null, vide = false, panne = false } = {}) {
  const partis = [];
  let etat = { ...DEMANDE };
  const acte = (nom, suite) => async (p) => { partis.push([nom, p]); if (refus) throw new Error(refus); etat = { ...etat, ...suite }; return {}; };
  const e = await jouerEcran('views/support/SupportView.vue', { 'vue-router': { useRoute: () => ({ query }) }, 'support.js': { ATTENTE, delai, enFile, ...(await import('../src/views/support/support.js')),
    listSupportQueue: async (p) => { partis.push(['liste', p]); if (panne) throw new Error('Lecture refusée.'); return { view: p.view, items: vide ? [] : [etat], limit: 200, services: [{ code: 'SCOLARITE', label: 'Service Scolarité' }], counts: { a_traiter: 1, repondues: 0, finies: 0 } }; },
    getSupportItem: async (p) => { partis.push(['fiche', p]); return etat; }, takeSupportRequest: acte('take', { status: 'En cours', available_acts: ['answer', 'transfer'] }),
    answerSupportRequest: acte('answer', { status: 'Répondu', available_acts: [], response: 'Voici.' }), transferSupportRequest: acte('transfer', { status: 'Transféré' }) } });
  await calme();
  return { ...e, partis, texte: () => texteRendu('views/support/SupportView.vue', e.l) };
}

test('support : la file dit l’échéance annoncée, et une demande sans échéance dit sa réception', () => {
  const [l] = enFile([DEMANDE], true);
  assert.deepEqual([l.subtitle, l.overdue], ['Kossi Essai · Service Scolarité', true]);
  assert.equal(l.due, 'en retard depuis le 3 déc.');
  assert.match(delai(DEMANDE), /réponse attendue depuis le 3 décembre 2026 à 09 h 05/);
  assert.equal(enFile([{ ...DEMANDE, due_on: null }], false)[0].due, 'reçue le 1er déc.');
  const [u] = enFile([{ ...DEMANDE, status: 'Transféré', priority: 'Urgente', taken_by_name: 'Akouavi Essai' }], false);
  assert.deepEqual([u.subtitle, u.statusLabel], ['Urgente · Kossi Essai · prise par Akouavi Essai', 'Transmise']);
});

test('support : « À traiter » mène à la demande ; répondre part une fois et la page relit', async () => {
  const { l, lire, partis, texte } = await support({ query: { numero: 'SREQ-1' } });
  assert.equal(lire('choisie'), 'SREQ-1');
  assert.deepEqual(lire('boutons').map((b) => b.key), ['answer', 'take', 'transfer'], 'l’acte principal vient en premier');
  assert.match(await texte(), /Vous répondez pour : Service Scolarité/);
  l.agir('answer'); l.texte.value = '  Voici.  ';
  await Promise.all([l.envoyer(), l.envoyer()]); await calme();
  assert.deepEqual(partis.filter(([k]) => k === 'answer'), [['answer', { name: 'SREQ-1', response: 'Voici.' }]]);
  assert.deepEqual([lire('acte'), lire('fait'), lire('boutons')], ['', 'Votre réponse est partie à Kossi Essai.', []]);
  assert.equal(partis.at(-1)[0] === 'fiche' || partis.at(-2)[0] === 'fiche', true);
});

test('support : transmettre quitte la fiche ; un refus garde le texte saisi', async () => {
  const a = await support({ query: { numero: 'SREQ-1' } });
  a.l.agir('transfer'); a.l.service.value = 'FINANCE'; a.l.texte.value = 'Une facture.';
  await a.l.envoyer(); await calme();
  assert.deepEqual([a.lire('choisie'), a.lire('fait')], ['', 'La demande est à « Service Finance ».']);
  const b = await support({ query: { numero: 'SREQ-1' }, refus: 'Demande déjà répondue.' });
  b.l.agir('answer'); b.l.texte.value = 'Voici.';
  await b.l.envoyer(); await calme();
  assert.deepEqual([b.lire('refus'), b.lire('texte'), b.lire('acte'), b.lire('fait')], ['Demande déjà répondue.', 'Voici.', 'answer', '']);
});

test('support : un texte commencé ne se perd pas d’un clic ailleurs ; après un refus, la fiche et la file se relisent', async () => {
  const a = await support({ query: { numero: 'SREQ-1' }, refus: 'Cette demande est « Répondu ».' });
  assert.match(await a.texte(), /Kossi Essai[\s\S]*étudiant/);
  a.l.agir('answer'); a.l.texte.value = 'Voici.';
  await a.l.choisir('SREQ-2'); await a.l.montrer('finies');
  assert.deepEqual([a.lire('choisie'), a.lire('vue'), a.lire('texte'), a.lire('lead')], ['SREQ-1', 'a_traiter', 'Voici.', 'Votre texte n’est pas parti.']);
  const avant = a.partis.length;
  await a.l.envoyer(); await calme();
  assert.deepEqual(a.partis.slice(avant).map(([k]) => k), ['answer', 'liste', 'fiche']);
  assert.deepEqual([a.lire('texte'), a.lire('lead')], ['Voici.', 'Refusé.']);
  a.l.vider(); await a.l.montrer('finies');
  assert.equal(a.lire('vue'), 'finies');
});

test('support : une file vide et une panne ne se disent pas pareil', async () => {
  assert.equal((await support({ vide: true })).lire('etat'), 'empty');
  assert.equal((await support({ panne: true })).lire('etat'), 'error');
});

test('partis : le retrait se confirme, part une fois, nomme les groupes, et la page relit les siens', async () => {
  let items = [{ student: 'E1', student_name: 'Rachad', status_label: 'Démissionnaire', since: '2026-09-02', groups: [{ name: 'G1', label: 'L2-GL' }, { name: 'G2', label: 'TD 1' }] }];
  const partis = []; const relus = [];
  const e = await jouerEcran('views/groupes/EtudiantsPartis.vue', { 'groups.js': { listDepartedMembers: async () => ({ items }),
    removeDepartedStudent: async (p) => { partis.push(p); items = []; return { student_name: 'Rachad', removed: ['L2-GL', 'TD 1'] }; } } }, { onRetire: () => relus.push(1) });
  await calme();
  assert.match(await texteRendu('views/groupes/EtudiantsPartis.vue', e.l), /Démissionnaire depuis le 2 septembre 2026[\s\S]*Retirer de ses 2 groupes/);
  e.l.cible.value = 'E1';
  await Promise.all([e.l.retirer({ student: 'E1' }), e.l.retirer({ student: 'E1' })]); await calme();
  assert.deepEqual([partis, relus, e.lire('fait'), e.lire('partis')], [[{ student: 'E1' }], [1], 'Rachad ne compte plus dans L2-GL, TD 1.', []]);
});

test('partis : un refus se dit sous l’étudiant ; une panne se dit et se relance ; sans parti, rien ne s’affiche', async () => {
  let panne = true;
  const e = await jouerEcran('views/groupes/EtudiantsPartis.vue', { 'groups.js': { listDepartedMembers: async () => { if (panne) throw new Error('Service indisponible'); return { items: [] }; },
    removeDepartedStudent: async () => { throw new Error('Déjà retiré.'); } } });
  await calme();
  assert.equal(e.lire('erreur'), 'Service indisponible');
  panne = false; await e.l.lire(); await calme();
  assert.deepEqual([e.lire('erreur'), e.lire('partis')], ['', []]);
  await e.l.retirer({ student: 'E1' });
  assert.deepEqual([e.lire('refus'), e.lire('fait')], ['Déjà retiré.', '']);
});

const Q = { question_text: 'Combien de crédits compte un semestre ?', choices: ['20', '30', '45', '60'], correct: 'B', section: ' Art. 12 ' };
test('quiz : ce qui manque se nomme, question par question ; ce qui part est propre', () => {
  assert.equal(manqueAuQuiz([Q]), '');
  assert.match(manqueAuQuiz([Q, { ...Q, question_text: 'Court' }]), /^Question 2 : écrivez l’énoncé/);
  assert.match(manqueAuQuiz([{ ...Q, choices: ['a', '', 'c', 'd'] }]), /quatre réponses/);
  assert.match(manqueAuQuiz([{ ...Q, choices: ['a', ' A ', 'c', 'd'] }]), /identiques/);
  assert.match(manqueAuQuiz([{ ...Q, correct: '' }]), /bonne réponse/);
  assert.deepEqual(aEnvoyer([{ ...Q, cle: 4, name: 'QUIZ-1' }]), [{ ...Q, name: 'QUIZ-1', section: 'Art. 12' }]);
});

test('quiz : l’écriture s’ouvre à deux questions, part avec la version lue ; un refus garde la saisie', async () => {
  const partis = []; const dits = []; let refus = null;
  const e = await jouerEcran('views/referentiel/QuizDuReglement.vue', { 'referentiel.js': { saveMandatoryDocumentQuiz: async (p) => { partis.push(p); if (refus) throw new Error(refus); return { questions: p.questions }; } } },
    { document: 'REG-1', version: 'v1', questions: [{ name: 'QUIZ-1', ...Q }], minimum: 2, maximum: 30, modifiable: true, onGarde: (p) => dits.push(p) });
  e.l.ouvrir();
  assert.equal(e.lire('brouillon').length, 2);
  assert.match(e.lire('reste'), /^Question 2/);
  Object.assign(e.lire('brouillon')[1], { question_text: 'Que vaut une UE validée ?', choices: ['1', '2', '3', '4'], correct: 'A' });
  refus = 'Modifié ailleurs.'; await e.l.garder();
  assert.deepEqual([e.lire('refus'), e.lire('ouvert'), dits], ['Modifié ailleurs.', true, []]);
  refus = null; await e.l.garder();
  assert.deepEqual([partis[1].name, partis[1].modified, partis[1].questions.length, e.lire('ouvert'), dits], ['REG-1', 'v1', 2, false, ['Le quiz compte 2 questions.']]);
});

test('quiz : une question écrite se retire en deux clics ; un quiz court se garde et dit ce qu’il lui manque ; la page sait qu’il est ouvert', async () => {
  const vus = [];
  const e = await jouerEcran('views/referentiel/QuizDuReglement.vue', {}, { document: 'REG-1', questions: [{ name: 'QUIZ-1', ...Q }], minimum: 2, maximum: 30, modifiable: true, onOuvert: (o) => vus.push(o) });
  e.l.ouvrir();
  const [ecrite, vide] = e.lire('brouillon');
  e.l.retirer(vide, 1);
  assert.equal(e.lire('brouillon').length, 1, 'une question vide part tout de suite');
  assert.deepEqual([e.lire('reste'), e.lire('manquePourPublier')], ['', 'Il manquera une question pour publier ce document.']);
  e.l.retirer(ecrite, 0);
  assert.equal(e.lire('brouillon').length, 1, 'le premier clic demande confirmation');
  e.l.retirer(ecrite, 0);
  assert.deepEqual([e.lire('brouillon').length, e.lire('manquePourPublier')], [0, 'Il manquera 2 questions pour publier ce document.']);
  e.l.ouvert.value = false;
  assert.deepEqual(vus, [true, false]);
});

test('documents obligatoires : le quiz ouvert retient le changement de document', async () => {
  const documents = ['REG-1', 'REG-2'].map((name) => ({ name, title: name, version: 'V1', status: 'Brouillon', validation_type: 'Lecture+Quiz+Signature', active_questions: 2, can_edit: true, acts: ['Proposé'], validations: 0 }));
  const e = await jouerEcran('views/referentiel/ObligatoiresView.vue', { 'referentiel.js': { listMandatoryDocuments: async () => ({ can_create: true, documents }),
    getMandatoryDocument: async (p) => ({ name: p.name, content: '', questions: [], questions_min: 2, questions_max: 30, modified: 'v1' }) } });
  await calme();
  e.l.quizOuvert.value = true;
  await e.l.choisir('REG-2');
  assert.deepEqual([e.lire('choisi'), e.lire('retenu')], ['REG-1', true]);
  e.l.quizOuvert.value = false;
  await e.l.choisir('REG-2');
  assert.equal(e.lire('choisi'), 'REG-2');
});

const DOC = (type, plus) => ({ type, kind: type, registry: 'ADOC-1', issued_on: '2027-07-29', revoked_on: null, ...plus });
test('révocation : seules les pièces en vigueur se révoquent ; le motif est dû ; la pièce révoquée est à refaire', async () => {
  const d = { name: 'GRAD-1', documents: [DOC('attestation_reussite'), DOC('diplome', { revoked_on: '2027-08-01' })] };
  assert.deepEqual(enVigueur(d).map((p) => p.type), ['attestation_reussite']);
  assert.equal(manque('revoke_graduation_document', d, { piece: '', motif: 'x' }), 'Choisissez le document.');
  assert.equal(manque('revoke_graduation_document', d, { piece: 'diplome', motif: ' ' }), 'Le motif est obligatoire.');
  assert.equal(manque('revoke_graduation_document', d, { piece: 'diplome', motif: 'Erreur' }), '');
  assert.equal(prochainDocument(d).type, 'diplome');
  assert.equal(prochainDocument({ documents: [DOC('attestation_reussite', { revoked_on: 'x' }), DOC('diplome')] }).type, 'attestation_reussite');
  assert.match(ACTES.revoke_graduation_document.texte(d), /décision du jury et le statut de l’étudiant ne changent pas/);
  assert.equal(ACTES.revoke_graduation_document.label(d, { piece: 'attestation_reussite' }), 'Révoquer : attestation_reussite', 'le dernier bouton nomme la pièce');
  const e = await jouerEcran('views/diplomation/ActeDiplomation.vue', {}, { acte: 'revoke_graduation_document', dossier: d, issues: [] });
  assert.equal(e.lire('v').piece, 'attestation_reussite', 'une seule pièce en vigueur se choisit d’elle-même');
});

test('les clés neuves existent, et chaque page a la sienne', () => {
  for (const [cle, page] of [['read:internships', 'StagesView'], ['answer:support', 'SupportView']]) {
    assert.ok(PERMISSION_SET.has(cle));
    assert.equal(NAV_ITEMS.find((n) => n.view === page).need, cle);
  }
});

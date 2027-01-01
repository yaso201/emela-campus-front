// S2 — MANDAT-41, lot 5 (DEC-392) : le jury. Qui siège vient du serveur, la présidence clôt et dit qui siégeait, le procès-verbal suit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import { enSeance, manqueALaSeance, manqueAuJury, prisAilleurs, rangsDeDepart, retirable, seanceVierge } from '../src/components/jury/sieges.js';
import { ACTES, manque } from '../src/views/diplomation/actes.js';
import { PERMISSION_SET } from '../src/permissions.js';

const p = (user, person = user) => ({ user, person });
const SIEGES = [{ seat: 'Président', required: true, single: true, people: [p('dir', 'R. Dossou')] },
  { seat: 'Directeur des Études', required: true, single: true, people: [p('de', 'É. Gbaguidi')] },
  { seat: 'Responsable de formation', required: true, single: false, people: [] },
  { seat: 'Membre', required: false, single: false, people: [p('x', 'A. Hounsou'), p('de', 'É. Gbaguidi')] }];
const JURY = { members: [{ seat: 'Président', user: 'dir', person: 'R. Dossou' }, { seat: 'Directeur des Études', user: 'de', person: 'É. Gbaguidi' }],
  missing: [], article: 'Art. 31.3', president: { user: 'dir', person: 'R. Dossou' }, representative: null, presides: true, can_designate: true };
const dash = (x = {}) => ({ name: 'D', program: 'LIS', status: 'En cours', jury: JURY, can_close: true, can_compose: false, minutes: null, minutes_blocked: null,
  can_issue_minutes: false, session: { date: '2026-12-01', location: null, observations: null }, ...x });

test('composer : chaque siège exigé a sa ligne, une personne ne siège qu’une fois, et l’écran nomme le siège vide', () => {
  const rangs = rangsDeDepart(SIEGES, [{ seat: 'Directeur des Études', user: 'de', person: 'É. Gbaguidi' }]);
  assert.deepEqual(rangs.map((r) => [r.seat, r.user]), [['Président', ''], ['Directeur des Études', 'de'], ['Responsable de formation', '']]);
  assert.match(manqueAuJury(SIEGES, rangs), /Président/);
  assert.equal(manqueAuJury(SIEGES, rangs.map((r) => ({ ...r, user: 'u' }))), '');
  assert.ok(manqueAuJury([], []));
  assert.equal(prisAilleurs(rangs, 0, 'de'), true);
  assert.equal(prisAilleurs(rangs, 1, 'de'), false);
  assert.equal(retirable(SIEGES, rangs, 0), false);
  assert.equal(retirable(SIEGES, [...rangs, { seat: 'Membre', user: '' }], 3), true);
});

test('la séance : une présence par membre, une levée après l’ouverture, rien de coché d’avance', () => {
  const v = seanceVierge();
  assert.match(manqueALaSeance(JURY.members, v), /R\. Dossou/);
  Object.assign(v.presences, { dir: 'Présent(e)', de: 'Excusé(e)' });
  assert.equal(manqueALaSeance(JURY.members, v), '');
  Object.assign(v, { debut: '10:00', fin: '09:00' });
  assert.match(manqueALaSeance(JURY.members, v), /se lève après/);
  assert.deepEqual(enSeance({ ...v, fin: '11:30', lieu: ' ', observations: '' }),
    { attendance: { dir: 'Présent(e)', de: 'Excusé(e)' }, session_start: '10:00', session_end: '11:30', session_location: null, observations: null });
});

test('les sièges se lisent pour la filière ; une filière qui change recompose ; un membre dont le rôle a changé reste nommé', async () => {
  const lus = [];
  const manques = [];
  const props = Vue.reactive({ kind: 'deliberation', program: '', membres: [], rangs: [], 'onUpdate:rangs': (r) => { props.rangs = r; }, onManque: (m) => manques.push(m) });
  const { l, lire } = await jouerEcran('components/jury/SiegesDuJury.vue', { 'jury.js': { getJuryOptions: async (q) => { lus.push([q.kind, q.program]); return { seats: SIEGES, article: 'Art. 31.3' }; } } }, props);
  assert.deepEqual([lus, props.rangs], [[], []], 'sans filière, rien ne se lit');
  props.membres = [{ seat: 'Responsable de formation', user: 'ancien', person: 'M. Lawson' }];
  props.program = 'LIS';
  await calme();
  assert.deepEqual(lus, [['deliberation', 'LIS']]);
  assert.deepEqual(props.rangs.map((r) => r.user), ['', '', 'ancien']);
  assert.deepEqual(l.personnes(props.rangs[2]), [{ user: 'ancien', person: 'M. Lawson' }]);
  assert.match(manques.at(-1), /Président/);
  l.choisir(0, 'dir');
  await calme();
  l.choisir(1, 'de');
  assert.equal(manques.at(-1), '');
  props.program = 'LGL';
  await calme();
  assert.equal(lus.length, 2);
  assert.deepEqual(props.rangs.map((r) => r.user), ['', '', 'ancien'], 'une autre filière repart de ses sièges');
  assert.equal(lire('etat'), 'ready');
});

test('le bloc du jury : la présidence désigne, l’instruction compose, le procès-verbal s’ouvre', async () => {
  const vu = async (d) => { const e = await jouerEcran('views/notes/JuryDeLaDeliberation.vue', {}, { dash: d, relire: async () => {} });
    return texteRendu('views/notes/JuryDeLaDeliberation.vue', { ...e.l, dash: d }); };
  const president = await vu(dash());
  assert.match(president, /Désigner un représentant…/);
  assert.doesNotMatch(president, /Modifier le jury|Établir le procès-verbal|Démarrer/);
  const instruit = await vu(dash({ status: 'Préparation', can_compose: true, jury: { ...JURY, can_designate: false, missing: ['Responsable de formation', 'Secrétariat pédagogique'] } }));
  assert.match(instruit, /Il manque Responsable de formation et Secrétariat pédagogique/);
  assert.match(instruit, /Modifier le jury…/);
  assert.doesNotMatch(instruit, /Désigner|Démarrer/);
  const clos = await vu(dash({ status: 'Clôturée', can_close: false, jury: { ...JURY, can_designate: false },
    minutes: { name: 'PVJ-1', document_number: 'PV-JP-2027-0001', issue_date: '2027-07-28', specimen: false, signatory_name: 'R. Dossou' } }));
  assert.match(clos, /Procès-verbal PV-JP-2027-0001/);
  assert.match(clos, /28 juillet 2027/);
  assert.doesNotMatch(clos, /reste à établir|Il manque|Désigner/);
  assert.match(await vu(dash({ status: 'Clôturée', minutes_blocked: 'La forme attend sa validation.' })), /La forme attend sa validation/);
});

test('un acte du jury refusé dit pourquoi ; réussi, il relit avant de le dire', async () => {
  let echec = true;
  const ordre = [];
  const { l, lire } = await jouerEcran('views/notes/JuryDeLaDeliberation.vue', { 'jury.js': { setJury: async (q) => { ordre.push(q); if (echec) throw new Error('Une personne tient deux sièges.'); },
    lienProcesVerbal: () => '', issueDeliberationMinutes: async () => {} } }, { dash: dash({ can_compose: true }), relire: async () => { ordre.push('relu'); } });
  l.ouvrir('composer');
  l.rangs.value = [{ seat: 'Président', user: 'dir' }];
  await l.recomposer();
  assert.deepEqual([lire('erreur'), lire('formulaire'), ordre.includes('relu')], ['Une personne tient deux sièges.', 'composer', false]);
  echec = false;
  await l.recomposer();
  assert.deepEqual(ordre[1], { deliberation: 'D', jury_members: [{ member_role: 'Président', user: 'dir' }] });
  assert.deepEqual([ordre.at(-1), lire('erreur'), lire('formulaire'), lire('message')], ['relu', '', '', 'Le jury est enregistré.']);
});

const etudiant = (x = {}) => ({ student: 'E1', student_name: 'Ama K.', decision: 'APD', attendance_exceeded: false, attendance_derogation_reason: null, ...x });
const cloture = async (rows, faux = {}, d = dash()) => {
  const envois = [];
  const clos = [];
  const e = await jouerEcran('views/notes/ClotureDeliberation.vue', { 'useSession.js': { useSession: () => ({ person: Vue.ref({ email: faux.moi || 'dir' }) }) },
    'grades.js': { closeDeliberation: async (q) => { envois.push(q); if (faux.refus) throw new Error(faux.refus); return {}; } } }, { dash: d, rows, onClos: () => clos.push(1) });
  return { ...e, envois, clos, vu: () => texteRendu('views/notes/ClotureDeliberation.vue', { ...e.l, dash: d, rows }) };
};

test('clore : ni sans présences, ni sans le motif d’un passage malgré les absences', async () => {
  const { l, lire, envois, clos, vu } = await cloture([etudiant({ attendance_exceeded: true }), etudiant({ student: 'E2', student_name: 'Awa D.', decision: null }),
    etudiant({ student: 'E3', decision: 'RED', attendance_exceeded: true })]);
  await l.clore();
  assert.equal(envois.length, 0, 'une présence manque');
  Object.assign(l.v.presences, { dir: 'Présent(e)', de: 'Présent(e)' });
  assert.match(lire('reste'), /motif de chaque dérogation/);
  assert.deepEqual(lire('sansDerogation').map((r) => r.student), ['E1'], 'un redoublement ne demande pas de dérogation');
  const texte = await vu();
  assert.match(texte, /1 étudiant est sans décision/);
  assert.match(texte, /Awa D\./);
  l.derogations.E1 = ' Hospitalisation ';
  await l.clore();
  assert.deepEqual([envois[0].derogations, envois[0].session_date], [{ E1: 'Hospitalisation' }, '2026-12-01']);
  assert.deepEqual(envois[0].attendance, { dir: 'Présent(e)', de: 'Présent(e)' });
  assert.equal(clos.length, 1);
});

test('une séance à venir ne se clôt pas : la date où le jury s’est réuni se donne', async () => {
  const { l, lire } = await cloture([etudiant()], {}, dash({ session: { date: '2999-01-29' } }));
  Object.assign(l.v.presences, { dir: 'Présent(e)', de: 'Présent(e)' });
  assert.match(lire('reste'), /séance à venir/);
  l.v.jour = '';
  assert.match(lire('reste'), /date de la séance/);
  l.v.jour = '2026-12-02';
  assert.equal(lire('reste'), '');
});

test('un refus de clôture garde la saisie ; le représentant lit qu’il signe par délégation', async () => {
  const jury = { ...JURY, representative: { user: 'de', person: 'É. Gbaguidi', quality: 'le Directeur des études' } };
  const { l, lire, clos, vu } = await cloture([etudiant()], { refus: 'Le jury a changé.', moi: 'de' }, dash({ jury }));
  Object.assign(l.v.presences, { dir: 'Excusé(e)', de: 'Présent(e)' });
  assert.match(await vu(), /par délégation du président, R\. Dossou/);
  await l.clore();
  assert.deepEqual([lire('erreur'), l.v.presences.dir, clos.length], ['Le jury a changé.', 'Excusé(e)', 0]);
  assert.equal((await cloture([etudiant()])).lire('delegation'), false);
});

test('ouvrir une délibération : le jury part entier ; reprise après un refus, elle n’en crée pas une seconde', async () => {
  const crees = [];
  let demarrages = 0;
  const api = await import('../src/api/grades.js');
  const { l, lire } = await jouerEcran('views/DeliberationView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true, person: Vue.ref({}) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), terms: Vue.ref([]), term: Vue.ref(null) }) },
    'vue-router': { useRoute: () => ({ path: '/deliberation', query: {} }), useRouter: () => ({ push() {}, replace() {} }) },
    'grades.js': { ...api, createDeliberation: async (q) => { crees.push(q); return { name: 'D' + crees.length }; }, startDeliberation: async () => { demarrages += 1; if (demarrages === 1) throw new Error('Le jury est incomplet.'); } },
    'deliberation.js': { ...await import('../src/api/deliberation.js'), listDeliberations: async () => ({ items: [] }) },
    'structure.js': { listStructureOptions: async () => ({}), getStructureTree: async () => ({ nodes: [] }) } });
  const saisie = { program: 'LIS', academic_level: 'L2', deliberation_date: '2027-07-28', president: 'dir', members: [{ member_role: 'Président', user: 'dir' }] };
  await l.submitOpen(saisie);
  assert.equal(lire('openError'), 'Le jury est incomplet.');
  await l.submitOpen(saisie);
  assert.deepEqual([crees.length, demarrages, lire('openError')], [1, 2, '']);
  assert.deepEqual(JSON.parse(crees[0].jury_members), saisie.members);
});

test('la diplomation : la réouverture recompose, le procès-verbal attend la séance et ses présences', async () => {
  const d = { name: 'G1', documents: [], jury: { members: JURY.members } };
  assert.match(manque('reopen_after_adjournment', d, { manque: 'Siège à pourvoir : Membre.' }, []), /Membre/);
  assert.equal(manque('reopen_after_adjournment', d, { manque: '' }, []), '');
  assert.match(manque('issue_graduation_minutes', d, { seance: null, bloque: '' }, []), /se lit/);
  assert.equal(manque('issue_graduation_minutes', d, { seance: seanceVierge(), bloque: 'La forme attend.' }, []), 'La forme attend.');
  assert.match(manque('issue_graduation_minutes', d, { seance: seanceVierge(), bloque: '' }, []), /R\. Dossou/);
  assert.match(ACTES.issue_graduation_minutes.fait(d, { document_number: 'PV-JD-1', dossiers: 2 }), /PV-JD-1 établi pour 2 dossiers/);
  assert.ok(PERMISSION_SET.has('read:deliberation'));
});

test('désigner : la qualité suit la personne, le président ne se désigne pas, reprendre la main envoie une désignation vide', async () => {
  const envois = [];
  const faits = [];
  const { l, lire } = await jouerEcran('components/jury/RepresentantDuJury.vue', { 'jury.js': {
    getJuryOptions: async () => ({ representatives: [{ ...p('de', 'É. Gbaguidi'), quality: 'le Directeur des études' }, { ...p('dir', 'R. Dossou'), quality: 'le Directeur' }] }),
    designateRepresentative: async (q) => { envois.push(q); return { representative: q.representative || null, representative_name: q.representative && 'É. Gbaguidi' }; } } },
  { kind: 'deliberation', name: 'D', program: 'LIS', president: 'dir', actuel: null, onFait: (m) => faits.push(m) });
  await calme();
  assert.deepEqual(lire('gens').map((x) => x.user), ['de']);
  l.personne.value = 'de';
  l.reprendreLaQualite();
  assert.equal(lire('qualite'), 'le Directeur des études');
  await l.enregistrer(lire('personne'), lire('qualite'));
  await l.enregistrer('', '');
  assert.deepEqual(envois.map((e) => [e.kind, e.name, e.representative, e.quality]), [['deliberation', 'D', 'de', 'le Directeur des études'], ['deliberation', 'D', '', '']]);
  assert.deepEqual(faits, ['É. Gbaguidi représente le président pour ce jury.', 'Le président reprend ce jury.']);
});

// ─── Relecture du lot : ce qui passait d'un jury à l'autre ───────────────────────────────────────────────────────────────────

const tableau = async (lectures) => {
  const query = Vue.reactive({ deliberation: 'A' });
  const api = await import('../src/api/grades.js');
  const e = await jouerEcran('views/DeliberationView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true, person: Vue.ref({ email: 'dir' }) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), terms: Vue.ref([]), term: Vue.ref(null) }) },
    'vue-router': { useRoute: () => ({ path: '/deliberation', query }), useRouter: () => ({ push() {}, replace() {} }) },
    'grades.js': { ...api, getDeliberationDashboard: ({ name }) => lectures.jury(name), ...lectures.actes },
    'deliberation.js': { ...await import('../src/api/deliberation.js'), listDeliberationRoster: async ({ deliberation }) => lectures.etudiants(deliberation) } });
  await calme();
  return { ...e, aller: async (n) => { query.deliberation = n; await calme(); } };
};

test('changer de jury ferme la clôture, et rien du jury précédent ne reste pendant la lecture ni après un échec', async () => {
  let panne = false;
  const { l, lire, aller } = await tableau({ jury: async (name) => { if (panne) throw new Error('panne'); return dash({ name, program_label: 'Filière ' + name }); },
    etudiants: (n) => ({ count: 1, items: [etudiant({ student: n })] }) });
  assert.deepEqual([lire('dash').name, lire('toutLu')], ['A', true]);
  Object.assign(l.closeOpen, { value: true });
  Object.assign(l.panel, { value: { kind: 'ue' } });
  panne = true;
  await aller('B');
  assert.deepEqual([lire('closeOpen'), lire('panel'), lire('dash'), lire('juryState'), lire('toutLu')], [false, null, {}, 'error', false]);
  assert.deepEqual(lire('rows').map((r) => r.student), ['B']);
  panne = false;
  assert.equal(await l.reloadAll(), true);
  assert.equal(lire('dash').name, 'B');
  panne = true;
  assert.equal(await l.reloadAll(), false, 'une relecture en échec se dit : le succès ne s’annonce pas sur l’écran d’avant');
});

test('clore : le jury est nommé, une forme en attente ne promet pas de procès-verbal, quitter ne jette pas la saisie', async () => {
  const d = dash({ program_label: 'Licence Informatique et Systèmes', level_label: 'Licence 2', academic_term: 'Semestre 4', minutes_blocked: 'Sa forme attend la direction.' });
  const { l, lire, vu, clos } = await cloture([etudiant()], {}, d);
  const texte = await vu();
  assert.match(texte, /Licence Informatique et Systèmes · Licence 2 · Semestre 4/);
  assert.match(texte, /Sa forme attend la direction/);
  assert.doesNotMatch(texte, /établit le procès-verbal|Clore et établir/);
  assert.match(await (await cloture([etudiant()])).vu(), /Clore et établir le procès-verbal/);
  l.quitter();
  assert.equal(lire('sortie'), false, 'sans saisie, la fenêtre se ferme');
  Object.assign(l.v.presences, { dir: 'Présent(e)', de: 'Présent(e)' });
  l.quitter();
  assert.equal(lire('sortie'), true);
  l.sortie.value = false;
  await l.clore();
  assert.deepEqual([clos.length, lire('occupe')], [1, true], 'close, elle ne se rejoue pas pendant la relecture');
});

test('ouvrir : le niveau se rechoisit avec la filière ; les sièges d’avant ne partent pas pendant la lecture', async () => {
  const { l } = await jouerEcran('views/notes/DeliberationOpenPanel.vue', {}, { options: { programs: ['L1', 'L2'], levels: [] } });
  Object.assign(l.form, { program: 'L1', academic_level: 'L2-N1' });
  l.changerDeFiliere();
  assert.equal(l.form.academic_level, '');
  const manques = [];
  let rendre;
  await jouerEcran('components/jury/SiegesDuJury.vue', { 'jury.js': { getJuryOptions: () => new Promise((r) => { rendre = r; }) } },
    { kind: 'deliberation', program: 'LIS', membres: [], rangs: [{ seat: 'Président', user: 'abandonné' }], onManque: (m) => manques.push(m) });
  assert.match(manques.at(-1), /se lisent encore/);
  rendre({ seats: SIEGES, article: 'Art. 31.3' });
  await calme();
  assert.match(manques.at(-1), /Siège à pourvoir/);
});

test('un président qui ne peut pas clore lit pourquoi ; sur une lecture en échec, le jury d’avant n’offre plus d’acte', async () => {
  const vu = async (props) => { const e = await jouerEcran('views/notes/JuryDeLaDeliberation.vue', {}, props); return texteRendu('views/notes/JuryDeLaDeliberation.vue', { ...e.l, ...props }); };
  const relire = async () => {};
  assert.match(await vu({ dash: dash({ can_close: false, close_blocked: 'Vous avez créé cette délibération : désignez un représentant.' }), relire }), /désignez un représentant/);
  assert.doesNotMatch(await vu({ dash: dash({ can_compose: true }), relire, perime: true }), /Modifier le jury|Désigner un représentant…/);
});

test('diplomation : un acte parti garde son dossier jusqu’à sa réponse ; la réouverture dit ce que devient la première séance', async () => {
  const { l, lire } = await jouerEcran('views/GraduationView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true, person: Vue.ref({}) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), terms: Vue.ref([]), term: Vue.ref(null) }) },
    'graduation.js': { ...await import('../src/api/graduation.js'), listGraduationDossiers: async () => ({ count: 2, items: [{ name: 'G1', documents: [] }, { name: 'G2', documents: [] }] }) } });
  await calme();
  l.enCours.value = true;
  l.select('G2');
  assert.deepEqual([lire('selectedId'), lire('attendre')], ['G1', true]);
  await l.fait('Procès-verbal établi.');
  assert.deepEqual([lire('message'), lire('enCours'), lire('attendre')], ['Procès-verbal établi.', false, false]);
  l.select('G2');
  assert.equal(lire('selectedId'), 'G2');
  assert.match(ACTES.reopen_after_adjournment.texte({ minutes: null }), /n’a pas de procès-verbal/);
  assert.match(ACTES.reopen_after_adjournment.texte({ minutes: { name: 'P' } }), /distinct du premier/);
});

// ─── Lot 13 : le jury et le dossier de l'étudiant ───────────────────────────────────────────────────────────────────────────

const { deliberationRowToView } = await import('../src/api/deliberation.js');
const ligneDuJury = (x) => deliberationRowToView(etudiant({ new_academic_status: x.decision === null ? null : 'ACT', open_statuses: ['ACT', 'RED'], departed: false,
  decision_blocked: null, ...x }));

test('un étudiant parti n’attend plus de décision ; celle qui bloque la clôture se nomme et se retire, avec un motif', async () => {
  const envois = [];
  let refus = 'Dites pourquoi.';
  let items = [ligneDuJury({ student: 'E1', student_name: 'Ama K.', departed: true, decision_blocked: 'Le dossier de Ama K. est « Démissionnaire » : son statut ne change plus.' }),
    ligneDuJury({ student: 'E2', student_name: 'Bio S.', decision: null, departed: true, academic_status_label: 'Démissionnaire' }),
    ligneDuJury({ student: 'E3', student_name: 'Codjo T.', decision: null })];
  const { l, lire } = await tableau({ jury: async (name) => dash({ name }), etudiants: () => ({ count: items.length, items }),
    actes: { withdrawDecision: async (q) => { envois.push(q); if (refus) throw new Error(refus); return {}; } } });
  const vu = () => texteRendu('views/DeliberationView.vue', l);
  let page = await vu();
  assert.match(page, /Démissionnaire.*ne change plus\. Retirez-la/);
  assert.match(page, /1 étudiant sur 3\s+attend encore une décision/, 'l’étudiant parti n’est pas compté');
  assert.equal(page.match(/Instruire…/g).length, 1, 'un étudiant parti ne reprend pas son cursus par le jury');
  assert.equal(page.match(/Se prononcer…/g).length, 1, 'son semestre, lui, se délibère : son relevé en dépend');
  l.ouvrirRetrait(items[0]);
  await l.retirer('Parti');
  assert.deepEqual([lire('retraitError'), lire('retrait').student], ['Dites pourquoi.', 'E1'], 'un refus garde la fenêtre');
  refus = '';
  items = [ligneDuJury({ ...items[0], decision: null, new_academic_status: null, decision_blocked: null, academic_status_label: 'Démissionnaire' }), ...items.slice(1)];
  await l.retirer('Parti');
  assert.deepEqual([lire('retrait'), envois.at(-1)], [null, { deliberation: 'A', student: 'E1', reason: 'Parti' }]);
  page = await vu();
  assert.doesNotMatch(page, /Retirez-la/);
});

test('instruire : seuls les statuts que le dossier admet se proposent ; un congé dit pourquoi', async () => {
  const forme = async (row) => { const e = await jouerEcran('views/notes/DecisionForm.vue', {}, { row }); return { statuts: e.lire('statuts'), vu: await texteRendu('views/notes/DecisionForm.vue', { ...e.l, row }) }; };
  assert.deepEqual((await forme(ligneDuJury({}))).statuts, ['ACT', 'RED']);
  const conge = await forme(ligneDuJury({ academic_status: 'COA', open_statuses: ['COA'] }));
  assert.deepEqual(conge.statuts, ['COA']);
  assert.match(conge.vu, /à sa réactivation, pas au jury/);
  assert.match((await forme(ligneDuJury({ departed: true, academic_status: 'DEM', open_statuses: ['DEM'] }))).vu, /ne change plus.*relevé en dépend/);
});

// tests/s2-41-pilotage.mjs — S2, MANDAT-41, lot 10 (D21, D23) : les indicateurs avec leur unité et ce qu'ils comptent ; les campagnes d'évaluation,
// chacun selon ses droits.   Exécution : `node --test tests/s2-41-pilotage.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import * as M from '../src/api/mock/pilotage.js';
import * as I from '../src/views/pilotage/indicateurs.js';
import * as C from '../src/views/pilotage/campagnes.js';

const [EM, QM, GA, RF, DIR, SM] = [['Education Manager'], ['Quality Manager'], ['Gestionnaire académique'], ['Responsable de formation'], ['Director'], ['System Manager']];
const v = (unit) => ({ state: 'value', unit });
const lisse = (s) => s.replace(/[\u202f\u00a0]/g, ' ');

test('un chiffre se lit avec son unité, et son absence n’est jamais un zéro', () => {
  assert.deepEqual([[63, '%'], [11.62, '/20'], [3.9, '/5'], [-0.4, 'ecart/5'], [2, 'ecart/5'], [1214, '']].map(([n, u]) => lisse(I.valeur(n, v(u)))), ['63 %', '11,62 / 20', '3,9 / 5', '−0,4 point', '+2 points', '1 214']);
  for (const state of ['empty', 'unavailable', 'never']) assert.equal(I.valeur(0, { state, unit: '%' }), '—', state);
});

test('les barres se comparent à l’échelle de l’unité, et la ventilation garde son ordre', () => {
  assert.deepEqual(I.barres([{ value: 10 }, { value: 25 }], '/20').map((b) => b.part), [50, 100]);
  assert.deepEqual(I.barres([{ value: 5 }, { value: 20 }], '').map((b) => b.part), [25, 100]);
  assert.deepEqual(I.barres([{ value: 0 }], '').map((b) => b.part), [0], 'aucune division par zéro');
  const k = { display: { unit: '', breakdown: [{ label: 'S10', value: 1 }, { label: 'S2', value: 9 }] } };
  assert.deepEqual(I.ventilation(k).map((l) => l.label), ['S2', 'S10']);
});

test('l’historique ne garde que les semestres comptés, dans l’ordre du temps, et dit combien manquent', () => {
  const semestres = [{ id: 'B', label: 'S2', academic_year: '2026-2027', start: '2027-02-01' }, { id: 'A', label: 'S1', academic_year: '2026-2027', start: '2026-09-01' }, { id: 'Z', label: 'S0', start: '2025-09-01' }];
  assert.deepEqual(I.semestresALire(semestres), ['B', 'A', 'Z']);
  const h = I.historique({ periods: [{ period: 'B', value: 60, display: v('%') }, { period: 'A', value: 70, display: v('%') }, { period: 'Z', value: 0, display: { state: 'empty' } }] }, semestres);
  assert.deepEqual([h.lignes.map((l) => l.label), h.sans], [['S1', 'S2'], 1]);
});

test('la fraîcheur annoncée est la plus ancienne', () => {
  assert.equal(I.fraicheur([{ last_computed_at: null }]), 'Pas encore calculés.');
  assert.match(I.fraicheur([{ last_computed_at: '2026-12-31 04:10:00' }, { last_computed_at: '2026-12-01 04:10:00' }]), /1 décembre 2026/);
});

const indicateurs = (roles, plus = {}) => jouerEcran('views/pilotage/IndicateursView.vue', { 'pilotage.js': {
  listKpis: async () => M.listKpis({}, roles), getKpiTrend: async (p) => M.kpiTrend(p, roles), refreshKpis: async (p) => M.refreshKpis(p, roles), ...plus } });

test('les indicateurs : la première famille chiffrée, puis celle que l’on choisit', async () => {
  const e = await indicateurs(DIR);
  assert.equal(e.lire('famille'), 'Effectifs', 'les admissions n’ont rien à compter ici');
  assert.match(await texteRendu('views/pilotage/IndicateursView.vue', e.l), /214/);
  e.l.choisir('Admissions');
  assert.match(I.muette(e.lire('items')), /application des admissions/, 'une famille sans donnée le dit une fois');
  assert.equal(I.muette(e.lire('items').slice(0, 1)), '', 'seul, un indicateur garde sa ligne');
  const q = await indicateurs(QM);
  assert.deepEqual(q.lire('categories'), ['Qualité pédagogique'], 'la qualité ne lit que sa famille');
});

test('semestre par semestre : demandé au serveur, et une réponse en retard ne remplace pas l’autre', async () => {
  const demandes = [];
  const e = await indicateurs(DIR, { getKpiTrend: async (p) => { demandes.push(p.indicator_id); if (p.indicator_id === 'LENT') await calme(); return M.kpiTrend({ ...p, indicator_id: 'IND-RES-001' }, DIR); } });
  const lent = e.l.deplier({ name: 'LENT' });
  await e.l.deplier({ name: 'IND-RES-003' });
  await lent;
  assert.equal(e.lire('ouvert'), 'IND-RES-003');
  e.l.deplier({ name: 'IND-RES-003' });
  assert.equal(e.lire('ouvert'), '', 'un second clic referme');
});

test('actualiser relit les chiffres au serveur, et un échec se dit', async () => {
  const e = await indicateurs(DIR);
  await e.l.actualiser();
  assert.equal(e.lire('dit').ok, true);
  const k = await indicateurs(DIR, { refreshKpis: async () => ({ computed: 2, errors: 1 }) });
  await k.l.actualiser();
  assert.match(k.lire('dit').text, /1 calcul a échoué/);
});

test('une campagne en une ligne : le module, le groupe, les réponses, l’échéance', () => {
  const l = C.enLigne({ name: 'E1', course_name: 'Réseaux', student_group: 'LIS', campaign_type: 'Finale', response_count: 1, target_count: 6, status: 'Ouverte', end_date: '2027-01-10' });
  assert.deepEqual([l.title, l.subtitle, l.due], ['Réseaux', 'LIS · en fin de module · 1 réponse sur 6', 'jusqu’au 10 janvier 2027']);
});

test('chaque acte dit ce qu’il change avant de se faire', () => {
  const c = { status: 'Planifiée', start_date: '2027-01-12', blocking_mode: 'Strict' };
  assert.match(C.effet('Ouverte', c, '2027-01-01'), /sans attendre le 12 janvier 2027.*bloqué jusqu’à sa réponse/);
  assert.doesNotMatch(C.effet('Ouverte', { ...c, blocking_mode: 'Avertissement' }), /bloqué/);
  assert.match(C.effet('Suspendue', { ...c, status: 'Ouverte' }), /blocages sont levés/);
  assert.match(C.effet('Close', c), /ne se rouvre pas/);
});

test('les étudiants à relancer passent devant', () => {
  const e = (student_name, plus) => ({ student_name, response: 'Non commencée', is_blocked: false, exemption: null, ...plus });
  assert.deepEqual(C.parUrgence([e('A', { response: 'Soumise' }), e('B', { exemption: 'Stage' }), e('C'), e('D', { is_blocked: true })]).map((x) => x.student_name), ['D', 'C', 'B', 'A']);
  assert.equal(C.suivi([e('A', { response: 'Soumise' }), e('D', { is_blocked: true })]), '1 réponse sur 2 · 1 étudiant bloqué · 0 dispense');
});

test('une question notée montre sa moyenne, une question à choix la part de chaque réponse', () => {
  assert.deepEqual([C.question({ scale: 5, mean: 4, distribution: [] }).dit, C.question({ scale: 5, mean: 4, distribution: [] }).part], ['4 / 5', 80]);
  assert.deepEqual(C.question({ scale: null, distribution: [{ label: 'Juste', count: 3 }, { label: 'Lent', count: 1 }] }).choix.map((x) => x.part), [75, 25]);
});

test('chacun lit d’une campagne ce que ses droits lui donnent', () => {
  const lue = (roles) => { const f = M.getCampaign({ name: 'EVAL-2026-0003' }, roles); return [!!f.students, !!f.results, !!f.comments, f.acts.length > 0]; };
  assert.deepEqual([EM, QM, GA, RF, DIR].map(lue), [[true, false, false, true], [true, true, true, true], [true, false, false, false], [false, true, false, false], [false, true, true, false]]);
  assert.throws(() => M.listCampaigns({}, ['Student']), /accès/);
});

const campagnes = (roles, plus = {}) => jouerEcran('views/pilotage/CampagnesView.vue', { 'pilotage.js': {
  listCampaigns: async (p) => M.listCampaigns(p, roles), getCampaign: async (p) => M.getCampaign(p, roles), runFullSync: async () => M.runFullSync(roles), ...plus } });

test('la liste se filtre au serveur, et la synthèse n’est offerte qu’à qui la lit', async () => {
  const e = await campagnes(QM);
  assert.equal(e.lire('file').length, 5);
  await e.l.ouvrir('EVAL-2026-0004');
  e.l.filtres.status = 'Ouverte'; await e.l.filtrer();
  assert.deepEqual([e.lire('file').length, e.lire('choisi')], [2, null], 'une campagne sortie du filtre se referme');
  assert.deepEqual([EM, QM, GA, RF, DIR].map((r) => M.listCampaigns({}, r).can_read_summary), [true, true, false, false, false]);
});

test('sans questionnaire en service, la page dit pourquoi rien ne naît', async () => {
  const e = await campagnes(EM, { listCampaigns: async () => ({ ...M.listCampaigns({ __empty: true }, EM), questionnaire_ready: false }) });
  assert.deepEqual([e.lire('etat'), e.lire('lu').questionnaire_ready, e.lire('filtrable')], ['empty', false, false], 'le bandeau s’ouvre, et aucun filtre ne s’offre sur une liste vide');
});

test('le rattrapage est à l’administration technique, et dit ses échecs', async () => {
  const e = await campagnes(SM);
  await e.l.rattraper();
  assert.deepEqual(e.lire('dit'), { ok: true, text: 'Aucune campagne ne manquait.' });
  assert.equal(C.rattrapage({ referentials: { synced: 2, errors: 1 } }).ok, false);
  assert.equal(M.listCampaigns({}, QM).can_sync, false);
});

const panneau = async (nom, roles, plus = {}) => {
  const fiche = M.getCampaign({ name: nom }, roles);
  const e = await jouerEcran('views/pilotage/CampagnePanneau.vue', { 'pilotage.js': { setCampaignStatus: async (p) => M.setCampaignStatus(p, roles), setExemption: async (p) => M.setExemption(p, roles), removeExemption: async (p) => M.removeExemption(p, roles),
    setCommentReview: async (p) => M.setCommentReview(p, roles), publishComments: async (p) => M.publishComments(p, roles), syncStudentToEval: async (p) => M.syncStudent({ student_name: p.student }, roles), ...plus } },
  { fiche, state: 'ready', message: '', canSync: roles === SM });
  return { ...e, fiche };
};

test('dispenser demande un motif, porte la version lue, et le refus reste dans le formulaire', async () => {
  const e = await panneau('EVAL-2026-0001', EM);
  const awa = e.lire('etudiants')[0];
  assert.equal(awa.is_blocked, true);
  await e.l.dispenser(awa);
  e.lire('acte').raison = 'non'; await e.l.envoyer();
  assert.match(e.lire('erreur'), /motif/);
  e.lire('acte').raison = 'Stage à l’étranger'; await e.l.envoyer();
  assert.equal(e.lire('acte'), null);
  assert.equal(M.getCampaign({ name: 'EVAL-2026-0001' }, EM).students.find((x) => x.student === awa.student).is_blocked, false);
  await e.l.dispenser(awa); e.lire('acte').raison = 'Une seconde fois'; await e.l.envoyer();
  assert.match(e.lire('erreur'), /a changé/, 'la fiche tenue est périmée : le serveur refuse');
});

test('mener une campagne : le bouton, ce qu’il change, et l’état rendu', async () => {
  const e = await panneau('EVAL-2026-0002', QM);
  assert.deepEqual(e.lire('boutons').map((b) => b.key), ['relecture', 'Annulée', 'Ouverte']);
  await e.l.choisir('Ouverte');
  assert.equal(e.lire('acte').date, true);
  await e.l.envoyer();
  assert.equal(M.getCampaign({ name: 'EVAL-2026-0002' }, QM).status, 'Ouverte');
});

test('relire les commentaires : tout est gardé au départ, ce qui est décoché est supprimé', async () => {
  const d = await panneau('EVAL-2026-0003', DIR);
  const vu = await texteRendu('views/pilotage/CampagnePanneau.vue', { ...d.l, fiche: d.fiche });
  assert.match(vu, /attendent/); assert.doesNotMatch(vu, /travaux pratiques/, 'la direction ne les lit pas avant relecture');
  const e = await panneau('EVAL-2026-0003', QM);
  assert.deepEqual(e.lire('gardes'), ['AV-1', 'AV-2']);
  assert.deepEqual([C.libelleRelecture(2, 2), C.libelleRelecture(2, 1), C.libelleRelecture(2, 0)], ['Tout publier', 'Publier 1 et supprimer 1', 'Tout supprimer']);
  e.l.gardes.value = ['AV-1']; await e.l.publier();
  assert.deepEqual(M.getCampaign({ name: 'EVAL-2026-0003' }, DIR).comments.items.map((c) => c.name), ['AV-1']);
});

test('la synthèse d’une année : participation, note, modules, sans nom d’enseignant', async () => {
  const s = C.synthese(M.getSummary({ academic_year: 'AY-2026' }, QM));
  assert.deepEqual([s.campagnes, lisse(s.participation.dit), s.note.dit, s.modules.length], [1, '100 %', '3,71 / 5', 1]);
  assert.equal(C.synthese(M.getSummary({ academic_year: 'AY-2025' }, QM)).note.dit, '—');
  const annees = [];
  const params = Vue.ref({ academic_year: 'AY-2026' });
  const e = await jouerEcran('views/pilotage/CampagnesSynthese.vue', { 'pilotage.js': { getSummary: async (p) => { annees.push(p.academic_year); return M.getSummary(p, QM); } },
    'useAcademicContext.js': { useAcademicContext: () => ({ params, year: Vue.ref({ label: '2026-2027' }) }) } });
  assert.match(await texteRendu('views/pilotage/CampagnesSynthese.vue', e.l), /Administration système/);
  params.value = { academic_year: 'AY-2025' }; await calme();
  assert.deepEqual(annees, ['AY-2026', 'AY-2025'], 'la synthèse suit l’année du bandeau');
});

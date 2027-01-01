// S2 — MANDAT-41, lot 10 : les indicateurs et les campagnes d'évaluation, gardés en mémoire. Les refus et les droits sont ceux du serveur.
import { denied } from '../client.js';

const refuser = (m, status = 417) => { throw Object.assign(new Error(m), { status }); };
const [EM, QM, GA, RF, DIR, SM] = ['Education Manager', 'Quality Manager', 'Gestionnaire académique', 'Responsable de formation', 'Director', 'System Manager'];
const un = (roles, permis) => roles.some((r) => permis.includes(r));
const garder = (roles, permis) => { if (!un(roles, permis)) throw denied('Vous n’avez pas accès à cette action.'); };

// ─── Les indicateurs ───────────────────────────────────────────────────────
const CAMPUS = ['Admissions', 'Effectifs', 'Résultats', 'Plannings', 'Qualité pédagogique', 'Assiduité'];
const PERMISES = { [DIR]: CAMPUS, [EM]: CAMPUS, [RF]: CAMPUS.slice(1), [QM]: ['Qualité pédagogique'], [SM]: CAMPUS };
const lit = (state, unit, reading, breakdown = []) => ({ state, unit, reading, breakdown: breakdown.map(([label, value]) => ({ label, value })) });
const ADM = 'Aucune donnée ici : les candidatures sont suivies dans l’application des admissions.';
let calcule = '2026-12-31 04:10:00';
const KPIS = [
  ['IND-ADM-001', 'Nombre de prospects', 'Admissions', 0, false, lit('empty', '', ADM)], ['IND-ADM-005', 'Taux d’admission', 'Admissions', 0, false, lit('empty', '%', ADM)],
  ['IND-EFF-001', 'Effectif total', 'Effectifs', 214, false, lit('value', '', 'étudiants actifs, redoublants et passages conditionnels compris')],
  ['IND-EFF-002', 'Effectif par programme', 'Effectifs', 214, false, lit('value', '', 'étudiants actifs, par programme', [['Licence Réseaux et Cybersécurité', 58], ['Licence Ingénierie des Systèmes', 71], ['Prépa Intégrée', 85]])],
  ['IND-EFF-005', 'Taux de redoublement', 'Effectifs', 4.2, false, lit('value', '%', '9 redoublants sur 214 étudiants actifs')],
  ['IND-RES-001', 'Taux de validation UE session principale', 'Résultats', 71.4, true, lit('value', '%', '250 UE validées sans rattrapage sur 350 évaluées')],
  ['IND-RES-003', 'Moyenne générale par programme', 'Résultats', 11.62, true, lit('value', '/20', 'moyenne des UE évaluées, pondérée par leurs crédits', [['Licence Ingénierie des Systèmes', 12.1], ['Licence Réseaux et Cybersécurité', 11.14]])],
  ['IND-RES-012', 'Taux de diplomation', 'Résultats', 0, false, lit('unavailable', '%', 'Il faut la cohorte d’entrée, que le système n’enregistre pas encore. Diplômés à ce jour : 12.')],
  ['IND-PLN-002', 'Séances prévues vs réalisées', 'Plannings', 88.9, true, lit('value', '%', '320 séances tenues sur 360 prévues')],
  ['IND-QP-001', 'Taux de participation aux évaluations', 'Qualité pédagogique', 63, true, lit('value', '%', '126 réponses sur 200 attendues, campagnes closes')],
  ['IND-QP-003', 'Comparaison intermédiaire vs finale', 'Qualité pédagogique', -0.4, true, lit('value', 'ecart/5', 'de 3.9 au milieu à 3.5 à la fin ; modules évalués deux fois : 4')],
  ['IND-QP-005', 'Taux de blocage teaching_eval actif', 'Qualité pédagogique', 0, false, lit('never', '%', 'Pas encore calculé.')],
  ['IND-ABS-001', 'Taux d’absentéisme', 'Assiduité', 6.8, true, lit('value', '%', '245 absences non justifiées sur 3600 relevés')],
];
const categoriesDe = (roles) => CAMPUS.filter((c) => roles.some((r) => (PERMISES[r] || []).includes(c)));
const permises = (roles, category) => {
  const siennes = categoriesDe(roles);
  if (!siennes.length || (category && !siennes.includes(category))) throw denied('Vous n’avez pas accès à ces indicateurs.');
  return category ? [category] : siennes;
};

export function listKpis(p, roles) {
  const siennes = permises(roles, p.category);
  const items = p.__empty ? [] : KPIS.filter((k) => siennes.includes(k[2])).map(([name, kpi_name, category, last_value, per_term, display]) => ({ name, kpi_id: name, kpi_name, category, last_value, per_term, display,
    last_computed_at: display.state === 'never' ? null : calcule }));
  return { items, categories: p.__empty ? [] : categoriesDe(roles), total: items.length, page: 1, page_size: 100, has_next: false };
}
export function kpiTrend(p, roles) {
  const k = KPIS.find((x) => x[0] === p.indicator_id) || refuser('Unknown KPI ID: ' + p.indicator_id, 404);
  permises(roles, k[2]);
  if (!k[4]) refuser('Cet indicateur ne se calcule pas par semestre.');
  return { indicator_id: k[0], periods: p.periods.map((period, i) => (i < 3 && k[5].state === 'value' ? { period, value: Math.round((k[3] - i * 0.3) * 100) / 100, display: { ...k[5], breakdown: [] } } : { period, value: 0, display: lit('empty', k[5].unit, 'Aucune donnée pour l’instant.') })) };
}
export function refreshKpis(p, roles) {
  const siennes = permises(roles, p.category);
  calcule = '2026-12-31 21:15:00';
  return { computed: KPIS.filter((k) => siennes.includes(k[2])).length, errors: 0 };
}

// ─── Les campagnes ─────────────────────────────────────────────────────────
const SUITES = { Brouillon: ['Planifiée', 'Annulée'], 'Planifiée': ['Ouverte', 'Annulée'], Ouverte: ['Close', 'Suspendue'], Suspendue: ['Ouverte'], Close: ['Archivée'], 'Annulée': [], 'Archivée': [] };
const ACTES = { 'Planifiée': 'Planifier', Ouverte: 'Ouvrir', Suspendue: 'Suspendre', Close: 'Clore', 'Annulée': 'Annuler', 'Archivée': 'Archiver' };
const LECTEURS = [QM, EM, GA, RF, DIR, SM];
const ACTEURS = [QM, EM, SM];
let horloge = 0;
const etu = (student, student_name, response = 'Non commencée', exemption = null) => ({ student, student_name, response, exemption });
const CLASSE = [['ETU-0101', 'Awa Sossa'], ['ETU-0102', 'Bola Adjovi'], ['ETU-0103', 'Cyr Houngbo'], ['ETU-0104', 'Dona Zinsou'], ['ETU-0105', 'Eli Kpadonou'], ['ETU-0106', 'Femi Agossa']];
const campagne = (n, statut, plus) => ({ name: 'EVAL-2026-000' + n, campaign_type: 'Finale', course: 'CRS-0' + n, course_name: 'Module ' + n, student_group: 'LIS-S5-A', academic_term: '2026-2027 (S1)', evaluation_scope: 'Module', status: statut,
  start_date: '2026-12-15', end_date: '2027-01-10', blocking_mode: 'Strict', publication_status: 'Publié', publication_warning: '', questionnaire_name: 'Évaluation des enseignements 2026-2027', instructor_name: null,
  review_comments: false, modified: '2026-12-15 08:00:00', eleves: CLASSE.map(([a, b], i) => etu(a, b, i < 2 ? 'Soumise' : i === 2 ? 'Brouillon' : 'Non commencée')), questions: [], mots: [], motsEtat: 'none', ...plus });
const note = (text, mean) => ({ text, category: 'Satisfaction', scale: 5, mean, distribution: [{ label: '3', count: 2 }, { label: '4', count: 5 }] });
const CAMPAGNES = [
  campagne(1, 'Ouverte', { course_name: 'Sécurité des réseaux' }),
  campagne(5, 'Ouverte', { course: 'CRS-01', course_name: 'Sécurité des réseaux', evaluation_scope: 'Enseignant', instructor_name: 'Rosine Hounkpè' }),
  campagne(2, 'Planifiée', { course_name: 'Bases de données avancées', campaign_type: 'Intermédiaire', start_date: '2027-01-12', end_date: '2027-01-26', eleves: CLASSE.map(([a, b]) => etu(a, b)) }),
  campagne(3, 'Close', { course_name: 'Administration système', start_date: '2026-11-02', end_date: '2026-11-16', eleves: CLASSE.map(([a, b]) => etu(a, b, 'Soumise')), review_comments: true, motsEtat: 'review',
    questions: [note('Les objectifs du module étaient-ils clairs ?', 3.71), { text: 'Le rythme vous convenait-il ?', category: 'Rythme', scale: null, mean: null, distribution: [{ label: 'Juste', count: 5 }, { label: 'Trop rapide', count: 2 }] }],
    mots: [{ name: 'AV-1', question: 'Que faudrait-il changer ?', text: 'Plus de travaux pratiques en début de module.' }, { name: 'AV-2', question: 'Que faudrait-il changer ?', text: 'Le support arrive trop tard.' }] }),
  campagne(4, 'Close', { course_name: 'Anglais technique', academic_term: '2025-2026 (S2)', start_date: '2026-05-04', end_date: '2026-05-18', eleves: CLASSE.map(([a, b], i) => etu(a, b, i < 3 ? 'Soumise' : 'Non commencée')) }),
];
const compte = (c) => c.eleves.filter((e) => e.response === 'Soumise').length;
const bloque = (c, e) => c.status === 'Ouverte' && c.blocking_mode === 'Strict' && e.response !== 'Soumise' && e.exemption === null;
const vue = ({ eleves, questions, mots, motsEtat, ...c }) => ({ ...c, target_count: eleves.length, response_count: compte({ eleves }) });

export function listCampaigns(p, roles) {
  garder(roles, LECTEURS);
  const terms = p.__empty ? [] : [...new Set(CAMPAGNES.map((c) => c.academic_term))];
  return { campaigns: p.__empty ? [] : CAMPAGNES.filter((c) => (!p.status || c.status === p.status) && (!p.academic_term || c.academic_term === p.academic_term)).map(vue), terms,
    statuses: Object.keys(SUITES), can_read_summary: un(roles, [EM, QM, SM]), can_sync: roles.includes(SM), questionnaire_ready: true };
}
const trouver = (p, roles, permis = LECTEURS) => { garder(roles, permis); return CAMPAGNES.find((c) => c.name === p.name) || refuser('Campagne introuvable.', 404); };
const aModifier = (p, roles) => {
  const c = trouver(p, roles, ACTEURS);
  if (p.modified && p.modified !== c.modified) refuser('Cette campagne a changé depuis que vous l’avez lue : rouvrez-la, puis refaites votre geste.', 409);
  return c;
};
function fiche(c, roles) {
  const finie = ['Close', 'Archivée'].includes(c.status);
  const relit = un(roles, [QM, SM]);
  const resultats = !finie ? { state: 'open', questions: [] } : c.questions.length ? { state: 'published', questions: c.questions } : { state: 'hidden', questions: [] };
  const mots = !finie ? { state: 'open', items: [] } : c.motsEtat === 'review' ? { state: 'review', items: relit ? c.mots : [], waiting: c.mots.length, can_publish: relit } : { state: c.motsEtat, items: c.mots };
  return { ...vue(c), acts: un(roles, ACTEURS) ? SUITES[c.status].map((s) => ({ status: s, label: ACTES[s] })) : [], can_exempt: un(roles, ACTEURS) && !['Brouillon', 'Annulée', 'Archivée'].includes(c.status),
    can_choose_review: relit && !finie && c.status !== 'Annulée', students: un(roles, [...ACTEURS, GA]) ? c.eleves.map((e) => ({ ...e, is_blocked: bloque(c, e) })) : null,
    results: un(roles, [QM, DIR, RF, SM]) ? resultats : null, comments: un(roles, [QM, DIR, SM]) ? mots : null };
}
const garde = (c, roles) => { c.modified = '2026-12-31 21:00:' + String(horloge += 1).padStart(2, '0'); return fiche(c, roles); };

export const getCampaign = (p, roles) => fiche(trouver(p, roles), roles);
export function setCampaignStatus(p, roles) {
  const c = aModifier(p, roles);
  if (!SUITES[c.status].includes(p.status)) refuser('Une campagne « ' + c.status + ' » ne peut pas passer à « ' + p.status + ' ».');
  if (p.status === 'Ouverte' && p.end_date) c.end_date = p.end_date;
  c.status = p.status;
  return garde(c, roles);
}
export function setExemption(p, roles) {
  const c = aModifier(p, roles);
  if (String(p.reason || '').trim().length < 5) refuser('Écrivez le motif de la dispense.');
  (c.eleves.find((e) => e.student === p.student) || refuser('Cet étudiant n’est pas dans le groupe de la campagne.')).exemption = p.reason;
  return garde(c, roles);
}
export function removeExemption(p, roles) {
  const c = aModifier(p, roles);
  (c.eleves.find((e) => e.student === p.student && e.exemption !== null) || refuser('Cet étudiant n’est pas dispensé.')).exemption = null;
  return garde(c, roles);
}
export function setCommentReview(p, roles) {
  garder(roles, [QM, SM]);
  const c = aModifier(p, roles);
  c.review_comments = !!p.review;
  return garde(c, roles);
}
export function publishComments(p, roles) {
  const c = trouver(p, roles, [QM, SM]);
  if (c.motsEtat !== 'review') refuser('Aucun commentaire n’attend de relecture.');
  c.mots = c.mots.filter((m) => !(p.excluded || []).includes(m.name));
  c.motsEtat = c.mots.length ? 'published' : 'none';
  return garde(c, roles);
}
const AN = { 'AY-2026': '2026-2027', 'AY-2025': '2025-2026' };   // les années du simulacre portent un code, celles du serveur leur nom
export function getSummary(p, roles) {
  garder(roles, [EM, QM, SM]);
  const closes = CAMPAGNES.filter((c) => ['Close', 'Archivée'].includes(c.status) && AN[p.academic_year] === c.academic_term.slice(0, 9));
  const [vus, attendus] = [closes.reduce((s, c) => s + compte(c), 0), closes.reduce((s, c) => s + c.eleves.length, 0)];
  const notees = closes.filter((c) => c.questions.length);
  const moyenne = notees.length ? 3.71 : null;
  return { kpis: [{ code: 'TE-KPI-01', value: attendus ? vus / attendus : 0, detail: { total_responses: vus, total_targets: attendus, campaigns_counted: closes.length } }, { code: 'TE-KPI-02', value: moyenne, detail: {} },
    { code: 'TE-KPI-03', value: notees.map((c) => ({ course: c.course_name, avg_score: moyenne })), detail: {} }, { code: 'TE-KPI-05', value: { total_verbatims: closes.reduce((s, c) => s + c.mots.length, 0) }, detail: {} }] };
}
export const runFullSync = (roles) => { garder(roles, [SM]); return { referentials: { synced: 0, skipped: CAMPAGNES.length, errors: 0 }, campaigns_exposed: 1 }; };
export const syncStudent = (p, roles) => { garder(roles, [SM]); return { status: 'success', student: p.student_name }; };

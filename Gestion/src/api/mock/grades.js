/**
 * S1 — MANDAT-39, lot 7 : le simulacre des moyennes de module, aux formes de `s1_evaluations` et de
 * `module_grade.validate_module_average`. Une validation se relit. Noms fictifs.
 */
const refus = (message) => { throw Object.assign(new Error(message), { code: 'SERVER_ERROR', status: 417 }); };
const ligne = (student, student_name, reste) => ({ student, student_name, academic_status: 'ACT', academic_status_label: 'Actif',
  status: 'complete', proposed_average: null, missing: [], variants: null, current: null, locked_reason: null, ...reste });
const EXAMEN = { component: 'DE', modality: 'Devoir Encadré / Examen Final (DE/EF)', weight_percent: 60 };
const MODULES = [
  { course: 'INF-204', course_name: 'Programmation objet', module_code: 'INF-204', student_group: 'LINFO-L2-A', integrated: ['CC', 'DE'], waiting: [], rows: [
    ligne('ETU-24-0188', 'Fabrice Ahodékon', { proposed_average: 13.8 }),
    ligne('ETU-24-0147', 'Rachelle Gbaguidi', { proposed_average: 11.25 }),
    ligne('ETU-23-0091', 'Mariam Issa', { status: 'incomplete', missing: [EXAMEN], variants: { if_unjustified: 4.8, if_excused: null } }),
    ligne('ETU-24-0203', 'Yasmine Toko', { proposed_average: 9.5, locked_reason: 'La note de rattrapage est saisie : la moyenne de la session principale ne se valide plus.',
      current: { module_average: 12, is_adjusted: 0, adjustment_reason: null, is_retake_result: 1, validated_by: 'Edwige Mensah', validated_at: '2027-02-09 10:12:00' } }),
  ] },
  { course: 'MAT-118', course_name: 'Probabilités', module_code: 'MAT-118', student_group: 'LINFO-L2-A', integrated: ['CC'], waiting: ['DE'], rows: [
    ligne('ETU-24-0188', 'Fabrice Ahodékon', { status: 'incomplete', missing: [EXAMEN], variants: { if_unjustified: 5.6, if_excused: null } }),
  ] },
];
const trouver = (p) => MODULES.find((m) => m.course === p.course && m.student_group === p.student_group) || refus('Module introuvable : ' + p.course + '.');

export function listModuleAverages(p) {
  if (p.__empty) return { items: [], truncated: false };
  const q = String(p.query || '').trim().toLowerCase();
  return { truncated: false, items: MODULES.filter((m) => (m.course_name + ' ' + m.module_code + ' ' + m.student_group).toLowerCase().includes(q)).map(({ rows, ...m }) => ({ ...m, academic_year: '2026-2027', student_count: rows.length, validated_count: rows.filter((r) => r.current).length, corrections: accordees(m).map((c) => c.name) })) };
}
// S2 — MANDAT-41, lot 33 : les corrections accordées qu'aucune validation n'a encore reprises (le contrôle continu pèse 40 %, ici).
const accordees = (m) => DEMANDES.filter((d) => d.status === 'Acceptée' && d.to_apply && d.course === m.course);
const corriger = (r, m) => {
  const corrections = accordees(m).filter((c) => c.student === r.student).map((c) => ({ name: c.name, component: c.evaluation_component, previous: c.current_grade, granted: c.requested_grade, decision_at: c.decision_at }));
  return { ...r, corrections, corrected_average: corrections.length && r.status === 'complete' ? Math.round((r.proposed_average + 0.4 * (corrections[0].granted - corrections[0].previous)) * 100) / 100 : null };
};
export function getModuleAverages(p) {
  const m = trouver(p);
  return { course: m.course, student_group: m.student_group, course_name: m.course_name, academic_year: '2026-2027', academic_term: 'Semestre 3',
    duplicated_components: [], waiting: [...m.waiting], rows: m.rows.map((r) => corriger(r, m)) };
}
export function validateModuleAverage(p) {
  const m = trouver(p);
  const decisions = JSON.parse(p.decisions);
  for (const d of decisions) { // tout ou rien, comme le serveur
    const r = m.rows.find((x) => x.student === d.student);
    if (r && (r.status !== 'complete' || d.module_average !== r.proposed_average) && !d.reason) refus('Ajustement pour ' + d.student + ' : le MOTIF est obligatoire.');
  }
  return { course: m.course, student_group: m.student_group, rows: decisions.map((d) => {
    const r = m.rows.find((x) => x.student === d.student);
    if (!r) return { student: d.student, status: 'not_in_roster' };
    r.current = { module_average: d.module_average, is_adjusted: d.reason ? 1 : 0, adjustment_reason: d.reason || null, is_retake_result: 0, validated_by: 'Edwige Mensah', validated_at: '2027-02-10 09:00:00' };
    for (const c of accordees(m)) if (c.student === d.student) c.to_apply = 0;
    return { student: d.student, status: 'validated', is_adjusted: r.current.is_adjusted };
  }) };
}

/* ─── Lot 8 : demandes de modification de note, échéances de saisie ─── */
const dem = (name, reste) => ({ name, status: 'Soumise', academic_status: 'ACT', academic_status_label: 'Actif', course: 'INF-204', course_name: 'Programmation objet', module_code: 'INF-204',
  evaluation_component: 'CC', case_type: 'Erreur de saisie', instructor_name: 'K. Adjovi', jury_already_passed: 0, is_urgent: 0, locked_reason: null, decision_reason: null, decision_by: null, decision_at: null, ...reste });
const DEMANDES = [
  dem('GMOD-0001', { student: 'ETU-24-0188', student_name: 'Fabrice Ahodékon', current_grade: 9, requested_grade: 12.5, reason: 'Total mal reporté : la page 3 n’était pas comptée.', submitted_at: '2027-02-04 09:12:00' }),
  dem('GMOD-0002', { student: 'ETU-23-0091', student_name: 'Mariam Issa', evaluation_component: 'DE', current_grade: 11, requested_grade: 13, case_type: 'Réclamation étudiant',
    reason: 'L’étudiante conteste la question 4.', submitted_at: '2027-02-06 15:40:00', jury_already_passed: 1, is_urgent: 1, locked_reason: 'Le jury a clos ce semestre (DELIB-3) : la moyenne ne change plus.' }),
];
const ouverte = (r) => ['Soumise', 'En traitement'].includes(r.status);
export function listModificationRequests(p) {
  if (p.__empty) return { items: [], truncated: false };
  return { truncated: false, items: DEMANDES.filter((r) => ouverte(r) !== !!Number(p.decided)).map((r) => ({ ...r })) };
}
export function decideModification(p) {
  const r = DEMANDES.find((x) => x.name === p.name) || refus('Demande introuvable : ' + p.name + '.');
  if (!ouverte(r)) refus('Transition de décision non autorisée : ' + r.status + ' → ' + p.decision + '.');
  if (p.decision === 'Rejetée' && !p.reason) refus('Le motif de décision est obligatoire pour un rejet.');
  Object.assign(r, { status: p.decision, decision_reason: p.reason || null }, p.decision === 'En traitement' ? {} : { decision_by: 'Edwige Mensah', decision_at: '2027-02-10 09:00:00', to_apply: p.decision === 'Acceptée' && !r.locked_reason ? 1 : 0 });
  return { name: r.name, status: r.status, decision_by: r.decision_by, decision_at: r.decision_at, decision_reason: r.decision_reason };
}

const ech = (course, course_name, poids, dates = {}) => ({ course, course_name, module_code: course, program: 'LINFO', academic_term: 'Semestre 3',
  components: ['CC', 'TP', 'PJ', 'DE'].map((component) => ({ component, deadline: dates[component] || null, weight_percent: poids[component] || null })) });
const ECHEANCES = [ech('INF-204', 'Programmation objet', { CC: 40, DE: 60 }, { CC: '2027-01-20' }), ech('MAT-118', 'Probabilités', { CC: 30, PJ: 20, DE: 50 })];
export function listModuleDeadlines(p) {
  const q = String(p.query || '').trim().toLowerCase();
  return { default_days: 17, truncated: false, items: p.__empty ? [] : ECHEANCES.filter((m) => (m.course_name + ' ' + m.module_code + ' ' + m.program).toLowerCase().includes(q))
    .map((m) => ({ ...m, components: m.components.map((c) => ({ ...c })) })) };
}
export function setModuleDeadline(p) {
  const m = ECHEANCES.find((x) => x.course === p.course) || refus('Module introuvable : ' + p.course + '.');
  const c = m.components.find((x) => x.component === p.evaluation_component) || refus('Composante invalide : ' + p.evaluation_component + ' (attendu : CC, TP, PJ, DE).');
  c.deadline = p.deadline_date || null;
  return { course: m.course, fieldname: 'custom_deadline_' + c.component.toLowerCase(), deadline: c.deadline };
}

/**
 * SIMULACRE (MANDAT-16, L4-E) — les formes des lectures et des actes des reliquats (DEC-370 ;
 * `services/academic/ue_debt.py`), reprises de la maquette validée ([PAUSE-1B], `VERDICT-MANDAT-16-PC1C.md`).
 *
 * Le monde du simulacre : « nous sommes le 10 septembre 2026 » ; 2025-2026 est close (jurys de juin et juillet 2026) ;
 * la rentrée 2026-2027 a eu lieu le 1er septembre 2026. Les reliquats du travail compensatoire et des conditions
 * avaient donc pour échéance le 1er septembre 2026 (DEC-370 (3) : la rentrée suivante) ; ceux d'une session
 * supplémentaire, la fin de 2026-2027 (Q10). Chaque personne a son nom à côté de son compte (Q18 de MANDAT-14).
 * Bascules d'URL (simulacre seulement) : `?as=ga|em|de|direction` (le lecteur), `?etat=vide|close`.
 */
const q = (k) => (typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k));

const LGL = { program: 'L-GL', program_label: 'Licence Génie logiciel' };
const N = '2025-2026';
const RENTREE = '2026-09-01';
const FIN_N1 = '2027-07-31';
const DELIB = { deliberation: 'DELIB-2026-00041', deliberation_label: 'Jury de L1 Génie logiciel, 2025-2026 (S2), clos le 9 juillet 2026' };
const GA = { by: 'r.akpovi@lanem.bj', name: 'Rachelle Akpovi' };
const EM = { by: 'e.mensah@lanem.bj', name: 'Edwige Mensah' };
const DE = { by: 's.kouassi@lanem.bj', name: 'Serge Kouassi' };

const ACTS = {
  Prescrit: [
    { act: 'record_debt_result', label: 'Saisir le résultat', roles: ['Education Manager'] },
    { act: 'withdraw_debt', label: 'Retirer la prescription', roles: ['Gestionnaire académique'] },
  ],
  'Résultat saisi': [
    { act: 'validate_debt_result', label: 'Valider le résultat', roles: ['Directeur des Études', 'Direction'] },
    { act: 'return_debt_result', label: 'Renvoyer la saisie', roles: ['Directeur des Études', 'Direction'] },
  ],
};

function ligne(base) {
  return {
    ...LGL, academic_year: N, ...DELIB, prescribed_by: GA.by, prescribed_by_name: GA.name, prescribed_on: '2026-07-15',
    outcome: null, result_grade: null, module_grades: [], evidence: null, evidence_label: null, result_reason: null,
    entered_by: null, entered_by_name: null, entered_on: null, validated_by: null, validated_by_name: null,
    validated_on: null, return_reason: null, consequence: null, consequence_label: null, consequence_by_name: null,
    consequence_on: null, consequence_reason: null, effect: null, consequence_if_pronounced: null, ...base,
  };
}

const RELIQUATS = [
  ligne({
    name: 'RLQ-2026-00001', student: 'ETU-25-0133', student_name: 'Akossiwa Dossou',
    jury_decision: 'PCO', jury_decision_label: 'Passage conditionnel (Art. 33.4)', student_status: 'PCO', student_status_label: 'Passage conditionnel',
    ue_result: 'URES-2026-00412', course_ue: 'LGL-S2-03', ue_label: 'Algorithmique avancée', ue_average: 10.5, ects_credits: 6,
    route: 'Travail compensatoire', condition_text: null, deadline: RENTREE,
    status: 'Résultat saisi', status_label: 'Résultat saisi — à valider',
    outcome: 'Validée', result_grade: 13.0, evidence: '/private/files/rlq-2026-00001-rapport-projet.pdf',
    evidence_label: 'Rapport du projet compensatoire, évalué par M. Hounkpe (PDF)', result_reason:
      'Projet compensatoire « Tri externe » rendu le 28 août 2026, évalué 13/20 par l’enseignant de l’UE.',
    entered_by: EM.by, entered_by_name: EM.name, entered_on: '2026-08-31',
    effect: { ects_grade: 'E', ects_earned: 6, kept_average: 10.5, is_validated: true,
      status_change: 'PCO → ACT : c’est son dernier reliquat ouvert ; la dette est soldée.' },
  }),
  ligne({
    name: 'RLQ-2026-00002', student: 'ETU-25-0140', student_name: 'Koffi Agbo',
    jury_decision: 'PRE', jury_decision_label: 'Passage avec reliquats (Art. 33.3)', student_status: 'ACT', student_status_label: 'Actif',
    ue_result: 'URES-2026-00431', course_ue: 'LGL-S2-05', ue_label: 'Bases de données', ue_average: 9.0, ects_credits: 4,
    route: 'Session supplémentaire', condition_text: null, deadline: FIN_N1,
    status: 'Prescrit', status_label: 'Prescrit',
    modules_of_ue: [{ course: 'LGL-S2-05-M1', course_label: 'Modélisation relationnelle', original_grade: 8.5 },
      { course: 'LGL-S2-05-M2', course_label: 'SQL', original_grade: 9.5 }],
    exam_hint: 'Épreuve normale de l’UE dans la session ordinaire 2026-2027 (juin 2027) ; la scolarité vous y convoque.',
  }),
  ligne({
    name: 'RLQ-2026-00003', student: 'ETU-25-0152', student_name: 'Mariam Sanni',
    jury_decision: 'PCO', jury_decision_label: 'Passage conditionnel (Art. 33.4)', student_status: 'PCO', student_status_label: 'Passage conditionnel',
    ue_result: 'URES-2026-00455', course_ue: 'LGL-S2-07', ue_label: 'Anglais professionnel', ue_average: 9.5, ects_credits: 3,
    route: 'Condition', condition_text: 'Un score TOEIC d’au moins 650 avant la rentrée.', deadline: RENTREE,
    status: 'Prescrit', status_label: 'Prescrit — échéance passée',
    consequence_if_pronounced: { consequence: 'Passage refusé (Art. 33.4)', status_change: 'PCO → RED',
      enrollment_note: 'Son inscription 2026-2027 en L2 est à reprendre par la scolarité (en L1) : hors de cet acte.' },
  }),
  ligne({
    name: 'RLQ-2026-00004', student: 'ETU-25-0161', student_name: 'Rodrigue Hounsa',
    jury_decision: 'PRE', jury_decision_label: 'Passage avec reliquats (Art. 33.3)', student_status: 'ACT', student_status_label: 'Actif',
    ue_result: 'URES-2026-00470', course_ue: 'LGL-S2-02', ue_label: 'Réseaux', ue_average: 11.0, ects_credits: 4,
    route: 'Travail compensatoire', condition_text: null, deadline: RENTREE,
    status: 'Soldé', status_label: 'Soldé',
    outcome: 'Validée', result_grade: 12.5, evidence: '/private/files/rlq-2026-00004-tp.pdf',
    evidence_label: 'TP de configuration réseau, évalué (PDF)', result_reason: 'TP rendu le 20 août 2026, évalué 12,5/20.',
    entered_by: EM.by, entered_by_name: EM.name, entered_on: '2026-08-21',
    validated_by: DE.by, validated_by_name: DE.name, validated_on: '2026-08-24',
  }),
];

const today = '2026-09-10';
function decorer(r) {
  const reader = q('as');
  const roles = reader === 'ga' ? ['Gestionnaire académique'] : reader === 'de' ? ['Directeur des Études']
    : reader === 'direction' ? ['Direction'] : reader === 'em' ? ['Education Manager']
    : ['Gestionnaire académique', 'Education Manager'];
  const echue = r.status === 'Prescrit' && r.deadline < today;
  const acts = (ACTS[r.status] || []).filter((a) => a.roles.some((x) => roles.includes(x)));
  const blocked = [];
  // La séparation des tâches : celle qui a saisi ne valide pas (DEC-370 (2)).
  if (r.status === 'Résultat saisi' && r.entered_by === (roles.includes('Education Manager') ? EM.by : null)) {
    blocked.push({ act: 'validate_debt_result', reason: 'Vous avez saisi ce résultat : la validation revient à une autre personne de la direction (DEC-370 (2)).' });
  }
  if (echue && (roles.includes('Directeur des Études') || roles.includes('Direction'))) {
    acts.push({ act: 'pronounce_debt_consequence', label: 'Prononcer la conséquence', roles: ['Directeur des Études', 'Direction'] });
  }
  return { ...r, deadline_passed: echue, available_acts: acts, blocked_acts: blocked };
}

/* ── ue_debt.list_debts(academic_year?, status?) ───────────────────────────────────────────────────────────────
 * Les reliquats, avec les noms des acteurs, l'échéance figée, ce que le lecteur peut faire maintenant. */
export function listDebts() {
  if (q('etat') === 'vide') return { items: [], count: 0, counts: {}, overdue: 0 };
  const items = RELIQUATS.map(decorer);
  const counts = {};
  for (const r of items) counts[r.status] = (counts[r.status] || 0) + 1;
  return { items, count: items.length, counts, overdue: items.filter((r) => r.deadline_passed).length };
}

/* ── ue_debt.list_debt_candidates(deliberation) ─────────────────────────────────────────────────────────────────
 * Les décisions PRE et PCO d'une délibération CLOSE, avec les UE non validées de chaque étudiant pour l'année et le
 * programme ; les seuils de l'Art. 33.3 sont MONTRÉS (Q13 : le jury est souverain, Art. 31.2). */
export function listDebtCandidates() {
  return {
    ...DELIB, academic_year: N, ...LGL,
    default_deadlines: { 'Travail compensatoire': RENTREE, Condition: RENTREE, 'Session supplémentaire': FIN_N1 },
    deadline_source: 'Rentrée 2026-2027 : le 1er septembre 2026 (début de l’année académique). Session supplémentaire : la fin de 2026-2027, le 31 juillet 2027.',
    items: [
      { student: 'ETU-25-0177', student_name: 'Sena Adjovi', jury_decision: 'PRE', jury_decision_label: 'Passage avec reliquats (Art. 33.3)',
        annual_average: 12.4, decision_reason: 'Dette de 5 ECTS, aucune UE sous 8.',
        thresholds: [{ label: 'Dette ≤ 6 ECTS', value: '5 ECTS', ok: true }, { label: 'Aucune UE sous 8/20', value: 'plus basse : 9,0', ok: true },
          { label: 'Moyenne annuelle ≥ 12/20', value: '12,40', ok: true }],
        debts: [
          { ue_result: 'URES-2026-00488', course_ue: 'LGL-S1-04', ue_label: 'Probabilités', ue_average: 9.0, ects_credits: 3, prescribed: null },
          { ue_result: 'URES-2026-00489', course_ue: 'LGL-S2-06', ue_label: 'Systèmes d’exploitation', ue_average: 10.5, ects_credits: 2, prescribed: null },
        ] },
      { student: 'ETU-25-0133', student_name: 'Akossiwa Dossou', jury_decision: 'PCO', jury_decision_label: 'Passage conditionnel (Art. 33.4)',
        annual_average: 10.9, decision_reason: 'Dette de 6 ECTS ; condition fixée par le jury.',
        thresholds: [],
        debts: [{ ue_result: 'URES-2026-00412', course_ue: 'LGL-S2-03', ue_label: 'Algorithmique avancée', ue_average: 10.5, ects_credits: 6, prescribed: 'RLQ-2026-00001', route: 'Travail compensatoire', deadline: '2026-09-01' }] },
    ],
  };
}

/* ── ue_debt.list_debt_deliberations(academic_year) ──────────────────────────────────────────────────────────────
 * Revue du lot 7 : les délibérations CLOSES qui portent un PRE ou un PCO — l'identification seule, sous la garde des
 * lectures des reliquats (le gestionnaire académique n'a pas `deliberation.list_deliberations`). */
export function listDebtDeliberations() {
  return { items: [{ name: DELIB.deliberation, program: 'LGL', program_label: 'Licence Génie logiciel',
    academic_level: 'LGL-L1', academic_level_label: 'L1', academic_year: N, academic_term: `${N} (S2)`,
    deliberation_date: '2026-07-09' }] };
}

/* ── les actes (l'écran relit la liste après chacun) ───────────────────────────────────────────────────────────── */
export const prescribeDebt = (p) => ({ name: 'RLQ-2026-00005', status: 'Prescrit', ...p });
export const withdrawDebt = (p) => ({ name: p.debt, status: 'Retiré' });
export const recordDebtResult = (p) => ({ name: p.debt, status: 'Résultat saisi' });
export const validateDebtResult = (p) => ({ name: p.debt, status: 'Soldé' });
export const returnDebtResult = (p) => ({ name: p.debt, status: 'Prescrit' });
export const pronounceDebtConsequence = (p) => ({ name: p.debt, status: 'Non soldé' });

/* ── G-E6 · year_closure.get_year_status(academic_year) — LA FORME DU SERVEUR (`services/academic/year_closure.py`) :
 * `academic_year`, `current_academic_year`, `closed`, `early_closure`, `running_terms[]`, `history[]` avec
 * `acted_by_name`. Rien d'autre : l'écran ne montre que ce que le serveur rend (D-FRONT-CLOTURE-LECTURE-01).
 * `?etat=close` : l'année 2025-2026, close ; sinon 2026-2027, qui court. */
export function yearStatus() {
  if (q('etat') === 'close' || q('etat') === 'rouvrir') {
    return { academic_year: '2025-2026', current_academic_year: '2026-2027', closed: true, early_closure: false,
      running_terms: [],
      history: [{ name: 'AYC-2026-00003', action: 'Clôture', acted_by: 'k.dossou@lanem.bj', acted_by_name: 'Kodjo Dossou',
        acted_on: '2026-07-20', reason: null, new_current_year: '2026-2027' }] };
  }
  return { academic_year: '2026-2027', current_academic_year: '2026-2027', closed: false, early_closure: false,
    running_terms: [{ academic_term: '2026-2027 (S1)', term_end_date: '2027-01-31' }, { academic_term: '2026-2027 (S2)', term_end_date: '2027-07-31' }],
    history: [] };
}
export const reopenYear = (p) => ({ academic_year: p.academic_year, action: 'Réouverture' });

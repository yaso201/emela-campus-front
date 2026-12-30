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
  return { truncated: false, items: MODULES.filter((m) => (m.course_name + ' ' + m.module_code + ' ' + m.student_group).toLowerCase().includes(q)).map(({ rows, ...m }) => ({ ...m, academic_year: '2026-2027', student_count: rows.length, validated_count: rows.filter((r) => r.current).length })) };
}
export function getModuleAverages(p) {
  const m = trouver(p);
  return { course: m.course, student_group: m.student_group, course_name: m.course_name, academic_year: '2026-2027', academic_term: 'Semestre 3',
    duplicated_components: [], waiting: [...m.waiting], rows: m.rows.map((r) => ({ ...r })) };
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
    return { student: d.student, status: 'validated', is_adjusted: r.current.is_adjusted };
  }) };
}

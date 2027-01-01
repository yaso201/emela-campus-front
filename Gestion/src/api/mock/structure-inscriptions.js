/**
 * S1 — MANDAT-40, lot 3 · le simulacre du guichet : il garde les inscriptions le temps de la page, parce que l'écran relit
 * après chaque acte et dit ce qu'il relit. Les phrases de refus sont celles de `structure_ref_inscriptions.py`.
 */
import { searchPeople } from './fixtures-l4c.js';
import { programDetail } from './fixtures-charpente.js';

const refus = (message) => Object.assign(new Error(message), { code: 'VALIDATION', status: 417 });
const ANNEE = '2026-2027';
const M = (course, course_name, ue, ue_name, s, debt = false) => ({ course, course_name, ue, ue_name,
  academic_term: ANNEE + ' (S' + s + ')', academic_level: 'LIS-L1', debt });
const MODULES = [
  M('Algorithmique', 'Algorithmique', 'LIS-S1-01', 'Bases de la programmation', 1),
  M('Programmation Python', 'Programmation Python', 'LIS-S1-01', 'Bases de la programmation', 1),
  M('Algèbre linéaire', 'Algèbre linéaire', 'LIS-S1-02', 'Mathématiques', 1),
  M('Réseaux', 'Réseaux', 'LIS-S2-01', 'Systèmes et réseaux', 2),
];
const MHC = [
  { name: 'MHC-LIS-S1-O01', mhc_code: 'MHC-LIS-S1-O01', mhc_name: 'Anglais général', mhc_type: 'Obligatoire', academic_term: ANNEE + ' (S1)' },
  { name: 'MHC-LIS-S2-F01', mhc_code: 'MHC-LIS-S2-F01', mhc_name: 'TOEIC', mhc_type: 'Facultatif', academic_term: ANNEE + ' (S2)' },
];

const etat = {};  // étudiant → { pes, mhc }
let suite = 0;
const retraits = [];
const ce = (m) => ({ name: 'CE-MOCK-' + (suite += 1), course: m.course, course_name: m.course_name, ue: m.ue, ue_name: m.ue_name, enrollment_date: '2026-10-05' });
const pe = (program, annee, niveau, courses, plus = {}) => {
  const fiche = programDetail({ program });
  return { name: 'PE-MOCK-' + (suite += 1), program: fiche.name, program_label: fiche.program_name, academic_year: annee, academic_term: null,
    academic_level: niveau, academic_level_label: fiche.levels.find((l) => l.name === niveau)?.level_name || niveau,
    pathway: null, year_closed: false, enrollment_date: '2026-10-05', courses, ...plus };
};
function de(student) {
  const e = student && searchPeople({ query: student, kind: 'student' }).students.find((x) => x.student === student);
  if (!e) throw Object.assign(new Error('Étudiant inconnu : ' + (student || '—') + '.'), { code: 'NOT_FOUND', status: 404 });
  etat[student] ||= { pes: [
    pe('LIS', ANNEE, 'LIS-L1', MODULES.slice(0, 2).map(ce)),
    pe('LIS', '2024-2025', 'LIS-L1', [ce(MODULES[2])], { year_closed: true }),
  ], mhc: [] };
  return { e, s: etat[student] };
}
const peNommee = (nom) => Object.values(etat).flatMap((s) => s.pes).find((p) => p.name === nom);

export function inscriptionsDe(p) {
  const { e, s } = de(p.student);
  return structuredClone({
    student: { name: e.student, student_name: e.student_name, person_id: e.person_id, program: 'LIS', program_label: e.program_label || e.program,
      academic_level: e.academic_level, academic_level_label: e.academic_level_label || e.academic_level,
      academic_status: e.academic_status, academic_status_label: e.academic_status_label },
    blocked_reason: e.academic_status && e.academic_status !== 'ACT' ? 'Étudiant au statut « ' + (e.academic_status_label || e.academic_status) + ' » : aucune inscription ne s’ouvre.' : null,
    program_enrollments: p.__empty ? [] : s.pes, mhc_enrollments: p.__empty ? [] : s.mhc });
}
export function choixDe(p) {
  const cible = peNommee(p.program_enrollment);
  const suivies = Object.values(etat).find((s) => s.pes.includes(cible))?.mhc || [];
  return { program_enrollment: p.program_enrollment, courses: MODULES.filter((m) => !cible.courses.some((c) => c.course === m.course)),
    mhc: MHC.filter((m) => !suivies.some((x) => x.mhc_module === m.name)) };
}
export function inscrireProgramme(p) {
  const { s } = de(p.student);
  const deja = s.pes.find((x) => x.program === p.program && x.academic_year === p.academic_year && x.academic_term === (p.academic_term || null));
  if (deja) throw refus('Cet étudiant est déjà inscrit à cette filière pour cette année et ce semestre (' + deja.name + ').');
  const neuve = pe(p.program, p.academic_year, p.academic_level, MODULES.map(ce), { academic_term: p.academic_term || null, pathway: p.pathway || null });
  s.pes.unshift(neuve);
  return { name: neuve.name, docstatus: 1, code_inscription: null, badge_missing: true, courses_enrolled: neuve.courses.length, level_missing: false };
}
export function inscrireModule(p) {
  const cible = peNommee(p.program_enrollment);
  const c = ce(MODULES.find((m) => m.course === p.course));
  cible.courses.push(c);
  return { name: c.name, groups_joined: [c.course], groups_not_joined: [], groups_to_choose: [[c.course + ' — TD 1', c.course + ' — TD 2']] };
}
export function retirerModule(p) {
  const cible = Object.values(etat).flatMap((s) => s.pes).find((x) => x.courses.some((c) => c.name === p.course_enrollment));
  if (!cible) throw refus('Inscription au module inconnue : ' + p.course_enrollment + '. Elle a peut-être déjà été retirée.');
  const [c] = cible.courses.splice(cible.courses.findIndex((x) => x.name === p.course_enrollment), 1);
  const groupe = c.course + ' — TD 1';
  const student = Object.keys(etat).find((k) => etat[k].pes.includes(cible));
  retraits.unshift({ name: 'IL-MOCK-' + (suite += 1), source_name: c.name, creation: '2026-12-30 10:00:00',
    pivots: { student, course: c.course, withdrawn_on: '2026-12-30 10:00:00', reason: p.reason } });
  return { withdrawn: true, orphan_log: 'IL-MOCK', groups_left: cible.year_closed ? [] : [groupe],
    groups_not_left: cible.year_closed ? [{ group: groupe, reason: 'année close' }] : [] };
}
export function inscrireMhc(p) {
  const { s } = de(p.student);
  const m = MHC.find((x) => x.name === p.mhc_module);
  const nom = 'MHCE-' + p.student + '-' + m.name;
  s.mhc.push({ ...m, name: nom, mhc_module: m.name, status: 'Inscrit', enrollment_date: '2026-10-05' });
  return { name: nom };
}
/** `run_pedagogical_enrollment` : les MHC obligatoires et les groupes manquants de l'inscription la plus récente. */
export function completer(p) {
  const { s } = de(p.student);
  const neuves = MHC.filter((m) => m.mhc_type === 'Obligatoire' && !s.mhc.some((x) => x.mhc_module === m.name));
  for (const m of neuves) inscrireMhc({ student: p.student, mhc_module: m.name });
  return { ues_enrolled: 0, courses_enrolled: 0, mhc_enrolled: neuves.length, groups_added: 1, errors: [], program_enrollment: s.pes[0]?.name };
}
export const orphelins = (p) => (p.__empty ? [] : structuredClone(retraits));

// Lot 15 : trois passages, un retour de congé, un réorienté ; chaque acte retire sa ligne.
const LIS = { program: 'LIS', program_label: 'Licence Ingénierie des Systèmes', last_year: '2025-2026', academic_status: 'ACT', academic_status_label: 'Actif', blocked_reason: null };
const passage = (student, student_name, plus = {}) => ({ kind: 'deliberation', key: student, student, student_name, ...LIS, current_level: 'LIS-L1',
  deliberation: 'DELIB-2026-S2-LIS', academic_term: '2025-2026 (Semestre 2)', decision: 'APD', decided_on: '2026-09-12', year_decided: true,
  suggested_level: 'LIS-L2', level_note: 'Passage au niveau suivant.', ...plus });
let attendus = [
  passage('E26P100101A', 'Aïcha Dossou'),
  passage('E26P100102B', 'Bruno Kpodar', { decision: 'RED', academic_status: 'RED', academic_status_label: 'Redoublant', suggested_level: 'LIS-L1', level_note: 'Redoublement : même niveau.' }),
  passage('E26P100103C', 'Clarisse Hounsa', { current_level: 'LIS-L3', suggested_level: null, level_note: 'Dernier niveau de la filière : la suite est la diplomation.' }),
  { kind: 'leave', key: 'COA-2026-0007', student: 'E25P100044D', student_name: 'Didier Ahoyo', ...LIS, last_year: '2024-2025', current_level: 'LIS-L2',
    from_date: '2025-10-01', to_date: '2026-09-30', resume_date: '2026-10-05', year_decided: null, suggested_level: 'LIS-L2', level_note: 'Reprise au niveau interrompu.' },
];
let reorientes = [{ key: 'REO-2026-0003', student: 'E25P100071F', student_name: 'Fatou Bello', origin_label: 'Cycle préparatoire', target_label: LIS.program_label,
  academic_year: ANNEE, academic_term: null, decided_on: '2026-09-20' }];
export const reinscriptions = (p) => structuredClone({ academic_year: p.academic_year, previous_year: '2025-2026', year_closed: false,
  terms: [p.academic_year + ' (Semestre 1)', p.academic_year + ' (Semestre 2)'],
  levels: { LIS: ['L1', 'L2', 'L3'].map((n, i) => ({ name: 'LIS-' + n, level_name: 'Licence ' + (i + 1) })) },
  items: p.__empty ? [] : attendus, reoriented: p.__empty ? [] : reorientes });
export function reinscrire(p) {
  const cible = attendus.find((x) => x.key === (p.leave_request || p.student));
  if (!cible) throw refus('Cet étudiant n’attend plus de réinscription.');
  attendus = attendus.filter((x) => x !== cible);
  return { name: 'PE-' + cible.student, created: true, student: cible.student, program: cible.program };
}
export function constaterRentree(p) {
  reorientes = reorientes.filter((x) => x.key !== p.reorientation);
  return { student: p.reorientation, status: 'ACT', changed: true };
}

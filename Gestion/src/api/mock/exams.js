/**
 * S1 — MANDAT-39, lot 7 : le simulacre des épreuves, aux formes de `s1_evaluations.list_exam_candidates`,
 * `exam_mgmt.add_exam_students` et `exam_mgmt.update_exam_schedule`. Les actes se relisent (`relire`). Noms fictifs.
 */
import { examSchedule } from './fixtures-notes.js';

const refus = (message) => { throw Object.assign(new Error(message), { code: 'SERVER_ERROR', status: 417 }); };
const cand = (student, student_name, reste = {}) => ({ student, student_name, enrolled_year: '2026-2027', enrolled_this_year: 1, academic_status: 'ACT', academic_status_label: 'Actif', ...reste });
const INSCRITS = [
  cand('ETU-24-0188', 'Fabrice Ahodékon'), cand('ETU-24-0147', 'Rachelle Gbaguidi'), cand('ETU-23-0091', 'Mariam Issa'),
  cand('ETU-24-0301', 'Estelle Houngbo'), cand('ETU-24-0302', 'Romuald Zinsou'),
  cand('ETU-22-0017', 'Prisca Dossa', { academic_status: 'RED', academic_status_label: 'Redoublant' }),
  cand('ETU-21-0008', 'Wilfried Codjo', { enrolled_year: '2024-2025', enrolled_this_year: 0 }),
];
const ajoutes = {}; // { épreuve: [étudiant] }
const changes = {}; // { épreuve: champs }
const listes = (name) => new Set([...((examSchedule({ name }) || {}).students || []).map((s) => s.student), ...(ajoutes[name] || [])]);

export function listExamCandidates(p) {
  const deja = listes(p.exam_schedule);
  const q = String(p.query || '').trim().toLowerCase();
  const items = p.__empty ? [] : INSCRITS.filter((s) => !deja.has(s.student) && (s.student_name + ' ' + s.student).toLowerCase().includes(q));
  return { exam_schedule: p.exam_schedule, academic_year: '2026-2027', items: items.map((s) => ({ ...s })), truncated: false };
}
export function addExamStudents(p) {
  const deja = listes(p.exam_schedule);
  const rows = JSON.parse(p.students).map((student) => {
    if (deja.has(student)) return { student, status: 'already_listed' };
    if (!INSCRITS.some((s) => s.student === student)) return { student, status: 'not_in_program', message: 'Aucune inscription soumise au programme de l’épreuve.' };
    (ajoutes[p.exam_schedule] = ajoutes[p.exam_schedule] || []).push(student);
    return { student, status: 'added' };
  });
  return { exam_schedule: p.exam_schedule, rows };
}
export function updateExamSchedule(p) {
  const v = typeof p.values === 'string' ? JSON.parse(p.values) : p.values;
  const e = { ...examSchedule({ name: p.name }), ...changes[p.name], ...v };
  if (e.to_time <= e.from_time) refus('L’heure de fin doit suivre l’heure de début.');
  const vu = checkExamMove(p);
  if (vu.conflicts.length) refus('Créneau déjà pris le ' + v.schedule_date.split('-').reverse().join('/') + ' : ' + vu.conflicts.join(' ; ') + '.');
  if (vu.short_notice && !Number(p.confirm_short_notice)) refus('L’épreuve est à moins d’une semaine (Art. 14.1) : confirmez le déplacement.');
  changes[p.name] = { ...changes[p.name], ...v };
  return { name: p.name, program: 'LINFO', schedule: vu.linked ? { name: vu.schedule, moved: vu.moved, published: vu.published, notified: vu.recipients } : null };
}
/** S2 — MANDAT-41, lot 3 (DEC-393) : la forme de `exam_mgmt.check_exam_move`. Un samedi est « pris », pour montrer le refus. */
export function checkExamMove(p) {
  const v = typeof p.values === 'string' ? JSON.parse(p.values) : p.values || {};
  const avant = { ...examSchedule({ name: p.name }), ...changes[p.name] };
  const apres = { ...avant, ...v };
  const lieu = (e) => 'le ' + String(e.schedule_date).split('-').reverse().join('/') + ', de ' + String(e.from_time).slice(0, 5).replace(':', ' h ') + ' à ' + String(e.to_time).slice(0, 5).replace(':', ' h ') + (e.room ? ', ' + e.room : '');
  if (!avant.source_course_schedule) return { linked: false, moved: false, published: false, conflicts: [], short_notice: false, recipients: 0 };
  const moved = lieu(avant) !== lieu(apres);
  const published = avant.custom_planning_status === 'Publié';
  const jours = Math.round((Math.min(new Date(avant.schedule_date), new Date(apres.schedule_date)) - Date.now()) / 864e5);
  return { linked: true, schedule: avant.source_course_schedule, moved, published, days_ahead: jours, min_days: 7, short_notice: moved && published && jours < 7,
    conflicts: new Date(apres.schedule_date).getDay() === 6 ? ['la salle « ' + (apres.room || 'Amphi A') + ' » est prise par « Algèbre » de 08 h 00 à 12 h 00'] : [],
    from: lieu(avant), to: lieu(apres), recipients: moved && published ? (avant.student_count || 0) + 1 : 0 };
}
/** Une épreuve lue, telle que les actes du simulacre l'ont laissée. */
export function relire(e) {
  if (!e) return e;
  const students = e.students && [...e.students, ...(ajoutes[e.name] || []).map((id) => ({ student: id, student_name: INSCRITS.find((s) => s.student === id).student_name }))];
  return { program: 'LINFO', exam_modality: 'Écrit', examiner: null, ...e, ...changes[e.name], ...(students ? { students } : {}),
    student_count: students ? students.length : (e.student_count || 0) + (ajoutes[e.name] || []).length };
}

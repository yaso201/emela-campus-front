/** S1 — MANDAT-39, lot 15 — simulacre de `absence_justification`, aux formes du serveur. Personnes et pièces inventées. */
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const LIBELLES = { Brouillon: 'Brouillon', Soumise: 'À décider', 'En revue': 'À décider', 'Approuvée': 'Acceptée', 'Rejetée': 'Refusée', 'Annulée': 'Annulée', 'Expirée': 'Délai dépassé' };
const TYPES = { Preventive: 'Absence prévue', 'Post Absence': 'Justificatif' };

const seance = (n, course_name) => ({ attendance_session: 'ATS-' + n, date: jour(n), from_time: '08:00:00', to_time: '10:00:00', course_name, instructor_name: 'Sena Exemple', room_name: 'B-204' });
const demande = (name, student, student_name, type, de, a, reason, status, plus = {}) => ({
  name, student, student_name, student_group: 'L1 Informatique A', justification_type: type, from_date: jour(de), to_date: jour(a), reason, status,
  attachment: null, linked_attendance: null, decision_reason: null, sessions: [seance(de, 'Algorithmique')], ...plus });
const DEMANDES = [
  demande('AJ-2026-00014', 'ETU-0001', 'Awa Modèle', 'Post Absence', -3, -3, 'Consultation médicale le matin du cours.', 'Soumise', { attachment: '/private/files/certificat-exemple.pdf' }),
  demande('AJ-2026-00015', 'ETU-0002', 'Koffi Exemple', 'Preventive', 5, 7, 'Concours national, convocation jointe.', 'Soumise', { attachment: '/private/files/convocation-exemple.pdf' }),
  demande('AJ-2026-00011', 'ETU-0003', 'Mariam Essai', 'Post Absence', -9, -9, 'Panne de transport.', 'Rejetée', { decision_reason: 'Aucune pièce lisible.' }),
];
const ABSENCES = [
  { name: 'ATT-0101', student: 'ETU-0003', student_name: 'Mariam Essai', student_group: 'L1 Informatique A', date: jour(-2), deadline_date: jour(12), expired: false },
  { name: 'ATT-0102', student: 'ETU-0004', student_name: 'Yves Modèle', student_group: 'L1 Informatique B', date: jour(-20), deadline_date: jour(-6), expired: true },
];
let suite = 16;

const lue = (d) => {
  const nom = d.attachment && d.attachment.split('/').pop();
  const ouverte = d.status === 'Soumise' || d.status === 'En revue';
  return { ...d, type_label: TYPES[d.justification_type], status_label: LIBELLES[d.status], period_label: d.from_date === d.to_date ? 'Le ' + d.from_date : 'Du ' + d.from_date + ' au ' + d.to_date,
    attachment_link: nom ? { file_name: nom, url: d.attachment } : null, deadline_line: ouverte && d.justification_type === 'Post Absence' ? 'Échéance de justification : ' + jour(11) + ' (11 jours).' : null,
    decision_line: d.status === 'Rejetée' || d.status === 'Approuvée' ? (d.status === 'Rejetée' ? 'Refusée' : 'Acceptée') + ' par Sena Exemple' + (d.decision_reason ? ' : « ' + d.decision_reason + ' »' : '.') : null,
    can_review: ouverte, accept_effect: 'Accepter : la séance sera « absence justifiée » ; l’étudiant est averti.', refuse_effect: 'Refuser : l’absence reste à justifier jusqu’à l’échéance.' };
};
const laDemande = (n) => DEMANDES.find((d) => d.name === n) || refus('Demande introuvable : ' + n + '.');
const active = (a) => DEMANDES.some((d) => d.linked_attendance === a.name && ['Soumise', 'En revue', 'Approuvée'].includes(d.status));

export function listAbsenceRequests(p = {}) {
  const s = p.status;
  const garde = (d) => (!s || s === 'all' ? true : s === 'to_decide' ? ['Soumise', 'En revue'].includes(d.status) : d.status === s);
  const attente = ABSENCES.filter((a) => !active(a));
  return { mode: 'staff', justifications: DEMANDES.filter(garde).map(lue), pending_absences: attente.map((a) => ({ ...a })),
    summary_cards: [{ key: 'to_decide', label: 'À décider', value: DEMANDES.filter((d) => ['Soumise', 'En revue'].includes(d.status)).length }, { key: 'pending', label: 'Absences à justifier', value: attente.length }] };
}
export const listStudentJustifications = (p) => DEMANDES.filter((d) => d.student === p.student_id).map((d) => ({ ...d }));
export function reviewJustification(p) {
  const d = laDemande(p.name);
  if (!lue(d).can_review) refus('Cette demande est « ' + LIBELLES[d.status] + ' » : elle ne se décide plus.');
  if (p.decision === 'Rejetée' && !p.decision_reason) refus('Le motif du refus est obligatoire : l’étudiant le lit.');
  Object.assign(d, { status: p.decision, decision_reason: p.decision_reason || null });
  return { name: d.name, status: d.status, seances_non_requalifiees: [], message: d.student_name + ' : demande ' + d.name + (d.status === 'Approuvée' ? ' acceptée' : ' refusée') + ' ; l’étudiant est averti.' };
}
export function createJustification(p) {
  const a = p.linked_attendance && (ABSENCES.find((x) => x.name === p.linked_attendance) || refus('Absence introuvable.'));
  if (a && !p.attachment) refus('La pièce justificative est obligatoire.');
  const d = { ...demande('AJ-2026-000' + suite++, p.student_id, a ? a.student_name : p.student_id, p.justification_type, 0, 0, p.reason, 'Brouillon'), from_date: p.from_date, to_date: p.to_date, attachment: p.attachment || null, linked_attendance: p.linked_attendance || null };
  DEMANDES.unshift(d);
  return { name: d.name, status: d.status };
}
export function submitJustification(p) { const d = laDemande(p.name); d.status = 'Soumise'; return { name: d.name, status: d.status }; }
export function cancelJustification(p) { const d = laDemande(p.name); d.status = 'Annulée'; return { name: d.name, status: d.status, message: 'Demande ' + d.name + ' annulée.' }; }
export function applyAbsenceDeadlines() {
  const passees = ABSENCES.filter((a) => a.expired && !active(a));
  for (const a of passees) ABSENCES.splice(ABSENCES.indexOf(a), 1);
  return { processed: passees.length, skipped_active_justification: 0, skipped_not_expired: ABSENCES.length };
}

/* ─── lot 16 : `attendance_threshold_review` et `attendance_summary`, aux formes du serveur ─── */
const SUITES = [{ value: 'No Academic Impact', label: 'Sans incidence académique' }, { value: 'Academic Warning', label: 'Avertissement académique' },
  { value: 'Remediation Plan', label: 'Plan de remédiation' }, { value: 'Other', label: 'Autre suite (dite dans le motif)' }];
const revue = (name, student, student_name, leave_count, total_sessions, plus = {}) => ({
  name, student, student_name, student_group: 'L1 Informatique A', group_label: 'Licence Informatique · S1', start_date: jour(-80), end_date: jour(40),
  leave_percent: Math.round((leave_count / total_sessions) * 1000) / 10, leave_count, total_sessions, status: 'Open', decision_action: null, decision_reason: null, ...plus });
const REVUES = [
  revue('ATR-0007', 'ETU-0001', 'Awa Modèle', 21, 48),
  revue('ATR-0003', 'ETU-0002', 'Koffi Exemple', 24, 52, { status: 'Decided', decision_action: 'Remediation Plan', decision_reason: 'Hospitalisation ; rattrapages posés avec les études.' }),
];
const revueLue = (r) => ({ ...r, can_decide: r.status === 'Open', opened_label: 'Revue ' + r.name + ' ouverte le ' + jour(-3),
  status_label: r.status === 'Open' ? 'Ouverte' : 'Décidée : ' + SUITES.find((s) => s.value === r.decision_action).label,
  decide_note: r.student_name + ' a été en congé à ' + r.leave_count + ' séances sur ' + r.total_sessions + ' (' + String(r.leave_percent).replace('.', ',') + ' %). Choisissez la suite et dites pourquoi.' });
export const listThresholdReviews = (p = {}) => ({
  reviews: REVUES.filter((r) => !p.status || r.status === p.status).map(revueLue), decision_choices: SUITES, capabilities: { decide: true },
  schedule_note: 'Dernier calcul : lundi à 5 h. Prochain calcul : lundi prochain.',
  rules: [{ key: 'conges', threshold: '≥ 40 %', text: 'des séances du semestre en congé : une revue, décidée ici.' }, { key: 'abs10', threshold: '> 10 %', text: 'd’absences non justifiées : avertissement écrit.' },
    { key: 'abs15', threshold: '> 15 %', text: 'd’absences non justifiées : convocation en conseil de discipline.' }, { key: 'abs20', threshold: '> 20 %', text: 'd’absences, justifiées ou non : le jury en est saisi à la délibération (Art. 9.2).' }] });
export function decideThresholdReview(p) {
  const r = REVUES.find((x) => x.name === p.review) || refus('Revue introuvable.');
  if (r.status !== 'Open') refus('Seule une revue ouverte se décide.');
  if (!p.decision_reason) refus('Le motif de la décision est obligatoire.');
  Object.assign(r, { status: 'Decided', decision_action: p.decision_action, decision_reason: p.decision_reason });
  return { ok: true, review: r.name, status: r.status, message: r.student_name + ' : « ' + SUITES.find((s) => s.value === r.decision_action).label + ' » enregistré ; l’étudiant en est averti dans l’espace.' };
}
const COMPTES = { 'ETU-0001': [48, 22, 21, 5], 'ETU-0002': [52, 26, 24, 2] };
export function getAttendanceSummary(p) {
  const [total, present, absent_excused, absent_unexcused] = COMPTES[p.student] || [40, 38, 1, 1];
  const total_absences = absent_excused + absent_unexcused; const part = (n) => Math.round((n / total) * 10000) / 10000;
  const alerts = [part(absent_unexcused) > 0.1 && { code: 'ABS_10', severity: 1 }, part(absent_unexcused) > 0.15 && { code: 'ABS_15', severity: 2 }, part(total_absences) > 0.2 && { code: 'ABS_20PCT', severity: 3 }].filter(Boolean);
  return { academic_term: p.academic_term, total, present, absent_excused, absent_unexcused, total_absences, attendance_rate: part(present), total_absence_rate: part(total_absences), unexcused_absence_rate: part(absent_unexcused), alerts };
}
export function computeThresholdReviews(p) {
  const s = getAttendanceSummary(p); const ouverte = REVUES.find((r) => r.student === p.student);
  if (s.absent_excused / s.total < 0.4) return { created: 0, existing: 0, skipped: 1, reviews: [], students_checked: 1 };
  if (ouverte) return { created: 0, existing: 1, skipped: 0, reviews: [ouverte.name], students_checked: 1 };
  const r = revue('ATR-0008', p.student, p.student, s.absent_excused, s.total); REVUES.push(r);
  return { created: 1, existing: 0, skipped: 0, reviews: [r.name], students_checked: 1 };
}

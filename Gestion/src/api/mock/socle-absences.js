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

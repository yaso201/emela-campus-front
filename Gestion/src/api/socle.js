/**
 * S1 — MANDAT-39 · le SOCLE de l'école : salles, départements.
 *
 * Serveur : `portal_app.api.academic.socle`. Chaque écriture rend la ligne RELUE en base ; l'écran affiche celle-là,
 * jamais la saisie. Une modification n'envoie que les champs changés (`values`) : une valeur vidée part à `null`.
 */
import { call } from './client.js';

const SO = 'portal_app.api.academic.socle.';
const PIN = 'attendance_app.lanem_attendance.api.teacher_pin.';
const REMPLACANT = 'attendance_app.lanem_attendance.api.attendance_replacement.';
const SEUILS = 'attendance_app.lanem_attendance.api.attendance_threshold_review.';
const ABSENCE = 'portal_app.api.academic.absence_justification.';

/* ─── Salles [GA] ─────────────────────────────────────────────────────── */
export const listRooms = () => call(SO + 'list_rooms', {});
export const createRoom = (p) => call(SO + 'create_room', {
  room_name: p.room_name, seating_capacity: p.seating_capacity, room_number: p.room_number ?? null, site: p.site ?? null,
});
export const updateRoom = (p) => call(SO + 'update_room', { name: p.name, values: p.values });

/* ─── Départements [GA] ───────────────────────────────────────────────── */
export const listDepartments = () => call(SO + 'list_departments', {});
export const createDepartment = (p) => call(SO + 'create_department', {
  department_name: p.department_name, parent_department: p.parent_department ?? null, is_group: p.is_group ? 1 : 0,
});
export const updateDepartment = (p) => call(SO + 'update_department', { name: p.name, values: p.values });

/* ─── Comptes du personnel [System Manager] — aucun mot de passe ne passe par ici ─── */
export const listStaffAccounts = () => call(SO + 'list_staff_accounts', {});
export const getStaffOptions = () => call(SO + 'get_staff_options', {});
export const createStaffAccount = (p) => call(SO + 'create_staff_account', {
  email: p.email, first_name: p.first_name, last_name: p.last_name, profile: p.profile,
  programs: p.programs, acknowledged_warnings: p.acknowledged_warnings,
});
export const applyStaffProfile = (p) => call(SO + 'apply_staff_profile', {
  user: p.user, profile: p.profile, programs: p.programs, acknowledged_warnings: p.acknowledged_warnings,
});
export const resendInvitation = (user) => call(SO + 'resend_invitation', { user });
export const setStaffAccountEnabled = (p) => call(SO + 'set_staff_account_enabled', { user: p.user, enabled: p.enabled });

/* ─── Enseignants [GA] — une saisie : personne, compte, employé, enseignant ─── */
export const listTeachers = () => call(SO + 'list_teachers', {});
export const createTeacher = (p) => call(SO + 'create_teacher', {
  email: p.email, first_name: p.first_name, last_name: p.last_name, gender: p.gender, date_of_birth: p.date_of_birth,
  date_of_joining: p.date_of_joining, instructor_type: p.instructor_type, department: p.department ?? null,
});
export const searchAttachablePeople = (query) => call(SO + 'search_attachable_people', { query });
export const attachTeacher = (p) => call(SO + 'attach_teacher', {
  instructor_type: p.instructor_type, person: p.person ?? null, user: p.user ?? null, gender: p.gender ?? null,
  date_of_birth: p.date_of_birth ?? null, date_of_joining: p.date_of_joining ?? null, department: p.department ?? null,
});
export const updateTeacher = (p) => call(SO + 'update_teacher', { name: p.name, values: p.values });
export const setTeacherActive = (p) => call(SO + 'set_teacher_active', { name: p.name, active: p.active });
export const resendTeacherInvitation = (name) => call(SO + 'resend_teacher_invitation', { name });
/* Le PIN d'un enseignant [GA, EM] : réinitialiser, jamais lire ni choisir. */
export const resetTeacherPin = (teacher) => call(PIN + 'reset_pin', { teacher });

/* ─── Établissement [GA] ──────────────────────────────────────────────── */
export const getSchool = () => call(SO + 'get_school', {});
export const updateSchool = (values) => call(SO + 'update_school', { values });
export const createSchool = (p) => call(SO + 'create_school', { company_name: p.company_name, abbr: p.abbr });

/* ─── Séances de présence [EM, assistante de scolarité, PM dans sa portée] — la séance où se fait l'appel ─── */
export const listAttendanceSessions = (p) => call(SO + 'list_attendance_sessions', { date_from: p.date_from, date_to: p.date_to });
export const listReplacementCandidates = (attendance_session) => call(SO + 'list_replacement_candidates', { attendance_session });
export const assignReplacementTeacher = (p) => call(REMPLACANT + 'assign_replacement_teacher', {
  attendance_session: p.session, replacement_instructor: p.instructor, reason: p.reason ?? null,
});
export const listPlannedSessions = (p) => call(SO + 'list_planned_sessions', { date_from: p.date_from, date_to: p.date_to });
export const createAttendanceSessions = (schedules) => call(SO + 'create_attendance_sessions', { schedules });

/* ─── Groupes suivis par un responsable de programme [EM] — ce qui CHANGE, jamais la liste entière ─── */
export const listAttendanceScopes = () => call(SO + 'list_attendance_scopes', {});
export const updateAttendanceScope = (p) => call(SO + 'update_attendance_scope', { program_manager: p.program_manager, add: p.add, remove: p.remove });

/* ─── Justificatifs d'absence [EM, GA, assistante de scolarité] — `portal_app.api.academic.absence_justification` ─── */
export const listAbsenceRequests = (p) => call(ABSENCE + 'get_absence_justification_dashboard', { status: p.status, limit: p.limit });
export const listStudentJustifications = (student) => call(ABSENCE + 'get_my_justifications', { student_id: student });
export const reviewJustification = (p) => call(ABSENCE + 'review_justification', { name: p.name, decision: p.decision, decision_reason: p.decision_reason || null });
export const createJustification = (p) => call(ABSENCE + 'create_justification', {
  student_id: p.student, justification_type: p.justification_type, from_date: p.from_date, to_date: p.to_date,
  reason: p.reason, linked_attendance: p.linked_attendance ?? null, attachment: p.attachment ?? null,
});
export const submitJustification = (name) => call(ABSENCE + 'submit_justification', { name });
export const cancelJustification = (name) => call(ABSENCE + 'cancel_justification', { name });
export const applyAbsenceDeadlines = () => call(ABSENCE + 'run_absence_requalification', {});

/* ─── Seuils d'absence [EM, GA, assistante de scolarité] et assiduité d'un étudiant — `attendance_app` ─── */
export const listThresholdReviews = (p) => call(SEUILS + 'get_leave_threshold_reviews', { status: p.status, limit: p.limit });
export const decideThresholdReview = (p) => call(SEUILS + 'decide_leave_threshold_review', {
  review: p.review, decision_action: p.decision_action, decision_reason: p.decision_reason, council_minutes_url: p.council_minutes_url || null,
});
export const computeThresholdReviews = (p) => call(SEUILS + 'create_leave_threshold_reviews', { start_date: p.start_date, end_date: p.end_date, student: p.student });
export const getAttendanceSummary = (p) => call('attendance_app.lanem_attendance.api.attendance_summary.get_attendance_summary', { student: p.student, academic_term: p.academic_term });

/* ─── Notifications en échec [GA] — `portal_app.api.messaging.notifications_admin` ─── */
export const listFailedNotifications = (limit) => call('portal_app.api.messaging.notifications_admin.list_failed_notifications', { limit });
/** S2 — MANDAT-41 (Q-41-14) : les rappels envoyés par les tâches de nuit ; `query` : un nom ou un matricule. */
export const listSentReminders = (query) => call('portal_app.api.messaging.rappels.list_sent_reminders', { query: query || null });
export const replayNotification = (name) => call('portal_app.api.messaging.notifications_admin.replay_notification', { log_name: name });

/* ─── Codes des filières [lecture : read:structure · comparer : GA, DE] — `portal_app.api.academic.structure_reconciliation` ─── */
export const getReconciliationReports = (limit) => call('portal_app.api.academic.structure_reconciliation.get_reconciliation_reports', { limit });
export const runReconciliation = () => call('portal_app.api.academic.structure_reconciliation.run_reconciliation');

/* ─── Clés des boîtiers de présence [EM, Director] — `attendance_app.lanem_attendance.api.attendance_infra` ─── */
export const getAttendanceInfraReadiness = () => call('attendance_app.lanem_attendance.api.attendance_infra.get_attendance_infra_readiness');

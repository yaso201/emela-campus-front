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

/** S2 — MANDAT-42, lot 2 (DEC-391) — les comptes des étudiants [Gestionnaire académique].
 *  Serveur : `portal_app.api.academic.student_accounts`. Aucun lien d'invitation ne revient ici. */
import { call } from './client.js';

const SA = 'portal_app.api.academic.student_accounts.';

export const listStudentAccounts = () => call(SA + 'list_student_accounts', {});
export const openStudentAccount = (p) => call(SA + 'open_student_account', { student: p.student });
export const inviteStudent = (p) => call(SA + 'invite_student', { student: p.student });
export const inviteWaitingStudents = () => call(SA + 'invite_waiting_students', {});
export const linkExistingStudentAccounts = () => call(SA + 'link_existing_student_accounts', {});

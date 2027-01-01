/**
 * Simulacre de serveur — fait tourner l'application sans branchement.
 * Une seule table : nom du point d'entrée → fonction. Les formes rendues sont
 * celles du manifeste des appels ; quand le branchement arrivera, ce dossier
 * disparaît sans toucher aux vues.
 *
 * ⚠️ LES CLÉS SONT LES VRAIS CHEMINS, préfixés du module qui les expose. La
 * grappe 4 les portait NUS ou visait le vendor `education.*` : les fonctions
 * existaient, mais sous les gardes de personne. Les surfaces minces de
 * `portal_app.api.academic.*` sont les bonnes — c'est là que vivent le scope par
 * filière et les gardes de rôle.
 *
 * La latence simulée n'est pas une coquetterie : elle rend l'état de chargement
 * visible en développement, et c'est là qu'on découvre qu'on l'avait oublié.
 */
import { denied } from '../client.js';
import * as F from './fixtures.js';
import * as G from './fixtures-groupes.js';
import * as P from './fixtures-planning.js';
import * as N from './fixtures-notes.js';
import * as D from './fixtures-dossiers.js';
import * as C from './fixtures-conseil.js';
import * as Z from './fixtures-fin-de-cycle.js';
import * as K from './fixtures-charpente.js';
// MANDAT-14 (L4-C, G-M1 à G-M8) : les lectures neuves du back.
import * as L from './fixtures-l4c.js';
// MANDAT-16 (L4-E) : les reliquats.
import * as R from './fixtures-l4e.js';
// S1 — MANDAT-40 : les modifications de structure, gardées le temps de la page.
import * as S1 from './structure-s1.js';
import * as S1I from './structure-inscriptions.js';
import { lireStages, poserStages } from './stages.js';
import * as STG from './stages-suivi.js'; // S1 — MANDAT-40, lot 26
import * as OBL from './obligatoires.js'; // S1 — MANDAT-40, lot 35
import * as QUEST from './questionnaires.js'; // S1 — MANDAT-40, lot 48
import { leverBlocages, listerBlocages } from './blocages.js'; // S1 — MANDAT-40, lot 32
import { serviceRealized } from './charge.js';
import { arreterEspace, listerEspaces, relierEspace } from './moodle.js';
import * as DIP from './diplomation.js';
import { mutualisation } from './mutualisation.js';
import { rouvrirAcces, suspensionsActives, suspensionsARouvrir } from './suspensions.js';
import { avecPieces, delivrer, documentsDe, revoquerPiece, traiterDemande } from './documents.js';
import * as SIGNATAIRES from './signataires.js'; // S2 — MANDAT-41, lot 4
import * as JURY from './jury.js'; // S2 — MANDAT-41, lot 5
import * as SUPPORT from './support.js'; // S2 — MANDAT-41, lot 6
import * as PILOTAGE from './pilotage.js'; // S2 — MANDAT-41, lot 10
import * as S1R from './referentiel.js';
import * as S1P from './structure-plans.js';
import * as SOCLE from './socle.js'; // S1 — MANDAT-39
import * as ABSENCES from './socle-absences.js'; // S1 — MANDAT-39 (lot 15)
import * as ENVOIS from './socle-notifications.js'; // S1 — MANDAT-39 (lot 17)
import * as CODES from './socle-codes.js'; // S1 — MANDAT-39 (lot 19)
import * as BOITIERS from './socle-boitiers.js'; // S1 — MANDAT-39 (lot 23)
import * as PERIMETRES from './socle-perimetres.js'; // S1 — MANDAT-39 (lot 24)
import { detailDesRoles } from './socle-roles.js'; // S1 — MANDAT-39 (lot 18)
import * as EPREUVES from './exams.js'; // S1 — MANDAT-39
import * as MOYENNES from './grades.js'; // S1 — MANDAT-39
import * as SUPERVISION from './supervision.js'; // S2 — MANDAT-42, lot 1
import * as COMPTES from './accounts.js'; // S2 — MANDAT-42, lot 2
import * as VERIFICATION from './verification.js'; // S2 — MANDAT-42, lot 3
import * as SYSTEMES from './supervision-acces.js'; // S2 — MANDAT-42, lot 6
import * as HORS from './students.js'; // S2 — MANDAT-42, lot 7


const LATENCY = 260;

const ST = 'portal_app.api.academic.structure.';
const GR = 'portal_app.api.academic.groups.';
const EN = 'portal_app.api.academic.enrollment_mgmt.';
const PL = 'portal_app.api.academic.planning_mgmt.';
const EX = 'portal_app.api.academic.exam_mgmt.';
const GC = 'portal_app.api.academic.grade_control.';
const MG = 'portal_app.api.academic.module_grade.';
const DL = 'portal_app.api.academic.deliberation_mgmt.';
const EW = 'portal_app.api.academic.early_warning.';

/* ── MANDAT-12 (maquettes M5, M6) — `?as=` choisit le lecteur ; `?cps=` l'état de la séance. ── */
const query = (k) => new URLSearchParams(location.search).get(k);
const readerRoles = () => (query('as') ? (F.sessionAs(query('as')).roles || [])
  : ['Gestionnaire académique', 'Education Manager']);

/** S-18 — un dossier par procédure ; les actes sont filtrés par les rôles du lecteur. */
const S18 = {
  conge: {
    domain: 'coa', doctype: 'Academic Leave Request', status: 'Approuvée', decider_role: 'Directeur des Études',
    machine: { Brouillon: ['Annulée', 'Soumise'], Soumise: ['Annulée', 'En revue'], 'En revue': ['Approuvée', 'Rejetée'],
      Approuvée: ['Rejetée', 'Réactivée'], Rejetée: ['Approuvée'], Annulée: [], Réactivée: [] },
    // C11 (PC1C) : dates cohérentes avec le « 10 septembre 2026 » du simulacre — un congé ouvert en mars 2026.
    detail: { from_date: '2026-03-15', to_date: '2027-03-14', event_date: null, reason: 'Situation familiale documentée',
      force_majeure_reason: null, previous_academic_status: 'ACT', is_second_leave: 0, instructed_by: 'e.mensah@lanem.bj',
      instructed_on: '2026-03-09', decision_by: 's.kouassi@lanem.bj', decision_on: '2026-03-16',
      decision_reason: 'Congé d’un an accordé, premier des deux autorisés.', arbitrated_by: null, arbitrated_on: null,
      arbitration_reason: null, student_academic_status: 'COA' },
    detail_labels: { instructed_by: 'Edwige Mensah', decision_by: 'Serge Kouassi',
      previous_academic_status: 'Actif', student_academic_status: 'Congé académique' },
    acts: [
      { act: 'arbitrateCoaRequest', method: 'academic_leave_request.arbitrate_coa_request', roles: ['Director'], outcomes: ['Rejetée'], requires_reason: true },
      { act: 'reactivateFromCoa', method: 'academic_leave_request.reactivate_from_coa', roles: ['Directeur des Études'], outcomes: null, requires_reason: false },
    ],
  },
  reorientation: {
    domain: 'reorientation', doctype: 'Reorientation Request', status: 'En commission', decider_role: 'Directeur des Études',
    machine: { Brouillon: ['Annulée', 'Soumise'], Soumise: ['Annulée', 'En commission'],
      'En commission': ['Acceptée', 'Rejetée'], Acceptée: [], Rejetée: [], Annulée: [] },
    detail: { case: 'Demande volontaire de réorientation', origin_program: 'LIS', target_program: 'LRC',
      motivation: 'Projet professionnel orienté infrastructure.', mutualization_rate: 62, decided_by: null, decided_on: null,
      decision_reason: null, notified_on: null,
      commission_members: [{ member_role: 'Directeur des Études', user: 's.kouassi@lanem.bj', user_label: 'Serge Kouassi' },
        { member_role: 'Responsable de la formation d’origine', user: 'a.hounsou@lanem.bj', user_label: 'Aline Hounsou' },
        ...(query('reo') === 'complete'
          ? [{ member_role: 'Responsable de la formation visée', user: 'p.zinsou@lanem.bj', user_label: 'Pascal Zinsou' }] : [])],
      commission_missing_roles: query('reo') === 'complete' ? [] : ['Responsable de la formation visée'],
      recognized_credits: [{ source_label: 'UE 2.1 Algorithmique', credits_recognized: 6, basis: 'Programme équivalent' }] },
    detail_labels: { origin_program: 'Licence Informatique et Systèmes', target_program: 'Licence Réseaux et Cloud' },
    acts: [
      { act: 'addCommissionMember', method: 'reorientation.add_commission_member', roles: ['Directeur des Études'], outcomes: null, requires_reason: false },
      { act: 'addCreditRecognition', method: 'reorientation.add_credit_recognition', roles: ['Directeur des Études'], outcomes: null, requires_reason: false },
      // M9 : `?reo=complete` — la commission est complète, la décision est ouverte (acceptation : placement).
      query('reo') === 'complete'
        ? { act: 'decideReorientation', method: 'reorientation.decide_reorientation', roles: ['Directeur des Études'],
          outcomes: ['Acceptée', 'Rejetée'], requires_reason: true }
        : { act: 'decideReorientation', roles: ['Directeur des Études'],
          blocked: 'Art. 42.13 — la commission n’est pas complète. Manquent : Responsable de la formation visée.' },
    ],
  },
  // MANDAT-12 (M9) — un dossier disciplinaire au conseil convoqué : le DE prononce ou clôt.
  discipline: {
    domain: 'discipline', doctype: 'Disciplinary Suspension', status: 'Convoquée', decider_role: 'Directeur des Études',
    machine: { Brouillon: ['Convoquée'], Convoquée: ['Prononcée', 'Sans sanction'], Prononcée: ['Notifiée'],
      'Sans sanction': [], Notifiée: [] },
    detail: { ground_category: 'Comportement répréhensible', ground_details: 'Altercation en salle de TP, rapport du surveillant.',
      convocation_date: '2026-06-26', council_date: '2026-07-04', duration_weeks: null, pronounce_reason: null,
      council_members: [] },
    detail_labels: {},
    acts: [
      { act: 'pronounceDisciplinarySuspension', method: 'discipline.pronounce_disciplinary_suspension',
        roles: ['Directeur des Études'], outcomes: ['Prononcée'], requires_reason: true },
      { act: 'closeWithoutSanction', method: 'discipline.close_without_sanction',
        roles: ['Directeur des Études'], outcomes: ['Sans sanction'], requires_reason: true },
    ],
  },
};
// Q19 (VERDICT-MANDAT-12-PC1C §4 ter) — une sanction notifiée dont l'appel attend la Direction : 2 semaines
// prononcées, 5 jours purgés au dépôt de l'appel → 9 jours au plus à reprendre.
const S18_BY_NAME = {
  'DIS-2026-014': {
    domain: 'discipline', doctype: 'Disciplinary Suspension', status: 'Notifiée', decider_role: 'Directeur des Études',
    machine: { Brouillon: ['Convoquée'], Convoquée: ['Prononcée', 'Sans sanction'], Prononcée: ['Notifiée'],
      'Sans sanction': [], Notifiée: [] },
    detail: { ground_category: 'Fraude ou tentative de fraude', ground_details: 'Fraude à l’épreuve de MAT-118, rapport de deux surveillants.',
      duration_weeks: 2, is_suspended_sentence: 0, period_start: '2026-07-30', period_end: '2026-08-12',
      notified_on: '2026-07-30', appeal_deadline: '2026-08-13', appealed_on: '2026-08-04',
      appeal_grounds: 'Je conteste l’identification : je n’étais pas assis à cette place.', days_served_at_appeal: 5,
      appeal_decision: null, resume_start: null, resume_days_remaining: null },
    detail_labels: {},
    acts: [
      { act: 'decideSuspensionAppeal', method: 'discipline.decide_suspension_appeal', roles: ['Direction'],
        outcomes: ['Confirmée', 'Réformée', 'Infirmée'], requires_reason: true },
    ],
  },
};
function s18Dossier(p = {}) {
  // MANDAT-14 (G-M6) : le détail se lit par nom, CLOS COMPRIS ; un dossier clos n'offre plus aucun acte.
  const closed = (D.dossiers({ closed: 1 }).items || []).find((i) => i.name === p.name);
  if (closed) {
    // Le champ du décideur est celui de SA procédure (`decision_by` au congé, `decided_by` ailleurs) : un seul,
    // sinon « Décidé par » s'affiche deux fois (P18). Q18 : le libellé porte le nom.
    const field = closed.kind === 'conge' ? 'decision_by' : 'decided_by';
    return { ...closed, domain: closed.kind, status: closed.status, decider_role: closed.decider_role, machine: {},
      detail: { decision_reason: closed.decision_reason, decision_on: closed.last_change_on, [field]: closed.decided_by },
      detail_labels: { [field]: closed.decided_by_name || closed.decided_by },
      available_acts: [], blocked_acts: [], waiting_for_roles: [], waiting_note: null };
  }
  const item = (D.dossiers({}).items || []).find((i) => i.name === p.name);
  if (!item) throw Object.assign(new Error('Dossier introuvable : ' + p.name + '.'), { status: 404 });
  const spec = S18_BY_NAME[item.name] || S18[item.kind] || { domain: item.kind, status: item.status, machine: {}, detail: {},
    detail_labels: {}, acts: [], decider_role: 'Directeur des Études' };
  const roles = readerRoles();
  const mine = spec.acts.filter((a) => a.roles.some((r) => roles.includes(r)));
  return {
    ...item, domain: spec.domain, doctype: spec.doctype, status: spec.status, decider_role: spec.decider_role,
    machine: spec.machine, detail: spec.detail, detail_labels: spec.detail_labels,
    available_acts: mine.filter((a) => !a.blocked).map(({ act, method, outcomes, requires_reason }) =>
      ({ act, method: 'portal_app.api.academic.' + method, outcomes, requires_reason })),
    blocked_acts: mine.filter((a) => a.blocked).map(({ act, blocked }) => ({ act, reason: blocked })),
    waiting_for_roles: [...new Set(spec.acts.filter((a) => !a.blocked).flatMap((a) => a.roles))],
    waiting_note: null,
  };
}

/**
 * S-17 — une séance du conseil, dans l'état choisi par `?cps=` (brouillon, convoquee, tenue).
 * C5 : les dates s'accordent au « 10 septembre » du simulacre ; C7 : une séance ne se tient pas avant sa date.
 */
function s17Session(p = {}) {
  const phase = query('cps') || 'convoquee';
  const status = { brouillon: 'Brouillon', convoquee: 'Convoquée', tenue: 'Tenue' }[phase];
  const date = { brouillon: '2026-09-17', convoquee: '2026-09-10', tenue: '2026-09-08' }[phase];
  const roles = readerRoles();
  const isDe = roles.includes('Directeur des Études');
  const isEm = roles.includes('Education Manager');
  const rows = [
    ['ETU-24-0188', 'Fabrice Ahodékon', 'Retard : 24 ECTS non acquis sur 60 possibles (seuil 20)', [1, 0]],
    ['ETU-24-0203', 'Yasmine Toko', 'Absences : 12 séances non excusées au semestre 1 (seuil 10)', [1, 0]],
    ['ETU-23-0091', 'Serge Bocco', 'Détresse : UE 3.4 Systèmes et réseaux à 5,00/20 (plancher 6)', [1, 0]],
    ['ETU-24-0147', 'Grâce Aïvodji', 'Absences : 16 séances non excusées au semestre 1 (seuil 10)', [0, 1]],
    ['ETU-24-0112', 'Ange Sossou', 'Retard : 21 ECTS non acquis sur 60 possibles (seuil 20)', [0, 0]],
  ];
  const presence = ([pr, un]) => (status !== 'Tenue' ? null
    : pr ? 'present' : un ? 'absent_non_justifie' : 'absent_justifie');
  const convokedOn = status === 'Brouillon' ? null : '2026-09-03';
  const agenda = rows.map(([student, name, , att], i) => ({
    row: 'PCS-ROW-' + i, student, student_name: name, convoked_on: convokedOn, presence: presence(att),
    preconisations: student === 'ETU-23-0091' ? 1 : 0,
  }));
  const subjectRow = rows.find((r) => r[0] === (p.student || 'ETU-23-0091'));
  const subject = subjectRow ? {
    ...agenda.find((a) => a.student === subjectRow[0]), criteria_snapshot: subjectRow[2], notes: null,
    preconisation_list: subjectRow[0] === 'ETU-23-0091'
      ? [{ name: 'PRECO-2026-0004', kind: 'Contrat de remédiation', status: 'Ouverte' }] : [],
  } : null;
  const closeState = status === 'Tenue' ? [false, 'La séance est tenue : elle ne se modifie plus.']
    : status === 'Brouillon' ? [false, 'La séance n’est pas convoquée : l’Education Manager la convoque d’abord.']
      : isDe ? [true, null] : [false, 'Tenir la séance appartient au directeur des études (Art. 32.5).'];
  const convokeState = status !== 'Brouillon' ? [false, 'La séance est déjà convoquée.']
    : isEm ? [true, null] : [false, 'La convocation appartient à l’Education Manager.'];
  return {
    // MANDAT-33 : la séance porte le semestre du contexte, comme au serveur (l'écran compare la séance LUE au contexte).
    name: 'PCS-2026-0003', status, academic_term: (F.academicContext.current && F.academicContext.current.term) || 'T-1',
    session_date: date,
    members: [], examined: [], convoked_on: convokedOn || '', held_on: status === 'Tenue' ? date : '',
    date, convoked: status === 'Brouillon' ? 0 : rows.length,
    examined_count: status === 'Tenue' ? rows.length : 0, agenda, subject,
    chair: status === 'Tenue' ? { user: 'f.ahoyo@lanem.bj', label: 'Florence Ahoyo' } : null,
    chair_rule: 'Le directeur des études qui tient la séance (Art. 32.5) — connu une fois la séance tenue.',
    can_close: closeState[0], close_blocked_reason: closeState[1],
    can_convoke: convokeState[0], convoke_blocked_reason: convokeState[1],
    unavailable: ['opened_at', 'examined_at', 'program_label'],
  };
}
const SA = 'portal_app.api.academic.service_allocation.';

// S1 — MANDAT-39
const SO = 'portal_app.api.academic.socle.';

const HANDLERS = {
  // ─── S1 — MANDAT-39 · le socle ───
  [SO + 'list_rooms']: (p) => SOCLE.listRooms(p),
  [SO + 'create_room']: (p) => SOCLE.createRoom(p),
  [SO + 'update_room']: (p) => SOCLE.updateRoom(p),
  [SO + 'list_departments']: (p) => SOCLE.listDepartments(p),
  [SO + 'create_department']: (p) => SOCLE.createDepartment(p),
  [SO + 'update_department']: (p) => SOCLE.updateDepartment(p),
  [SO + 'list_staff_accounts']: (p) => SOCLE.listStaffAccounts(p),
  [SO + 'get_staff_options']: (p) => SOCLE.getStaffOptions(p),
  [SO + 'create_staff_account']: (p) => SOCLE.createStaffAccount(p),
  [SO + 'apply_staff_profile']: (p) => SOCLE.applyStaffProfile(p),
  [SO + 'resend_invitation']: (p) => SOCLE.resendInvitation(p),
  [SO + 'set_staff_account_enabled']: (p) => SOCLE.setStaffAccountEnabled(p),
  [SO + 'list_teachers']: (p) => SOCLE.listTeachers(p),
  [SO + 'create_teacher']: (p) => SOCLE.createTeacher(p),
  [SO + 'search_attachable_people']: (p) => SOCLE.searchAttachablePeople(p),
  [SO + 'attach_teacher']: (p) => SOCLE.attachTeacher(p),
  [SO + 'update_teacher']: (p) => SOCLE.updateTeacher(p),
  [SO + 'set_teacher_active']: (p) => SOCLE.setTeacherActive(p),
  [SO + 'resend_teacher_invitation']: (p) => SOCLE.resendTeacherInvitation(p),
  [SO + 'get_school']: (p) => SOCLE.getSchool(p),
  [SO + 'update_school']: (p) => SOCLE.updateSchool(p),
  [SO + 'create_school']: (p) => SOCLE.createSchool(p),
  [SO + 'list_attendance_sessions']: (p) => SOCLE.listAttendanceSessions(p),
  [SO + 'list_replacement_candidates']: (p) => SOCLE.listReplacementCandidates(p),
  [SO + 'list_planned_sessions']: (p) => SOCLE.listPlannedSessions(p),
  [SO + 'create_attendance_sessions']: (p) => SOCLE.createAttendanceSessions(p),
  // ─── fin S1 — MANDAT-39 ───
  // ─── S1 — MANDAT-39 · lot 13 ───
  'attendance_app.lanem_attendance.api.teacher_pin.reset_pin': (p) => SOCLE.resetTeacherPin(p),
  'attendance_app.lanem_attendance.api.attendance_replacement.assign_replacement_teacher': (p) => SOCLE.assignReplacementTeacher(p),
  // ─── S1 — MANDAT-39 · lot 15 ───
  'portal_app.api.academic.absence_justification.get_absence_justification_dashboard': (p) => ABSENCES.listAbsenceRequests(p),
  'portal_app.api.academic.absence_justification.get_my_justifications': (p) => ABSENCES.listStudentJustifications(p),
  'portal_app.api.academic.absence_justification.review_justification': (p) => ABSENCES.reviewJustification(p),
  'portal_app.api.academic.absence_justification.create_justification': (p) => ABSENCES.createJustification(p),
  'portal_app.api.academic.absence_justification.submit_justification': (p) => ABSENCES.submitJustification(p),
  'portal_app.api.academic.absence_justification.cancel_justification': (p) => ABSENCES.cancelJustification(p),
  'portal_app.api.academic.absence_justification.run_absence_requalification': (p) => ABSENCES.applyAbsenceDeadlines(p),
  // ─── S1 — MANDAT-39 · lot 16 ───
  'attendance_app.lanem_attendance.api.attendance_threshold_review.get_leave_threshold_reviews': (p) => ABSENCES.listThresholdReviews(p),
  'attendance_app.lanem_attendance.api.attendance_threshold_review.decide_leave_threshold_review': (p) => ABSENCES.decideThresholdReview(p),
  'attendance_app.lanem_attendance.api.attendance_threshold_review.create_leave_threshold_reviews': (p) => ABSENCES.computeThresholdReviews(p),
  'attendance_app.lanem_attendance.api.attendance_summary.get_attendance_summary': (p) => ABSENCES.getAttendanceSummary(p),
  // ─── S1 — MANDAT-39 · lot 17 ───
  'portal_app.api.messaging.notifications_admin.list_failed_notifications': () => ENVOIS.listFailedNotifications(),
  'portal_app.api.messaging.rappels.list_sent_reminders': (p) => ENVOIS.listSentReminders(p), // S2 — MANDAT-41
  'portal_app.api.messaging.notifications_admin.replay_notification': (p) => ENVOIS.replayNotification(p),
  // ─── S1 — MANDAT-39 · lot 22 ───
  [GC + 'receive_submission']: (p) => ({ name: p && p.name, status: 'Reçue' }),
  // ─── S1 — MANDAT-39 · lot 19 ───
  'portal_app.api.academic.structure_reconciliation.get_reconciliation_reports': (p) => CODES.getReconciliationReports(p),
  'portal_app.api.academic.structure_reconciliation.run_reconciliation': () => CODES.runReconciliation(),
  // ─── S1 — MANDAT-39 · lot 23 ───
  'attendance_app.lanem_attendance.api.attendance_infra.get_attendance_infra_readiness': () => BOITIERS.getAttendanceInfraReadiness(),
  // ─── S1 — MANDAT-39 · lot 24 ───
  [SO + 'list_attendance_scopes']: () => PERIMETRES.listAttendanceScopes(),
  [SO + 'update_attendance_scope']: (p) => PERIMETRES.updateAttendanceScope(p),
  // ─── S2 — MANDAT-42 ───
  'portal_app.api.identity.same_person.list_records_to_link': () => COMPTES.listRecordsToLink(),
  'portal_app.api.identity.same_person.link_same_person': (p) => COMPTES.linkSamePerson(p),
  'portal_app.api.integrations.supervision.get_supervision': () => SUPERVISION.getSupervision(),
  'portal_app.api.integrations.supervision.get_supervision_flux': (p) => SUPERVISION.getSupervisionFlux(p),
  'portal_app.api.integrations.supervision.relancer_flux': (p) => SUPERVISION.relancerFlux(p),
  'portal_app.api.external.clients.get_external_clients': () => SYSTEMES.getExternalClients(),
  'portal_app.api.external.clients.create_external_client': (p) => SYSTEMES.createExternalClient(p),
  'portal_app.api.external.clients.change_external_client_key': (p) => SYSTEMES.changeExternalClientKey(p),
  'portal_app.api.external.clients.set_external_client_active': (p) => SYSTEMES.setExternalClientActive(p),
  'portal_app.api.external.clients.get_offline_access': () => SYSTEMES.getOfflineAccess(),
  'portal_app.api.external.clients.grant_offline_access': (p) => SYSTEMES.grantOfflineAccess(p),
  'portal_app.api.external.clients.revoke_offline_access': (p) => SYSTEMES.revokeOfflineAccess(p),
  'portal_app.api.academic.student_accounts.list_student_accounts': (p) => COMPTES.listStudentAccounts(p),
  'portal_app.api.academic.student_accounts.open_student_account': (p) => COMPTES.openStudentAccount(p),
  'portal_app.api.academic.student_accounts.invite_student': (p) => COMPTES.inviteStudent(p),
  'portal_app.api.academic.student_accounts.invite_waiting_students': (p) => COMPTES.inviteWaitingStudents(p),
  'portal_app.api.academic.student_accounts.link_existing_student_accounts': (p) => COMPTES.linkExistingStudentAccounts(p),
  'portal_app.api.external.verification_reviews.list_reviews': (p) => VERIFICATION.listReviews(p),
  'portal_app.api.external.verification_reviews.get_review': (p) => VERIFICATION.getReview(p),
  'portal_app.api.external.verification_reviews.answer_review': (p) => VERIFICATION.answerReview(p),
  'portal_app.api.academic.student_creation.list_students_outside_admission': () => HORS.listStudentsOutsideAdmission(),
  'portal_app.api.academic.student_creation.create_student_outside_admission': (p) => HORS.createStudentOutsideAdmission(p),
  'portal_app.api.bff.portal_services.list_portal_services': () => HORS.listPortalServices(),
  'portal_app.api.bff.portal_services.save_portal_service': (p) => HORS.savePortalService(p),
  // ─── fin S2 — MANDAT-42 ───
  // AN-09 (M3) : fermeture de session — cœur Frappe, no-op en simulacre.
  logout: (p) => ({}),
  // ─── MANDAT-14 (L4-C) · lectures neuves ─────────────────────────────────
  'portal_app.api.academic.people_search.search_people': (p) => L.searchPeople(p),
  'portal_app.api.academic.reorientation.list_target_terms': (p) => L.targetTerms(p),
  // S1 — MANDAT-40, lot 16 : réservé à la commission et à la direction (`?as=ga` lit le dossier sans ce panneau).
  'portal_app.api.academic.reorientation.get_mutualization_rate': (p) => mutualisation(p, readerRoles()),
  [MG + 'list_mhc_enrollments']: () => L.mhcEnrollments(),
  // ─── MANDAT-16 (L4-E) · les reliquats ───────────────────────────────────
  'portal_app.api.academic.ue_debt.list_debts': () => R.listDebts(),
  'portal_app.api.academic.ue_debt.list_debt_candidates': () => R.listDebtCandidates(),
  'portal_app.api.academic.ue_debt.list_debt_deliberations': () => R.listDebtDeliberations(),
  'portal_app.api.academic.ue_debt.prescribe_debt': (p) => R.prescribeDebt(p),
  'portal_app.api.academic.ue_debt.withdraw_debt': (p) => R.withdrawDebt(p),
  'portal_app.api.academic.ue_debt.record_debt_result': (p) => R.recordDebtResult(p),
  'portal_app.api.academic.ue_debt.validate_debt_result': (p) => R.validateDebtResult(p),
  'portal_app.api.academic.ue_debt.return_debt_result': (p) => R.returnDebtResult(p),
  'portal_app.api.academic.ue_debt.pronounce_debt_consequence': (p) => R.pronounceDebtConsequence(p),
  [DL + 'list_semester_results']: (p) => L.semesterResults(p),
  [DL + 'compute_semester_results']: (p) => L.computeSemesterResults(p),
  [MG + 'list_retake_candidates']: (p) => L.retakeCandidates(p),
  [MG + 'validate_mhc_enrollment']: (p) => L.validateMhcEnrollment(p),
  // MANDAT-14 (G-M7, C10) : la clôture — refus par défaut tant qu'un semestre court (`?etat=anticipee`) ; l'acte
  // anticipé, explicite et motivé, passe.
  'portal_app.api.academic.year_closure.close_academic_year': (p) => {
    const court = new URLSearchParams(location.search).get('etat') === 'anticipee';
    if (!p.new_current_year) {
      throw Object.assign(new Error('Préciser l’année qui devient courante.'), { code: 'VALIDATION' });
    }
    if (court && !Number(p.early_closure)) {
      throw Object.assign(new Error('L’année a un semestre qui court encore (2026-2027 (S2), fin le 2027-07-31) : '
        + 'clôture refusée. Une clôture anticipée est un acte explicite, motivé à part.'), { code: 'VALIDATION' });
    }
    if (Number(p.early_closure) && !(p.early_closure_reason || '').trim()) {
      throw Object.assign(new Error('Une clôture anticipée se motive (early_closure_reason).'), { code: 'VALIDATION' });
    }
    return { academic_year: p.academic_year, action: Number(p.early_closure) ? 'Clôture anticipée' : 'Clôture',
      new_current_year: p.new_current_year };
  },
  // MANDAT-14 (G-M4, Q10) : refuser une demande de relevé (l'émission : lot 4 de MANDAT-41, plus bas).
  'portal_app.api.academic.document_requests.refuse_document_request': (p) => {
    if (!(p.refusal_reason || '').trim()) {
      throw Object.assign(new Error('Un refus SE MOTIVE (refusal_reason).'), { code: 'VALIDATION' });
    }
    return { name: p.name, status: 'Refusée', refusal_category: p.refusal_category || null };
  },
  [MG + 'record_retake_grade']: (p) => L.recordRetakeGrade(p),
  // ─── Grappe 1 · châssis ─────────────────────────────────────────────────
  // E3' (maquette) : `?as=rf` ou `?as=de` rend un lecteur SANS les droits de charpente — pour voir la règle 3.
  'portal_app.api.identity.session_context.get_session_context': () =>
    F.sessionAs(new URLSearchParams(location.search).get('as')),
  // MANDAT-12 (M8) : `?ctx=plusieurs` — deux semestres couvrent aujourd'hui (S1 et un semestre de
  // parcours, même date de début) ; le serveur n'en choisit aucun et rend les candidats.
  'portal_app.api.academic.chassis.get_academic_context': () => (
    query('ctx') === 'plusieurs'
      ? { ...F.academicContext,
        terms: [...F.academicContext.terms, { id: 'T-S5-COM', label: 'S5 — parcours COM', parity: 'impair', academic_year: 'AY-2026' }],
        current: { year: 'AY-2026', term: null }, candidates: ['T-1', 'T-S5-COM'],
        note: 'Année académique 2026-2027 — plusieurs semestres sont en cours aujourd’hui : choisissez celui de votre travail.' }
      : F.academicContext),
  'portal_app.api.academic.chassis.get_work_queue': (p) => F.workQueue(p),
  'portal_app.api.academic.chassis.get_work_queue_counts': () => F.workQueueCounts,

  // ─── Grappe 2 · structure ───────────────────────────────────────────────
  // F3-FORMES : chaque fixture rend LA FORME SERVEUR (le return réel du .py) —
  // la forme d'écran est reconstruite par les adaptateurs.
  // MANDAT-33 (C1) : au serveur, le semestre de l'arbre et celui du contexte portent le même nom (Academic Term) ; le
  // simulacre les nommait autrement (« Semestre 3 », « T-1 ») — l'arbre prend ici le semestre courant du contexte.
  [ST + 'get_structure_tree']: (p) => arbreAuSemestreCourant(F.structureTree(p)),
  // MANDAT-33 (contrat de MANDAT-35) : chaque module porte sa version (`modified`), comme au serveur.
  [ST + 'get_ue']: (p) => {
    const d = F.ueDetail(p);
    return { ...d, modules: (d.modules || []).map((m) => ({ ...m, modified: m.modified || MOCK_MODIFIED })) };
  },
  [ST + 'get_module']: (p) => moduleLu(p && p.course),
  [ST + 'list_structure_options']: () => F.structureOptions,
  // E3' : le catalogue des filières lit `list_programs(include_inactive=1)` — servi par le simulacre de la
  // charpente (filières du banc) ; les sélecteurs de filière des autres écrans gardent leur simulacre.
  [ST + 'list_programs']: (p) => (p && Number(p.include_inactive) === 1 ? K.programCatalogue(p) : F.programs(p)),
  // Actes M2 g2 — forme serveur inline (UE + cycle de maquette).
  [ST + 'create_ue']: (p) => ({ name: 'UE-MOCK-0001', ue_name: (p.values || {}).ue_name }),
  [ST + 'update_ue']: (p) => ({ name: p && p.ue, ue_name: (p.values || {}).ue_name }),
  // MANDAT-12 (M3) — S-10 et les écritures de module, forme serveur.
  [ST + 'list_ue_module_catalogue']: (p) => ({
    ue: p.ue,
    modules: [
      ...((F.ueDetail({ ue: p.ue }) || {}).modules || []).map((m) => ({
        course: m.course, course_name: m.course_name, module_code: m.custom_module_code,
        coefficient: m.coefficient, module_nature: m.custom_module_nature, attached: true, linked_elsewhere: false })),
      { course: 'INF-209', course_name: 'Génie logiciel avancé', module_code: 'INF-209', coefficient: 2,
        module_nature: 'Standard', attached: false, linked_elsewhere: false },
      { course: 'INF-211', course_name: 'Projet tutoré', module_code: 'INF-211', coefficient: 3,
        module_nature: 'Stage', attached: false, linked_elsewhere: false },
    ],
  }),
  [ST + 'create_module']: () => ({ name: 'INF-299', custom_module_code: 'INF-299' }),
  [ST + 'update_module']: (p) => {
    gardeDeVersion(p && p.modified, PHRASE_VERSION_MODULE);
    return { name: p.course, modified: MOCK_MODIFIED };
  },
  [ST + 'attach_module_to_ue']: (p) => ({ name: p.ue, validation_status: 'Brouillon' }),
  [ST + 'detach_module_from_ue']: (p) => ({ name: p.ue, validation_status: 'Brouillon' }),
  [ST + 'propose_maquette']: () => ({ proposed: ['UE-MOCK-0001'], count: 1 }),
  [ST + 'validate_maquette']: () => ({ validated: ['UE-MOCK-0001'], count: 1 }),
  [ST + 'return_maquette_to_draft']: () => ({ returned: ['UE-MOCK-0001'], count: 1 }),
  // 🟢 F3-COR S1 : l'usage aval vit AU CHÂSSIS — la clé nue a disparu.
  'portal_app.api.academic.chassis.get_unit_usage': (p) => F.ueDownstreamUsage(p),

  // ─── Grappe 3 · répartition ─────────────────────────────────────────────
  [SA + 'get_service_plan']: (p) => F.servicePlan(p),
  [SA + 'get_service_coverage']: (p) => F.serviceCoverage(p),
  // MANDAT-33 (contrat de MANDAT-35) : chaque ligne porte sa version (`modified`), comme au serveur.
  [SA + 'list_service_lines']: (p) => F.serviceLines(p).map((r) => ({ ...r, modified: r.modified || MOCK_MODIFIED })),
  [SA + 'get_service_reconciliation']: (p) => F.serviceReconciliation(p),
  [SA + 'get_instructor_service_summary']: (p) => F.teacherLoad(p),
  [SA + 'get_service_realized']: (p) => serviceRealized(p),
  [SA + 'list_service_signals']: (p) => F.serviceSignals(p),
  // (get_service_progress : l'adaptateur compose list_service_lines + reconciliation)
  // Actes M2 g3 — mock + point d'appel ENSEMBLE. Réponses en FORME SERVEUR
  // (upsert : écho `applied`/`ignored_fields` ; propose/validate/carry :
  // contrat `batch_report`). Non stateful — le simulacre fait tourner l'écran,
  // il ne persiste rien. Inlinés ici (pas des fixtures exportées : rien à sonder).
  [SA + 'upsert_service_line']: (p) => svcUpsert(p),
  [SA + 'delete_service_line']: (p) => ({ deleted: p && p.name }),
  [SA + 'propose_service_lines']: () => svcProposeReport(),
  [SA + 'validate_service_lines']: (p) => svcValidateReport(p),
  [SA + 'return_service_line']: (p) => ({ name: p && p.name, validation_status: 'Brouillon' }),
  [SA + 'carry_over_service_lines']: () => svcCarryReport(),

  // ─── Grappe 4 · groupes et inscriptions ─────────────────────────────────
  // MANDAT-40 (dettes) : un groupe porte sa version, comme au serveur ; `update_group` refuse une version périmée.
  [GR + 'list_groups']: (p) => G.groups(p).map((g) => ({ ...g, modified: MOCK_MODIFIED })),
  [GR + 'get_group']: (p) => { const g = G.group(p); return g && { ...g, modified: MOCK_MODIFIED }; },
  [GR + 'list_group_candidates']: (p) => G.groupCandidates(p),
  [GR + 'get_cohort_overview']: (p) => G.cohortOverview(p),
  [GR + 'get_student_groups']: (p) => G.studentGroupsOf(p),
  // Actes M2 g4 — forme serveur inline (create + batch peuplement + désactivation).
  [GR + 'create_group']: (p) => {
    const v = p.values || {};
    if (!v.course && (v.group_based_on === 'Course' || ['TD', 'TP'].includes(v.custom_group_type))) {
      throw Object.assign(new Error('Choisissez le module : un groupe par module, de TD ou de TP se rattache à un module.'), { status: 417 });
    }
    return { name: 'SG-MOCK-0001', student_group_name: v.student_group_name };
  },
  [GR + 'add_students_to_group']: (p) => grpAddReport(p),
  [GR + 'deactivate_students_in_group']: (p) => ({ deactivated: (p.students || []) }),
  // MANDAT-12 (M1) — S-7 et les actes du détail d'un groupe, forme serveur.
  [GR + 'list_assignable_instructors']: (p) => G.assignableInstructors(p),
  [GR + 'update_group']: (p) => {
    gardeDeVersion(p && p.modified, "Ce groupe a été modifié par quelqu'un d'autre depuis que vous l'avez ouvert : "
      + "votre modification n'est pas enregistrée. Relisez-le, puis recommencez.");
    return { name: p.name, modified: MOCK_MODIFIED };
  },
  [GR + 'set_group_disabled']: (p) => ({ name: p.name, disabled: p.disabled }),
  [GR + 'transfer_student']: (p) => ({ status: 'transferred', student: p.student, from_group: p.from_group, to_group: p.to_group }),
  [GR + 'assign_instructor']: (p) => ({ group: p.group, status: 'assigned' }),
  [GR + 'remove_instructor']: (p) => ({ group: p.group, status: 'removed' }),
  // L'ACTE d'écriture — appelé sur un geste, jamais au chargement d'un écran. (La cascade d'admission
  // `create_student_from_applicant` n'est plus appelée par ce front : MANDAT-10, Q3.)
  [EN + 'replay_enrollment']: (p) => G.enrollmentReport(p),
  // MANDAT-12 (M7) — la complétion pédagogique, forme serveur.
  [EN + 'run_pedagogical_enrollment']: (p) => ({ student: p.student, course_enrollments: 3, groups: 1, skipped: 2 }),
  [EN + 'list_incomplete_enrollments']: (p) => G.enrollmentReplayQueue(p),
  [EN + 'list_moodle_orphans']: (p) => G.moodleOrphans(p),
  // La LECTURE du journal — c'est elle que l'écran du rapport consomme.
  // 🟢 RF-G-01 — apparié au chemin réel (le point d'appel est traduit).
  'portal_app.api.academic.enrollment_mgmt.get_enrollment_log': (p) => G.enrollmentLog(p),
  // MANDAT-20 (L4-G, E5) — le guichet des refus du pont (S-16) et son rejeu, forme serveur en ligne (Q9) : un refus
  // « program_unknown » à rejouer ; le rejeu rend la réponse du pont, cascade jouée et créée.
  [EN + 'list_failed_integrations']: (p) => ({
    count: p.__empty ? 0 : 1,
    flows: [{ key: 'admission_inscription', replayable: true,
      label: 'Inscription définitive reçue de l’admission, refusée avant la cascade (pont)' }],
    items: p.__empty ? [] : [{
      name: 'LOG-2027-0452', flow: 'admission_inscription',
      flow_label: 'Inscription définitive reçue de l’admission, refusée avant la cascade (pont)',
      source_doctype: 'Admission Applicant', source_name: 'ADM-2027-00412', status: 'Rejeté', failure_kind: 'critique',
      motive: 'program_unknown : Le programme « LIS-X » est inconnu du catalogue du campus.', attempt_count: 1,
      replay_reference: null, last_actor: 'pont@admission.invalid', last_attempt: '2027-03-15 08:40:00',
      created: '2027-03-15 08:40:00',
      pivots: { dossier_id: 'ADM-2027-00412', person_id: 'PERS-00412', client: 'ADMISSION-PONT',
        code: 'program_unknown', field: 'program' },
      replayable: true, replay_path: 'portal_app.api.academic.enrollment_mgmt.replay_admission_inscription',
    }],
    note: 'Guichet des flux en échec (DEC-342) : la reprise est un acte séparé — ce guichet ne rejoue rien.',
  }),
  [EN + 'replay_admission_inscription']: (p) => ({
    status: 'created_and_ins', dossier_id: 'ADM-2027-00412', event_id: 'inscription:ADM-2027-00412',
    student_applicant: 'EDU-APP-2027-00412', replayed_log: p.integration_log,
    cascade: { status: 'created', integration_log: 'LOG-2027-0453', errors: [] },
    student: 'E27P500412A', program_enrollment: 'PE-00412', code_inscription: '2627-LIS-L1-P-01',
  }),

  // ─── Grappe 5 · planning et examens ─────────────────────────────────────
  [PL + 'list_schedules']: (p) => P.schedules(p),
  [PL + 'get_schedule']: (p) => P.schedule(p),
  [PL + 'get_module_planning_summary']: (p) => P.modulePlanningSummary(p),
  [PL + 'check_schedule_conflicts']: (p) => P.scheduleConflicts(p),
  [PL + 'publish_schedules']: (p) => P.publishReport(p),
  // MANDAT-12 (M2) — S-9 et les écritures de séance, forme serveur.
  [PL + 'list_schedule_options']: (p) => P.scheduleOptions(p),
  [PL + 'create_schedule']: (p) => ({ name: 'CS-MOCK-0100', custom_status: 'Planifié', custom_planning_status: 'Brouillon',
    instructor: (p.values || {}).instructor || null, instructor_source: (p.values || {}).instructor ? 'choisi' : 'répartition' }),
  [PL + 'update_schedule']: (p) => ({ name: p.name, custom_status: 'Planifié', custom_planning_status: 'Modifié' }),
  [PL + 'assign_instructor']: (p) => ({ instructor: p.instructor, rows: (p.schedules || []).map((s) => ({ schedule: s, status: 'assigned' })) }),
  // Acte M2 g5 — changement de statut (dont annulation). Forme serveur inline.
  [PL + 'set_schedule_status']: (p) => ({ name: p && p.name, custom_status: p && p.status }),
  // S2 — MANDAT-41, lot 37 : les séances finies, dites tenues.
  [PL + 'mark_schedules_held']: (p) => ({ total: (p.schedules || []).length, succeeded_count: (p.schedules || []).length, failed_count: 0,
    succeeded: (p.schedules || []).map((s) => ({ schedule: s, status: 'held' })), failed: [], retry_ids: [] }),
  [PL + 'get_instructor_day_load']: (p) => P.instructorDayLoad(p),
  [PL + 'list_tp_requalification_candidates']: (p) => P.tpRequalification(p),
  [EX + 'list_exam_schedules']: (p) => P.examSchedules(p),
  [EX + 'get_exam_schedule']: (p) => N.examSchedule(p),
  // MANDAT-16 (G-E7) : la lecture du formulaire et l'acte de création (forme serveur : `exam_mgmt.py:174`).
  [PL + 'list_exam_options']: (p) => P.examOptions(p),
  [EX + 'create_exam_schedule']: (p) => {
    const v = typeof (p || {}).values === 'string' ? JSON.parse(p.values) : ((p || {}).values || {});
    return { name: 'EXAM-MOCK-0001', program: 'L2-GL', academic_year: v.academic_year || null,
      academic_term: v.academic_term || null };
  },
  [EX + 'populate_exam_students_from_group']: (p) => N.examPopulateReport(p),

  // ─── Grappe 6 · notes et délibération ───────────────────────────────────
  [GC + 'list_submissions_for_control']: (p) => N.submissionsForControl(p),
  // Actes M3 g6 — forme serveur inline.
  [GC + 'process_submission']: (p) => ({ name: p && p.name, status: 'En traitement' }),
  [GC + 'integrate_submission']: (p) => ({ name: p && p.name, status: 'Intégrée' }),
  [GC + 'reject_submission']: (p) => ({ name: p && p.name, status: 'Renvoyée' }),
  [DL + 'create_deliberation']: (p) => ({ name: 'DELIB-MOCK-0001', status: 'Brouillon' }),
  [DL + 'start_deliberation']: (p) => ({ name: p && p.name, status: 'En cours' }),
  [DL + 'add_decision']: (p) => ({ name: 'DEC-MOCK-0001', decision: p && p.decision }),
  [DL + 'withdraw_decision']: (p) => ({ name: p.deliberation, student: p.student, student_name: p.student }),   // S2 — MANDAT-41, lot 13
  [DL + 'apply_jury_ue_decision']: (p) => ({ ue_result: p && p.ue_result, kind: p && p.kind }),
  [DL + 'close_deliberation']: (p) => JURY.clore(p),
  [EX + 'remove_exam_students']: (p) => ({ total: 1, succeeded_count: 1, failed_count: 0, succeeded: [{ student: 'ETU-MOCK' , status: 'removed' }], failed: [], retry_ids: [] }),

  [MG + 'list_adjusted_module_averages']: (p) => N.adjustedModuleAverages(p),
  // S2 — MANDAT-41, lot 5 (DEC-392) : le jury, sa présidence, sa séance. `?as=director` montre la clôture.
  [DL + 'get_deliberation_dashboard']: (p) => ({ ...N.deliberationDashboard(p), ...JURY.duTableau(readerRoles()) }),
  'portal_app.api.academic.jury.get_jury_options': (p) => JURY.options(p),
  'portal_app.api.academic.jury.set_jury': (p) => JURY.composer(p),
  'portal_app.api.academic.jury.designate_representative': (p) => (p.kind === 'graduation' ? DIP.ecrire.representer(p, JURY.designer(p, readerRoles())) : JURY.designer(p, readerRoles())),
  'portal_app.api.academic.jury.issue_deliberation_minutes': () => JURY.etablir(),
  'portal_app.api.academic.jury.get_graduation_session': (p) => JURY.seance(p, DIP.trouver(p.name)),
  'portal_app.api.academic.jury.issue_graduation_minutes': (p) => JURY.etablirDiplome(p, DIP.trouver(p.name)),
  [DL + 'list_deliberations']: (p) => N.listDeliberations(p),
  // 🟢 Le manque du roster est COMBLÉ (stabilisation §3.2) : le module d'appel
  // consomme le drapeau du dashboard — la clé nue a disparu avec lui.

  // ─── Grappe 7 · les dossiers ────────────────────────────────────────────
  // 🔴 Les deux lectures transversales sont des manques nommés : aucune surface
  // ne les rend, les lectures serveur sont ÉCLATÉES par procédure.
  'portal_app.api.academic.dossiers_read.list_dossiers': (p) => D.dossiers(p),
  // MANDAT-12 (S-18) : la clé nue disparaît — la lecture unitaire a son chemin serveur.
  'portal_app.api.academic.dossiers_read.get_dossier': (p) => s18Dossier(p),
  // MANDAT-12 (M9) — ouvrir un dossier : les candidats signalés (forme serveur), puis la naissance en Brouillon.
  'portal_app.api.academic.abandonment.list_abandonment_candidates': (p) => ({
    as_of: '2026-09-10', academic_term: p.academic_term, note: 'SIGNAL uniquement — figurer n’emporte rien.',
    candidates: p.__empty ? [] : [
      { student: 'ETU-24-0164', status: 'ACT', fact_1_four_consecutive_weeks: true, fact_2_no_evaluation_line: false,
        fact_3_over_20_percent_prolonged: true, fact_4_leave_expired_no_return: false, term_absence_percent: 41, term_sessions: 58, weekly: [] },
      { student: 'ETU-24-0203', status: 'RED', fact_1_four_consecutive_weeks: false, fact_2_no_evaluation_line: true,
        fact_3_over_20_percent_prolonged: false, fact_4_leave_expired_no_return: false, term_absence_percent: 12, term_sessions: 58, weekly: [] },
    ] }),
  'portal_app.api.academic.abandonment.create_abandonment_finding': () => ({ name: 'ABD-2026-012', status: 'Brouillon' }),
  'portal_app.api.academic.discipline.create_disciplinary_case': () => ({ name: 'DIS-2026-021', status: 'Brouillon' }),
  'portal_app.api.academic.chassis.list_stalled_dossiers': (p) => D.awaitingOtherDecider(p),
  // S1 — MANDAT-40, lot 23 : à la forme du serveur.
  'portal_app.api.academic.discipline.list_active_suspensions': (p) => suspensionsActives(p),
  'portal_app.api.academic.discipline.list_suspensions_needing_moodle_reactivation': (p) => suspensionsARouvrir(p),
  'portal_app.api.academic.discipline.reactivate_moodle_after_expiry': (p) => rouvrirAcces(p),

  // ─── Grappe 8 · conseil pédagogique ─────────────────────────────────────
  // 🔴 AUCUN de ces chemins n'est tranché : la carte des surfaces ne porte pas
  // de conseil pédagogique. Voir `api/council.js` et le relevé des grappes 8-11.
  [EW + 'list_cps_candidates']: (p) => C.councilCandidates(p),
  [EW + 'list_cps_sessions']: (p) => ({ items: [{ name: 'PCS-MOCK-1' }] }),
  // MANDAT-12 (M5) — la forme S-17 ; `?cps=brouillon|convoquee|tenue` choisit l'état montré.
  [EW + 'get_cps_session']: (p) => s17Session(p),
  [EW + 'convoke_cps_session']: (p) => ({ name: p.name, status: 'Convoquée', notified: [] }),
  [EW + 'list_preconisations']: (p) => C.councilPreconisations(p),
  [EW + 'list_absence_threshold_signals']: (p) => C.absenceThresholds(p),
  // Actes M3 g8 — forme serveur inline (non stateful ; le mode branché fait foi).
  [EW + 'create_cps_session']: (p) => ({ name: 'PCS-MOCK-1', status: 'Brouillon', examined_count: 0 }),
  [EW + 'update_cps_examined']: (p) => ({ name: p.name, examined_count: (p.examined || []).length }),
  [EW + 'add_preconisation']: (p) => ({ name: 'PRECO-MOCK-1', kind: p.kind, status: 'Ouverte', owner_user: null, notification: null }),
  [EW + 'record_contract_finding']: (p) => ({ name: p.name, finding: p.finding, finding_on: '' }),
  [EW + 'close_preconisation']: (p) => ({ name: p.name, status: 'Clôturée' }),
  [EW + 'hold_cps_session']: (p) => ({ name: p.name, status: 'Tenue', unjustified_absences: [] }),

  // Actes M3 g7 — tronc du patron (instruire / décider). Forme serveur inline.
  'portal_app.api.academic.academic_leave_request.instruct_coa_request': (p) => ({ name: p.name, status: 'En revue' }),
  'portal_app.api.academic.academic_leave_request.decide_coa_request': (p) => ({ name: p.name, status: p.decision }),
  'portal_app.api.academic.leave_return.instruct_leave_return_request': (p) => ({ name: p.name, status: 'En revue' }),
  'portal_app.api.academic.leave_return.decide_leave_return_request': (p) => ({ name: p.name, status: p.decision }),

  // ─── Grappe 9 · documents et clôture ────────────────────────────────────
  // 🔴 Même statut. Le code de vérification NAÎT de l'émission : la fixture rend
  // `verification_code: null` avant l'acte, et ce n'est pas un oubli.
  'portal_app.api.academic.document_requests.list_document_requests': (p) => avecPieces(Z.documentRequests(p)),
  'portal_app.api.academic.academic_documents.revoke_document': (p) => revoquerPiece(p),
  'portal_app.api.academic.academic_documents.get_my_documents': (p) => documentsDe(p),
  'portal_app.api.academic.academic_documents.issue_document': (p) => delivrer(p),
  // S2 — MANDAT-41, lot 4 : les signataires, et l'émission d'une demande.
  'portal_app.api.academic.document_requests.fulfill_document_request': (p) => traiterDemande(p, Z.documentRequest(p)),
  // S2 — MANDAT-41, lot 6 (DEC-394).
  'portal_app.api.helpdesk.file_support.list_support_queue': (p) => SUPPORT.lister(p, readerRoles()),
  'portal_app.api.helpdesk.file_support.get_support_item': (p) => SUPPORT.lire(p, readerRoles()),
  'portal_app.api.helpdesk.file_support.take_support_request': (p) => SUPPORT.prendre(p, readerRoles()),
  'portal_app.api.helpdesk.file_support.answer_support_request': (p) => SUPPORT.repondre(p, readerRoles()),
  'portal_app.api.helpdesk.file_support.transfer_support_request': (p) => SUPPORT.transmettre(p, readerRoles()),
  'portal_app.api.helpdesk.annuaire_support.get_support_directory': (p) => SUPPORT.annuaire(p, readerRoles()),
  'portal_app.api.helpdesk.annuaire_support.save_support_service': (p) => SUPPORT.regler(p, readerRoles()),
  [GR + 'list_departed_members']: (p) => SUPPORT.listerPartis(p),
  [GR + 'remove_departed_student']: (p) => SUPPORT.retirerParti(p),
  'portal_app.api.academic.structure.save_mandatory_document_quiz': (p) => OBL.ecrireLeQuiz(p, readerRoles()),
  'portal_app.api.academic.graduation.revoke_graduation_document': (p) => DIP.ecrire.revoke_graduation_document(p, readerRoles()),
  // S2 — MANDAT-41, lot 10 : les indicateurs, et les campagnes d'évaluation.
  'insights_app.lanem_insights.api.kpi_trends.list_kpis_paginated': (p) => PILOTAGE.listKpis(p, readerRoles()),
  'insights_app.lanem_insights.api.kpi_trends.get_kpi_trend': (p) => PILOTAGE.kpiTrend(p, readerRoles()),
  'insights_app.lanem_insights.api.kpi_trends.refresh_kpis': (p) => PILOTAGE.refreshKpis(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.list_campaigns': (p) => PILOTAGE.listCampaigns(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.get_campaign': (p) => PILOTAGE.getCampaign(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.set_campaign_status': (p) => PILOTAGE.setCampaignStatus(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.set_exemption': (p) => PILOTAGE.setExemption(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.remove_exemption': (p) => PILOTAGE.removeExemption(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.set_comment_review': (p) => PILOTAGE.setCommentReview(p, readerRoles()),
  'teaching_eval.eval_core.api.campagnes.publish_comments': (p) => PILOTAGE.publishComments(p, readerRoles()),
  'teaching_eval.eval_core.api.insights_export.get_te_kpis': (p) => PILOTAGE.getSummary(p, readerRoles()),
  'teaching_eval.eval_core.api.integration_sync.run_full_sync': () => PILOTAGE.runFullSync(readerRoles()),
  'teaching_eval.eval_core.api.integration_sync.sync_student_to_eval': (p) => PILOTAGE.syncStudent(p, readerRoles()),
  'portal_app.api.documents.signatories.list_signatories': () => SIGNATAIRES.lister(readerRoles()),
  'portal_app.api.documents.signatories.save_signatory': (p) => SIGNATAIRES.enregistrer(p, readerRoles()),
  'portal_app.api.documents.signatories.get_issuance_options': (p) => SIGNATAIRES.choix(p),
  // MANDAT-16 (G-E6) : la forme du serveur.
  'portal_app.api.academic.year_closure.get_year_status': (p) => R.yearStatus(p),
  'portal_app.api.academic.year_closure.reopen_academic_year': (p) => R.reopenYear(p),

  // ─── Grappe 10 · diplomation ────────────────────────────────────────────
  // 🟢 RF-G-01 — chemins réels confrontés et posés (graduation.py, mêmes noms).
  // S1 — MANDAT-40, lot 19 : la liste a sa mémoire, les actes l'écrivent (`?as=direction` pour ceux du jury).
  // S1 — MANDAT-40, lot 35 : les documents obligatoires.
  'portal_app.api.academic.structure.list_mandatory_documents': (p) => OBL.lister(p, readerRoles()),
  'portal_app.api.academic.structure.get_mandatory_document': (p) => OBL.lire(p),
  'portal_app.api.academic.structure.save_mandatory_document': (p) => OBL.enregistrer(p, readerRoles()),
  'portal_app.api.academic.structure.move_mandatory_document': (p) => OBL.mener(p, readerRoles()),
  // S1 — MANDAT-40, lot 48 : les questionnaires d'évaluation des enseignements.
  'portal_app.api.academic.structure.list_evaluation_questionnaires': (p) => QUEST.lister(p, readerRoles()),
  'portal_app.api.academic.structure.save_evaluation_questionnaire': (p) => QUEST.enregistrer(p, readerRoles()),
  'portal_app.api.academic.structure.use_evaluation_questionnaire': (p) => QUEST.servir(p, readerRoles()),
  // S1 — MANDAT-40, lot 32 : les blocages financiers.
  'portal_app.api.finance.financial_blocking.list_financial_blocks': () => listerBlocages(),
  'portal_app.api.finance.financial_blocking.manual_unblock': (p) => leverBlocages(p),
  // S1 — MANDAT-40, lot 26 : les stages.
  'internship_app.api.suivi.list_internships': (p) => STG.lister(p, readerRoles()),
  'internship_app.api.suivi.resend_company_link': (p) => STG.renvoyer(p, readerRoles()),
  'internship_app.api.lifecycle.submit_final_report': (p) => STG.deposer(p, readerRoles()),
  'internship_app.api.lifecycle.schedule_defense': (p) => STG.planifier(p, readerRoles()),
  'internship_app.api.lifecycle.cancel_internship': (p) => STG.annuler(p, readerRoles()),
  'internship_app.api.evaluation.request_company_evaluation': (p) => STG.demander(p, readerRoles()),
  'internship_app.api.evaluation.preview_internship_grade': (p) => STG.apercu(p, readerRoles()),
  'internship_app.api.evaluation.finalize_internship_grade': (p) => STG.noter(p, readerRoles()),
  // S2 — MANDAT-41, lot 8 : la fiche seule, sous la forme de la liste
  'portal_app.api.academic.document_requests.get_document_request': (p) => Z.documentRequest(p),
  'portal_app.api.academic.graduation.get_graduation_dossier': (p) => DIP.lister({}, readerRoles()).dossiers.find((d) => d.name === p.name),
  'portal_app.api.academic.ue_debt.get_debt': (p) => R.listDebts().items.find((d) => d.name === p.name),
  'portal_app.api.academic.graduation.list_graduation_dossiers': (p) => DIP.lister(p, readerRoles()),
  'portal_app.api.academic.graduation.create_graduation_dossier': (p) => DIP.ecrire.create_graduation_dossier(p, readerRoles()),
  'portal_app.api.academic.graduation.attest_national_exam': (p) => DIP.ecrire.attest_national_exam(p, readerRoles()),
  'portal_app.api.academic.graduation.present_eligibility': (p) => DIP.ecrire.present_eligibility(p, readerRoles()),
  'portal_app.api.academic.graduation.open_graduation_jury': (p) => DIP.ecrire.open_graduation_jury(p, readerRoles()),
  'portal_app.api.academic.graduation.decide_graduation': (p) => DIP.ecrire.decide_graduation(p, readerRoles()),
  'portal_app.api.academic.graduation.reopen_after_adjournment': (p) => DIP.ecrire.reopen_after_adjournment(p, readerRoles()),
  'portal_app.api.academic.graduation.award_felicitations': (p) => DIP.ecrire.award_felicitations(p, readerRoles()),
  'portal_app.api.academic.graduation.issue_graduation_document': (p) => DIP.ecrire.issue_graduation_document(p, readerRoles()),

  // ─── Grappe 11 · attribution des rôles ──────────────────────────────────
  // 🔴 Le trou T5 : les rôles existent depuis F3-V0, rien ne permet de les
  // donner. `preview_grant_effect` n'est PAS simulé — l'écran ne le consomme
  // pas, parce que le panneau de dotation qui en dépend n'est pas produit.
  'portal_app.api.identity.role_administration.list_role_holders': (p) => Z.roleGrants(p),
  'portal_app.api.identity.role_administration.list_role_profiles': () => Z.roleProfiles(),
  'portal_app.api.identity.role_administration.list_anomalies': (p) => Z.grantAnomalies(p),
  'portal_app.api.identity.role_administration.get_assignment_journal': (p) => Z.grantJournal(p),
  // Actes M2 g11 — forme serveur inline (simulate + 5 écritures). Non stateful.
  'portal_app.api.identity.role_administration.list_roles_catalog': () => raCatalog(),
  'portal_app.api.identity.role_administration.simulate_assignment': (p) => raSimulate(p),
  'portal_app.api.identity.role_administration.apply_profile': (p) => raApplied(p),
  'portal_app.api.identity.role_administration.add_role': (p) => raApplied(p),
  'portal_app.api.identity.role_administration.remove_role': (p) => raApplied(p),
  'portal_app.api.identity.role_administration.add_scope': (p) => raApplied(p),
  'portal_app.api.identity.role_administration.remove_scope': (p) => raApplied(p),
  // ─── S1 — MANDAT-39 · lot 18 ───
  'portal_app.api.identity.role_administration.get_user_roles_detail': (p) => detailDesRoles(p, Z.roleGrants(), raCatalog().roles),

  // ─── Étapes 1 et 2 · charpente (MANDAT-10, E3', maquette) ───────────────
  // Proposés (⏳ E3') : la lecture du calendrier, les fériés, l'année courante.
  [ST + 'get_academic_calendar']: (p) => K.academicCalendar(p),
  [ST + 'add_holiday']: (p) => K.echo.holiday(p),
  [ST + 'remove_holiday']: (p) => K.echo.removed(p),
  [ST + 'set_current_academic_year']: (p) => K.echo.current(p),
  // Existants au serveur, sans écran jusqu'ici — échos de leur forme.
  [ST + 'create_academic_year']: (p) => K.echo.year(p),
  [ST + 'create_academic_term']: (p) => K.echo.term(p),
  [ST + 'get_program']: (p) => K.programDetail(p),
  [ST + 'create_program']: (p) => K.echo.program(p),
  [ST + 'update_program']: (p) => K.echo.program(p),
  [ST + 'set_program_active']: (p) => K.echo.active(p),
  [ST + 'create_academic_level']: (p) => K.echo.level(p),
  [ST + 'create_parcours']: (p) => K.echo.parcours(p),

  // ─── S1 — MANDAT-40 · lot 1 : les écrans relisent ce qu'ils ont enregistré ──────────────────────────────────────
  // Ces lignes remplacent celles de la grappe 2 (la dernière clé d'un objet gagne) : même forme, avec la mémoire.
  [ST + 'get_internship_config']: (p) => lireStages(p),
  [ST + 'save_internship_config']: (p) => poserStages(p),
  [ST + 'get_maquette_validation_status']: (p) => ({ program: p.program, academic_term: p.academic_term, counts: {},
    by_doctype: { 'Course UE': [], Parcours: [], 'MHC Module': [{ name: 'MHC-ANG-3', academic_term: p.academic_term, validation_status: 'Brouillon' }] } }),
  [ST + 'get_ue_shared_programs']: (p) => {
    const actives = (F.ueDetail({ ...p, ue: S1.ueDOrigine(p.ue) }).shared_programs || []).filter((x) => x.is_active);
    return { ue: p.ue, is_mutualized: !!actives.length, programs: actives.map((x, i) => ({ program: x.program,
      responsables: i ? [] : [{ user: 'k.bio@lanem.test', full_name: 'Koffi Bio' }] })) };
  },
  [ST + 'get_structure_tree']: (p) => S1.arbreGarde(arbreAuSemestreCourant(F.structureTree(p))),
  [ST + 'get_ue']: (p) => {
    const d = F.ueDetail({ ...p, ue: S1.ueDOrigine(p.ue) });
    return S1.ueGardee({ ...d, modified: MOCK_MODIFIED, modules: (d.modules || []).map((m) => ({ ...m, modified: MOCK_MODIFIED })) });
  },
  [ST + 'get_module']: (p) => S1.moduleGarde(moduleLu(S1.moduleDOrigine(p.course))),
  'portal_app.api.academic.chassis.get_unit_usage': (p) => F.ueDownstreamUsage({ ...p, ue: S1.ueDOrigine(p.ue) }),
  [ST + 'update_ue']: (p) => {
    gardeDeVersion(p && p.modified, "Cette unité a été modifiée par quelqu'un d'autre depuis que vous l'avez ouverte : "
      + 'relisez-la, puis refaites votre modification.');
    return S1.modifierUe(p, (ue) => F.ueDownstreamUsage({ ue }).lock.locked);
  },
  [ST + 'update_module']: (p) => {
    gardeDeVersion(p && p.modified, PHRASE_VERSION_MODULE);
    return S1.modifierModule(p, MOCK_MODIFIED);
  },
  [ST + 'get_academic_calendar']: (p) => S1.calendrierGarde(K.academicCalendar(p)),
  [ST + 'update_academic_year']: (p) => S1.modifierAnnee(p, K.academicCalendar({})),
  [ST + 'update_academic_term']: (p) => S1.modifierSemestre(p),
  // Lot 2 : niveau, parcours, MHC.
  [ST + 'get_program']: (p) => S1.ficheGardee(K.programDetail(p), !!p.__empty),
  [ST + 'update_academic_level']: (p) => S1.modifierNiveau(p),
  [ST + 'update_parcours']: (p) => S1.modifierParcours(p),
  [ST + 'create_mhc']: (p) => S1.creerMhc(p),
  [ST + 'update_mhc']: (p) => S1.modifierMhc(p),
  // Lot 3 : le guichet des inscriptions.
  [EN + 'get_student_enrollments']: (p) => S1I.inscriptionsDe(p),
  [EN + 'list_enrollment_choices']: (p) => S1I.choixDe(p),
  [EN + 'create_program_enrollment']: (p) => S1I.inscrireProgramme(p),
  [EN + 'enroll_student_in_course']: (p) => S1I.inscrireModule(p),
  [EN + 'withdraw_course_enrollment']: (p) => S1I.retirerModule(p),
  [EN + 'enroll_student_in_mhc']: (p) => S1I.inscrireMhc(p),
  [EN + 'run_pedagogical_enrollment']: (p) => S1I.completer(p),
  [EN + 'list_moodle_orphans']: (p) => S1I.orphelins(p),
  // Lot 15 : les réinscriptions.
  [EN + 'list_reenrollments']: (p) => S1I.reinscriptions(p),
  'portal_app.api.academic.reenrollment.reenroll_from_leave': (p) => S1I.reinscrire(p),
  'portal_app.api.academic.reenrollment.reenroll_from_deliberation': (p) => S1I.reinscrire(p),
  'portal_app.api.academic.reenrollment.activate_reoriented_student': (p) => S1I.constaterRentree(p),
  // Lot 4 : sites, partenaires, choix de parcours.
  [ST + 'list_sites']: (p) => S1R.listerSites(p),
  [ST + 'create_site']: (p) => S1R.creerSite(p),
  [ST + 'update_site']: (p) => S1R.modifierSite(p),
  [ST + 'list_partners']: (p) => S1R.listerPartenaires(p),
  [ST + 'create_partner']: (p) => S1R.creerPartenaire(p),
  [ST + 'update_partner']: (p) => S1R.modifierPartenaire(p),
  [ST + 'list_path_choices']: (p) => S1R.listerChoix(p),
  [ST + 'create_path_choice']: (p) => S1R.poserChoix(p),
  [ST + 'update_path_choice']: (p) => S1R.changerChoix(p),
  // Lot 22 : les espaces Moodle.
  [ST + 'list_moodle_spaces']: (p) => listerEspaces(p, p.__empty ? {} : S1.arbreGarde(F.structureTree({}))),
  [ST + 'link_moodle_space']: (p) => relierEspace(p),
  [ST + 'unlink_moodle_space']: (p) => arreterEspace(p),
  // Lot 11 : les plans de groupes ; écrivent le RF et l'EM (le lecteur par défaut porte l'EM).
  [ST + 'list_group_plans']: (p) => S1P.listerPlans(p, p.__empty ? {} : S1.arbreGarde(F.structureTree({})),
    readerRoles().some((r) => ['Responsable de formation', 'Education Manager'].includes(r))),
  [ST + 'create_group_plan']: (p) => S1P.creerPlan(p, S1.arbreGarde(F.structureTree({}))),
  [ST + 'update_group_plan']: (p) => S1P.modifierPlan(p, S1.arbreGarde(F.structureTree({}))),

  // ─── S1 — MANDAT-39 · lot 7 : les épreuves et les moyennes de module se relisent après l'acte ───
  [EX + 'list_exam_schedules']: (p) => P.examSchedules(p).map(EPREUVES.relire),
  [EX + 'get_exam_schedule']: (p) => EPREUVES.relire(N.examSchedule(p)),
  'portal_app.api.academic.s1_evaluations.list_exam_candidates': (p) => EPREUVES.listExamCandidates(p),
  [EX + 'add_exam_students']: (p) => EPREUVES.addExamStudents(p),
  [EX + 'update_exam_schedule']: (p) => EPREUVES.updateExamSchedule(p),
  [EX + 'check_exam_move']: (p) => EPREUVES.checkExamMove(p),   // S2 — MANDAT-41 (DEC-393)
  'portal_app.api.academic.s1_evaluations.list_module_averages': (p) => MOYENNES.listModuleAverages(p),
  'portal_app.api.academic.s1_evaluations.get_module_averages': (p) => MOYENNES.getModuleAverages(p),
  [MG + 'validate_module_average']: (p) => MOYENNES.validateModuleAverage(p),
  // ─── S1 — MANDAT-39 · lot 8 : demandes de modification de note, échéances de saisie ───
  'portal_app.api.academic.s1_evaluations.list_modification_requests': (p) => MOYENNES.listModificationRequests(p),
  [GC + 'decide_modification']: (p) => MOYENNES.decideModification(p),
  'portal_app.api.academic.s1_evaluations.list_module_deadlines': (p) => MOYENNES.listModuleDeadlines(p),
  [GC + 'set_module_deadline']: (p) => MOYENNES.setModuleDeadline(p),
  // ─── fin S1 — MANDAT-39 ───
};

/* ── Acte de peuplement de groupe (M2 g4) — rapport de masse, forme serveur ── */
function grpAddReport(p = {}) {
  const students = p.students || [];
  const ok = students.slice(0, Math.max(1, students.length - 1)).map((s) => ({ student: s, student_name: s, status: 'added' }));
  const ko = students.slice(Math.max(1, students.length - 1)).map((s) => ({ student: s, student_name: s, status: 'error', message: 'Inscription au programme hors filière éligible.' }));
  return { total: students.length, succeeded_count: ok.length, failed_count: ko.length,
    succeeded: ok, failed: ko, retry_ids: [] };
}

/* ── Actes d'administration des rôles (M2 g11) — forme serveur, non stateful ── */
function raCatalog() {
  return {
    roles: [
      { role: 'Responsable de formation', opens: 'Maquette pédagogique de sa filière.', scoped: true, bypass: false, decision_bearer: false },
      { role: 'Directeur des Études', opens: 'Autorité académique : valide les maquettes, prononce.', scoped: false, bypass: true, decision_bearer: true },
      { role: 'Gestionnaire académique', opens: 'Charpente structurelle et scolarité.', scoped: false, bypass: true, decision_bearer: false },
    ],
    forbidden: [{ role: 'System Manager', why: 'administration technique — hors surface métier' }],
  };
}
function raSimulate(p = {}) {
  const before = { roles: ['Responsable de formation'], scopes: ['LIS'] };
  const after = { roles: ['Responsable de formation'], scopes: ['LIS'] };
  if (p.kind === 'role_ajoute') after.roles = [...new Set([...before.roles, p.value])];
  else if (p.kind === 'role_retire') after.roles = before.roles.filter((r) => r !== p.value);
  else if (p.kind === 'portee_armee') after.scopes = [...new Set([...before.scopes, p.value])];
  else if (p.kind === 'portee_retiree') after.scopes = before.scopes.filter((s) => s !== p.value);
  const warnings = (p.kind === 'role_ajoute' && (p.value === 'Directeur des Études' || p.value === 'Gestionnaire académique'))
    ? [{ code: 'W-CLOISONNEMENT', message: 'CE CUMUL ANNULE LE CLOISONNEMENT : la personne verra toutes les filières.' }]
    : [];
  return {
    target_user: p.target_user, change: { kind: p.kind, value: p.value },
    before, after, would_be_noop: JSON.stringify(before) === JSON.stringify(after),
    opens: p.kind === 'role_ajoute' ? [{ role: p.value, opens: 'Ce que ce rôle ouvre (rédigé au serveur).' }] : [],
    scope_report: { note: 'Portée effective calculée au serveur.' },
    warnings,
    acknowledgement_contract: 'L’attribution exige l’accusé de ces codes, exactement.',
  };
}
function raApplied(p = {}) {
  return { status: 'appliqué', target_user: p.target_user, state: { roles: [], scopes: [] },
    warnings: [], journal: 'RAL-MOCK-0001' };
}

/* ── Actes de répartition (M2 g3) — helpers locaux, forme serveur ──────────── */
const SVC_ALLOWED = ['instructor', 'course', 'activity_type', 'program',
  'student_group', 'academic_year', 'hours'];
// MANDAT-33 (contrat de MANDAT-35) : la version que le simulacre rend (non stateful : toujours la même).
const MOCK_MODIFIED = '2026-12-01 09:00:00.000000';
// Les phrases du serveur (`structure.py` PHRASE_VERSION_MODULE, `service_allocation.py` PHRASE_VERSION_LIGNE).
const PHRASE_VERSION_MODULE = 'Ce module a été modifié par quelqu\'un d\'autre depuis que vous l\'avez ouvert : relisez-le, '
  + 'puis refaites votre modification.';
const PHRASE_VERSION_LIGNE = 'Cette ligne de service a été modifiée par quelqu\'un d\'autre depuis que vous l\'avez ouverte : '
  + 'relisez-la, puis refaites votre modification.';
/**
 * MANDAT-33 : la garde de version du serveur (`garde_de_version`), au simulacre — une version envoyée AU PREMIER NIVEAU
 * et différente de la sienne rend un 409 (`VersionPerimee`), avec la phrase du serveur ; sans version, rien n'est
 * comparé (l'ancien front), comme au serveur. Une version glissée dans `values` n'est pas lue (le serveur l'ignore).
 */
function gardeDeVersion(modified, phrase) {
  if (modified && modified !== MOCK_MODIFIED) {
    throw Object.assign(new Error(phrase), { code: 'VersionPerimee', status: 409 });
  }
}

/* ── MANDAT-33 — la maquette du simulacre au semestre du contexte ; un module relu (`get_module`) ──────── */
function arbreAuSemestreCourant(d) {
  const t = F.academicContext.current && F.academicContext.current.term;
  if (!d || !t) return d;
  return { ...d, terms: (d.terms || []).map((term) => ({
    ...term, name: t, ues: (term.ues || []).map((u) => ({ ...u, academic_term: t })),
  })) };
}
function moduleLu(course) {
  for (const term of F.structureTree({}).terms || []) {
    for (const ue of term.ues || []) {
      const m = (ue.modules || []).find((x) => x.course === course);
      if (m) {
        const { volumes, coefficient, course: _c, ...row } = m;
        return { ...row, name: course, modified: MOCK_MODIFIED };
      }
    }
  }
  throw Object.assign(new Error('Module « ' + course + ' » introuvable.'), { code: 'NOT_FOUND', status: 404 });
}
function svcUpsert(params = {}) {
  if (params.name) gardeDeVersion(params.modified, PHRASE_VERSION_LIGNE);
  const values = params.values || {};
  const applied = {};
  for (const f of SVC_ALLOWED) applied[f] = values[f] ?? null;
  return {
    name: params.name || 'SRV-MOCK-0001',
    validation_status: 'Brouillon',
    applied,
    ignored_fields: Object.keys(values).filter((k) => !SVC_ALLOWED.includes(k)).sort(),
    modified: MOCK_MODIFIED,
  };
}
function svcProposeReport() {
  const ok = [
    { line: 'SRV-MOCK-0002', course: 'Algèbre linéaire', status: 'proposed' },
    { line: 'SRV-MOCK-0003', course: 'Introduction à la programmation Python', status: 'proposed' },
  ];
  const ko = [{ line: 'SRV-MOCK-0001', course: 'Expression écrite et orale', status: 'error',
    message: 'Ligne sans enseignant — le titulaire est exigé à la proposition.' }];
  return { total: ok.length + ko.length, succeeded_count: ok.length, failed_count: ko.length,
    succeeded: ok, failed: ko, retry_ids: ko.map((l) => l.line),
    proposed: ok.map((l) => l.line), count: ok.length };
}
function svcValidateReport(params = {}) {
  const names = params.names || [];
  const ok = names.map((n) => ({ line: n, status: 'validated' }));
  return { total: ok.length, succeeded_count: ok.length, failed_count: 0,
    succeeded: ok, failed: [], retry_ids: [], validated: names };
}
function svcCarryReport() {
  const ok = [
    { source: 'SRV-2025-0001', course: 'Algèbre linéaire', status: 'reconduite', name: 'SRV-MOCK-0010' },
    { source: 'SRV-2025-0002', course: 'Architecture matérielle', status: 'déjà présente', name: 'SRV-MOCK-0011' },
  ];
  return { total: ok.length, succeeded_count: ok.length, failed_count: 0,
    succeeded: ok, failed: [], retry_ids: [] };
}

/** MANDAT-16 (L4-E) : le dépôt d'un fichier (`uploadFile`) — rien n'est gardé ; la forme du document File. */
export async function mockUpload(file) {
  await new Promise((r) => setTimeout(r, LATENCY));
  const nom = (file && file.name) || 'piece.pdf';
  return { name: 'FILE-MOCK-' + nom, file_name: nom, file_url: '/private/files/' + nom, is_private: 1 };
}

export async function mockCall(method, params = {}) {
  await new Promise((r) => setTimeout(r, LATENCY));

  // Bascule de mise au point : ?simulate=denied|error|empty sur l'URL fait
  // tomber TOUS les appels dans un état, pour voir les branches en vrai.
  const sim = new URLSearchParams(location.search).get('simulate');
  if (sim === 'denied') throw denied(F.denial.message, F.denial.details);
  if (sim === 'error') throw Object.assign(new Error('Le serveur n’a pas répondu.'), { code: 'SERVER_ERROR' });

  const handler = HANDLERS[method];
  if (!handler) {
    throw Object.assign(new Error('Point d’entrée non simulé : ' + method), { code: 'NOT_IMPLEMENTED' });
  }
  // `__empty` vient de la bascule d'URL ; `__fail` vient de l'APPELANT — une vue
  // qui veut montrer côté à côté un cas passé et un cas refusé. Les deux
  // traversent tels quels : le simulacre ne filtre pas les paramètres.
  return handler(sim === 'empty' ? { ...params, __empty: true } : params);
}

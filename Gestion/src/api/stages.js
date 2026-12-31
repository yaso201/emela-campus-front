/**
 * Les stages, menés par la scolarité (S1 — MANDAT-40, lot 26).
 *
 * Le serveur nomme les actes du lecteur sur chaque stage (`acts`) : l'écran ne recopie aucune garde. Le lien de l'entreprise ne
 * revient jamais ici ; il ne part qu'à son courriel.
 */
import { call } from './client.js';

/** 🟢 `list_internships(closed?)` : les stages vivants, ou les clos ; 300 au plus, `count` dit le total. */
export const listInternships = (p) => call('internship_app.api.suivi.list_internships', { closed: p.closed ? 1 : 0 });

/** 🟢 `resend_company_link(internship_name)`. ÉCRITURE : un lien neuf part à l'entreprise, l'ancien cesse de valoir. */
export const resendCompanyLink = (p) => call('internship_app.api.suivi.resend_company_link', { internship_name: p.internship_name });

/** 🟢 `submit_final_report(internship_name)`. ÉCRITURE : un rapport remis sur papier ; l'étudiant dépose le sien depuis son espace. */
export const recordPaperReport = (p) => call('internship_app.api.lifecycle.submit_final_report', { internship_name: p.internship_name });

/** 🟢 `schedule_defense(internship_name, defense_date, defense_location?)`. ÉCRITURE. */
export const scheduleDefense = (p) => call('internship_app.api.lifecycle.schedule_defense',
  { internship_name: p.internship_name, defense_date: p.defense_date, defense_location: p.defense_location });

/** 🟢 `cancel_internship(internship_name, reason)`. ÉCRITURE : sans retour. */
export const cancelInternship = (p) => call('internship_app.api.lifecycle.cancel_internship', { internship_name: p.internship_name, reason: p.reason });

/** 🟢 `request_company_evaluation(internship_name)`. ÉCRITURE : la grille part à l'entreprise ; une demande neuve ferme l'ancienne. */
export const requestCompanyEvaluation = (p) => call('internship_app.api.evaluation.request_company_evaluation', { internship_name: p.internship_name });

/** 🟢 `preview_internship_grade(internship_name, grade_report, grade_oral)` : la note telle qu'elle sera, sans l'écrire. */
export const previewInternshipGrade = (p) => call('internship_app.api.evaluation.preview_internship_grade',
  { internship_name: p.internship_name, grade_report: p.grade_report, grade_oral: p.grade_oral });

/** 🟢 `finalize_internship_grade(internship_name, grade_report, grade_oral)`. ÉCRITURE : définitive. */
export const finalizeInternshipGrade = (p) => call('internship_app.api.evaluation.finalize_internship_grade',
  { internship_name: p.internship_name, grade_report: p.grade_report, grade_oral: p.grade_oral });

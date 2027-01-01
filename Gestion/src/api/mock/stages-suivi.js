// S1 — MANDAT-40, lot 26 : les stages suivis par la scolarité, gardés en mémoire. Les statuts, les actes et les refus sont ceux du serveur.
import { denied } from '../client.js';

const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const iso = (jours) => new Date(Date.now() + jours * 86400000).toISOString().slice(0, 10);
const heure = (jours) => iso(jours) + ' 09:00:00';
const CLOS = ['Noté', 'Refusé', 'Annulé'];
const GERE = ['Education Manager', 'Internship Coordinator', 'System Manager'];
const EVALUE = ['Education Manager', 'Director', 'System Manager'];
const POIDS = { report: 40, oral: 40, company: 20 };

let lignes = null;
const base = () => {
  const s = (n, student_name, status, plus = {}) => ({ name: 'STG-2027-0' + n, student: 'ETU-2027-00' + n, student_name, status,
    program: 'LIS', program_label: 'Licence Informatique et systèmes', company_name: 'Sahel Numérique', company_city: 'Cotonou',
    company_supervisor_name: 'Clarisse Hounsou', company_supervisor_email: 'c.hounsou@entreprise.test', company_supervisor_phone: '+2290197000000',
    academic_tutor: 'ENS-3', academic_tutor_name: 'Pr Kossi Adjovi', mission_title: 'Suivi des stocks en ligne', start_date: iso(20), end_date: iso(110),
    convention_url: null, report_url: null, defense_date: null, absence_rate_unjustified: 0, company_grade: null, link_sent_at: null, link_expires_at: null, monthly_reports: [], tutor_can_sign: true, ...plus });
  lignes = lignes || [
    s(11, 'Awa Sossa', 'Fiche soumise', { link_sent_at: heure(-12), link_expires_at: heure(-2) }),
    s(12, 'Koffi Dossou', 'Convention signée étudiant', { company_name: 'Atelier Bois du Mono', convention_url: '/private/files/convention-12.pdf', link_sent_at: heure(-1), link_expires_at: heure(6) }),
    s(19, 'Luc Houessou', 'Convention signée tuteur entreprise', { academic_tutor: 'ENS-9', academic_tutor_name: 'Dr Rita Zinsou', tutor_can_sign: false, convention_url: '/private/files/convention-19.pdf' }),   // S2 — MANDAT-41, lot 27
    s(13, 'Mariam Bio', 'En cours', { monthly_reports: [
      { period_year: '2027', period_month: '01', status: 'Validé', validated_at: heure(-28), working_days_in_period: 21, days_present: 19, days_absent_justified: 1, days_absent_unjustified: 1 },
      { period_year: '2027', period_month: '02', status: 'En attente', validated_at: null, working_days_in_period: 20, days_present: 20, days_absent_justified: 0, days_absent_unjustified: 0 }], start_date: iso(-60), end_date: iso(10), convention_url: '/private/files/convention-13.pdf' }),
    s(14, 'Jules Agossou', 'Rapport déposé', { start_date: iso(-100), end_date: iso(-10), convention_url: '/private/files/convention-14.pdf', report_url: '/private/files/rapport-14.pdf', final_report_submitted_at: heure(-3) }),
    s(15, 'Reine Gnonlonfin', 'Soutenance planifiée', { start_date: iso(-110), end_date: iso(-20), report_url: '/private/files/rapport-15.pdf', final_report_submitted_at: heure(-12), defense_date: iso(4), defense_location: 'Salle 4' }),
    s(16, 'Sadia Moussa', 'Soutenance planifiée', { start_date: iso(-120), end_date: iso(-25), report_url: '/private/files/rapport-16.pdf', final_report_submitted_at: heure(-20), defense_date: iso(-2), defense_location: 'Salle 4',
      company_grade: 16, company_comment: 'Sérieuse, à l’aise avec l’équipe.', link_sent_at: heure(-9), link_expires_at: heure(21), absence_rate_unjustified: 12 }),
    s(17, 'Paul Tossou', 'Noté', { start_date: iso(-200), end_date: iso(-110), defense_date: iso(-90), company_grade: 15, grade_report: 12.5, grade_oral: 14, internship_grade: 13.6, final_grade_capped: 13.6, grade_cap_applied: 'Aucun' }),
    s(18, 'Inès Kponou', 'Refusé', { rejection_reason: 'Plus de place cet été' }),
  ];
  return lignes;
};
const trouver = (p) => base().find((s) => s.name === p.internship_name) || refus('Stage introuvable.');
const exiger = (roles, permis) => { if (!roles.some((r) => permis.includes(r))) throw denied('Accès non autorisé.'); };
const attendu = (s, statut, m) => { if (s.status !== statut) refus(m + ' Statut actuel : ' + s.status + '.'); };

function actes(s, roles) {
  const [gere, evalue] = [GERE, EVALUE].map((l) => roles.some((r) => l.includes(r)));
  return [
    ['Fiche soumise', 'Convention signée étudiant'].includes(s.status) && evalue && 'resend_link',
    s.status === 'En cours' && gere && 'record_report',
    s.status === 'Rapport déposé' && gere && 'schedule_defense',
    s.status === 'Soutenance planifiée' && s.company_grade == null && evalue && 'request_evaluation',
    s.status === 'Soutenance planifiée' && s.company_grade != null && roles.includes('Education Manager') && 'grade',
    !CLOS.includes(s.status) && gere && 'cancel',
  ].filter(Boolean);
}
export function lister(p, roles) {
  exiger(roles, [...GERE, ...EVALUE]);
  const l = p.__empty ? [] : base().filter((s) => CLOS.includes(s.status) === !!p.closed).map((s) => ({ ...s, acts: actes(s, roles) }));
  return { internships: l, count: l.length, limit: 300 };
}
const plafonner = (s, brute) => [[33, 'Invalidé', 0], [20, '10/20', 10], [10, '14/20', 14]].find(([seuil]) => s.absence_rate_unjustified >= seuil)
  || [0, 'Aucun', brute];
export function apercu(p, roles) {
  exiger(roles, EVALUE);
  const s = trouver(p);
  if (s.company_grade == null) refus('L’entreprise n’a pas encore évalué ce stage.');
  if ([p.grade_report, p.grade_oral].some((n) => typeof n !== 'number' || n < 0 || n > 20)) refus('Les notes sont obligatoires : un nombre de 0 à 20.');
  const brute = Math.round((p.grade_report * POIDS.report + p.grade_oral * POIDS.oral + s.company_grade * POIDS.company)) / 100;
  const [, grade_cap_applied, max] = plafonner(s, brute);
  return { company_grade: s.company_grade, weights: { ...POIDS }, internship_grade: brute, grade_cap_applied, final_grade: Math.min(brute, max) };
}
export function noter(p, roles) {
  const a = apercu(p, roles);
  const s = trouver(p);
  Object.assign(s, { status: 'Noté', grade_report: p.grade_report, grade_oral: p.grade_oral, internship_grade: a.internship_grade, final_grade_capped: a.final_grade, grade_cap_applied: a.grade_cap_applied });
  return { internship: s.name, final_grade_capped: a.final_grade };
}
export function renvoyer(p, roles) {
  exiger(roles, EVALUE);
  const s = trouver(p);
  if (!['Fiche soumise', 'Convention signée étudiant'].includes(s.status)) refus('L’entreprise n’attend aucun lien à ce stade.');
  Object.assign(s, { link_sent_at: heure(0), link_expires_at: heure(s.status === 'Fiche soumise' ? 10 : 7) });
  return { internship: s.name, sent_to: s.company_supervisor_email };
}
export function deposer(p, roles) {
  exiger(roles, GERE);
  const s = trouver(p);
  attendu(s, 'En cours', 'Le rapport ne peut être déposé que lorsque le stage est en cours.');
  Object.assign(s, { status: 'Rapport déposé', final_report_submitted_at: heure(0) });
  return { status: 'success', internship: s.name };
}
export function planifier(p, roles) {
  exiger(roles, GERE);
  const s = trouver(p);
  attendu(s, 'Rapport déposé', 'La soutenance ne peut être planifiée qu’après dépôt du rapport.');
  if (!(p.defense_date > iso(0))) refus('La date de soutenance doit être postérieure à aujourd’hui.');
  Object.assign(s, { status: 'Soutenance planifiée', defense_date: p.defense_date, defense_location: p.defense_location || null, link_sent_at: null, link_expires_at: null });
  return { status: 'success', internship: s.name };
}
export function demander(p, roles) {
  exiger(roles, EVALUE);
  const s = trouver(p);
  attendu(s, 'Soutenance planifiée', 'L’évaluation se demande une fois la soutenance planifiée.');
  Object.assign(s, { link_sent_at: heure(0), link_expires_at: heure(30) });
  return { internship: s.name };
}
export function annuler(p, roles) {
  exiger(roles, GERE);
  if (!p.reason) refus('Le motif d’annulation est obligatoire.');
  Object.assign(trouver(p), { status: 'Annulé', cancellation_reason: p.reason });
  return { status: 'success' };
}

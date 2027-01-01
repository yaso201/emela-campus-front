// S1 — MANDAT-40, lot 26 : les actes de la scolarité sur un stage, mis en mots. Le serveur dit lesquels reviennent au lecteur
// (`acts`) ; ici, seulement comment ils se nomment, ce qu'ils demandent et ce qu'ils produisent.
import {
  cancelInternship, finalizeInternshipGrade, recordPaperReport, requestCompanyEvaluation, resendCompanyLink, scheduleDefense,
} from '../../api/stages.js';

export const jour = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');
export const note = (v) => (v == null || v === '' ? '—' : String(Math.round(Number(v) * 100) / 100).replace('.', ','));

/** S2 — MANDAT-41 (Q-41-14) : un relevé de présence du mois, que le serveur crée et que l'entreprise confirme. */
export function releve(r) {
  const nom = new Date(r.period_year + '-' + r.period_month + '-01T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  if (r.status !== 'Validé') return { mois: nom, texte: r.status === 'Non validé' ? 'L’entreprise n’a pas répondu à temps.' : 'L’entreprise doit le confirmer, par le lien reçu par courriel.' };
  const absences = [[r.days_absent_justified, 'justifiée'], [r.days_absent_unjustified, 'non justifiée']].filter(([n]) => n)
    .map(([n, mot]) => n + ' absence' + (n > 1 ? 's ' : ' ') + mot + (n > 1 ? 's' : ''));
  return { mois: nom, texte: [r.days_present + (r.days_present > 1 ? ' jours présents sur ' : ' jour présent sur ') + r.working_days_in_period, ...absences].join(', ') + '. Confirmé le ' + jour(r.validated_at) + '.' };
}

/** « 14,5 » ou « 14.5 » → 14.5 ; tout le reste, vide compris → null. Un champ `number` rend un nombre, pas une chaîne. */
export function lireNote(saisie) {
  const s = String(saisie ?? '').trim().replace(',', '.');
  const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  return n != null && n <= 20 ? n : null;
}

/** Ce que chaque statut attend, et de qui (D04 § 4.2). `pill` : la teinte de la pastille. */
export const ATTENTES = {
  'Fiche soumise': { pill: 'recue', texte: 'L’entreprise doit répondre à la fiche, par le lien reçu par courriel.' },
  'Tuteur entreprise validé': { pill: 'propose', texte: 'La convention se prépare.' },
  'Convention générée': { pill: 'propose', texte: 'L’étudiant doit signer la convention, depuis son espace.' },
  'Convention signée étudiant': { pill: 'propose', texte: 'L’entreprise doit signer la convention, par le lien reçu par courriel.' },
  'Convention signée tuteur entreprise': { pill: 'propose', texte: 'Le tuteur académique doit signer, depuis son espace.' },
  'En cours': { pill: 'valide', texte: 'L’étudiant doit déposer son rapport, depuis son espace.' },
  'Rapport déposé': { pill: 'a_instruire', texte: 'La soutenance est à planifier.' },
  'Soutenance planifiée': { pill: 'a_decider', texte: 'L’entreprise évalue l’étudiant ; la note vient ensuite.' },
  'Noté': { pill: 'valide', texte: 'La note est au résultat de l’unité.' },
  'Refusé': { pill: 'renvoyee', texte: 'L’étudiant peut déclarer un autre stage.' },
  'Annulé': { pill: 'renvoyee', texte: 'L’étudiant peut déclarer un autre stage.' },
};

export const SANS_COMPTE = 'Le tuteur académique n’a pas de compte actif : il ne peut pas signer la convention. Faites-lui ouvrir un compte.';

export function attente(s, maintenant = new Date()) {
  const { texte, pill } = ATTENTES[s.status] || { texte: '', pill: 'brouillon' };
  // S2 — MANDAT-41, lot 27 : la convention s'arrêtait au tuteur sans compte, et rien ne disait pourquoi.
  if (s.tutor_can_sign === false && s.status === 'Convention signée tuteur entreprise') return { pill: 'a_instruire', texte: SANS_COMPTE, bloque: true };
  if (s.status === 'Soutenance planifiée' && s.company_grade != null) return { pill, texte: 'L’entreprise a noté ' + note(s.company_grade) + ' sur 20. La note finale est à enregistrer.' };
  if (s.status === 'Soutenance planifiée' && !s.link_sent_at) return { pill, texte: 'L’évaluation est à demander à l’entreprise.' };
  if (!s.link_sent_at) return { pill, texte };
  const echu = new Date(String(s.link_expires_at).replace(' ', 'T')) < maintenant;
  return { pill, texte: texte + (echu ? ' Le lien est échu depuis le ' + jour(s.link_expires_at) + '.' : ' Lien envoyé le ' + jour(s.link_sent_at) + ', valable jusqu’au ' + jour(s.link_expires_at) + '.'), echu };
}

const qui = (s) => s.student_name || s.student;
const id = (s) => ({ internship_name: s.name });
export const ACTES = {
  resend_link: { label: 'Renvoyer le lien', texte: (s) => 'Un lien neuf part à ' + s.company_supervisor_email + '. L’ancien cessera de valoir.',
    jouer: (s) => resendCompanyLink(id(s)), fait: (s) => 'Lien envoyé à ' + s.company_supervisor_email + '.' },
  record_report: { label: 'Rapport remis sur papier', texte: () => 'À n’enregistrer que si vous avez le rapport en main : l’étudiant ne pourra plus déposer son fichier.',
    jouer: (s) => recordPaperReport(id(s)), fait: (s) => 'Rapport de ' + qui(s) + ' enregistré. La soutenance se planifie.' },
  schedule_defense: { label: 'Planifier la soutenance', texte: () => 'L’étudiant et son tuteur académique sont prévenus, dans leur espace et par courriel. La date ne se change plus ensuite.',
    jouer: (s, v) => scheduleDefense({ ...id(s), defense_date: v.date, defense_location: v.lieu.trim() }),
    fait: (s, v) => 'Soutenance de ' + qui(s) + ' le ' + jour(v.date) + '.' },
  request_evaluation: { label: 'Demander l’évaluation', texte: (s) => 'La grille d’évaluation part à ' + s.company_supervisor_email + '.'
      + (s.link_sent_at ? ' Le lien déjà envoyé cessera de valoir.' : ''),
    jouer: (s) => requestCompanyEvaluation(id(s)), fait: (s) => 'Évaluation demandée à ' + s.company_supervisor_email + '.' },
  grade: { label: 'Enregistrer la note', texte: () => 'La note va au résultat de l’unité et ne se change plus. L’étudiant est prévenu.',
    jouer: (s, v) => finalizeInternshipGrade({ ...id(s), grade_report: lireNote(v.rapport), grade_oral: lireNote(v.oral) }),
    fait: (s, _v, r) => 'Note de ' + qui(s) + ' : ' + note(r.final_grade_capped) + ' sur 20.' },
  cancel: { label: 'Annuler le stage', danger: true, texte: () => 'Sans retour. L’étudiant et son tuteur académique liront ce motif. L’entreprise, elle, n’est pas prévenue par l’application : écrivez-lui.',
    jouer: (s, v) => cancelInternship({ ...id(s), reason: v.motif.trim() }), fait: (s) => 'Stage de ' + qui(s) + ' annulé.' },
};

/** Ce qui manque avant d'enregistrer, en une phrase ; vide si l'acte peut partir. */
export function manque(acte, v, apercu) {
  if (acte === 'schedule_defense' && !v.date) return 'Choisissez la date.';
  if (acte === 'cancel' && !v.motif.trim()) return 'Le motif est obligatoire.';
  if (acte !== 'grade') return '';
  if (lireNote(v.rapport) == null || lireNote(v.oral) == null) return 'Saisissez deux notes, de 0 à 20.';
  return apercu ? '' : 'La note finale se calcule d’abord.';
}

/** Ce que donnera la note, en une phrase. */
export function lireApercu(a) {
  const p = a.weights;
  const base = 'Rapport ' + note(p.report) + ' %, soutenance ' + note(p.oral) + ' %, entreprise ' + note(p.company) + ' % (' + note(a.company_grade) + ').';
  if (a.grade_cap_applied === 'Invalidé') return base + ' Trop d’absences non justifiées : le stage est invalidé.';
  return base + (a.grade_cap_applied !== 'Aucun' ? ' Plafonnée à ' + a.grade_cap_applied + ' pour absences ; elle aurait été ' + note(a.internship_grade) + '.' : '');
}

/** S1 — MANDAT-39, lot 16 — l'écran « Seuils d'absence ». Les seuils, leurs phrases et les suites possibles viennent du serveur. */

export const FILTRES = [{ key: 'Open', label: 'À décider' }, { key: 'Decided', label: 'Décidées' }];
export const PLAFOND = 200;

const nombre = (n) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
export const conges = (r) => nombre(r.leave_percent) + ' % — ' + r.leave_count + ' séance' + (r.leave_count > 1 ? 's' : '') + ' sur ' + r.total_sessions;
export const quiEst = (r) => [r.student, r.group_label || r.student_group, r.academic_status && r.academic_status !== 'ACT' ? r.academic_status_label : null].filter(Boolean).join(' · ');

export function sousTitre(filtre, n) {
  if (n === null) return 'Les étudiants dont les congés dépassent le seuil du semestre.';
  if (!n) return 'Aucune revue dans cette liste.';
  return n >= PLAFOND ? 'Les ' + n + ' revues au taux le plus haut.' : n + (n > 1 ? ' revues ' : ' revue ') + (filtre === 'Open' ? 'à décider.' : n > 1 ? 'décidées.' : 'décidée.');
}

/** Le jour sans son nom : la ligne du tableau porte aussi deux boutons. */
export const jourCourt = (v) => (v ? new Date(v + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** La synthèse d'un semestre, en lignes à lire. Les taux du serveur sont des parts (0,25 pour 25 %). */
export const lignesDeSynthese = (s) => [
  ['Séances comptées', String(s.total)],
  ['Présent', s.present + ' (' + nombre(s.attendance_rate * 100) + ' %)'],
  ['Absences justifiées', String(s.absent_excused)],
  ['Absences non justifiées', s.absent_unexcused + ' (' + nombre(s.unexcused_absence_rate * 100) + ' %)'],
  ['Toutes les absences', s.total_absences + ' (' + nombre(s.total_absence_rate * 100) + ' %)'],
];
/** Les seuils du règlement franchis, dits par les phrases du serveur (`rules`), le plus grave d'abord. */
const REGLE_DE = { ABS_10: 'abs10', ABS_15: 'abs15', ABS_20PCT: 'abs20' };
export const seuilsFranchis = (s, rules) => [...(s.alerts || [])].sort((a, b) => b.severity - a.severity)
  .map((a) => (rules || []).find((r) => r.key === REGLE_DE[a.code])).filter(Boolean).map((r) => r.threshold + ' ' + r.text);

/** Le calcul à la main ne part que sur les dates du semestre : d'autres dates ouvriraient une seconde revue. */
export function manqueAuCalcul(term) {
  if (!term) return 'Choisissez le semestre, en haut de la page.';
  if (!term.start || !term.end) return 'Ce semestre n’a pas ses dates : posez-les au calendrier.';
  return '';
}
export function resultatDuCalcul(out, nom) {
  const revue = (out.reviews || [])[0];
  if (out.created) return nom + ' dépasse le seuil de congés : la revue ' + revue + ' est ouverte, à décider.';
  if (out.existing) return nom + ' dépasse le seuil de congés : sa revue ' + revue + ' existe déjà.';
  if (!out.students_checked) return 'Aucune présence de ' + nom + ' sur ce semestre : rien à calculer.';
  return nom + ' est sous le seuil de congés : aucune revue.';
}

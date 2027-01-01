// S2 — MANDAT-41, lot 5 : les décisions du jury et les statuts qu'elles donnent, en clair. Les codes sont ceux du serveur ; les libellés, ceux du
// règlement (Art. 33.1 à 33.8), les mêmes que sur le procès-verbal.
export const DECISIONS = { APD: 'Admission de plein droit', PIN: 'Passage avec indulgence', PRE: 'Passage avec reliquats', PCO: 'Passage conditionnel',
  RED: 'Redoublement', EXC: 'Exclusion', REO: 'Réorientation', COA: 'Congé académique' };
export const STATUTS = { ACT: 'Actif', RED: 'Redoublant', PCO: 'Passage conditionnel', REO: 'Réorienté', COA: 'Congé académique', EXC: 'Exclu', DIP: 'Diplômé',
  DEM: 'Démissionnaire' };
/** Un code que la table ne connaît pas se lit tel quel : il ne disparaît pas. */
export const enMots = (table, code) => table[code] || code || '';

/** S2 — MANDAT-41, lot 22 (DEC-292, C4) : ce que le jury lit des absences d'un étudiant, justifiées ou non (Art. 9.2). Sans séance comptée, rien. */
export function direLesAbsences(ligne) {
  const a = ligne?.attendance || {};
  if (!a.total_sessions) return '';
  const pour = (n) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
  return `Absences : ${pour(a.passage_absence_percent)} ` + (ligne.attendance_exceeded ? `(seuil de ${pour(a.passage_threshold_percent)} dépassé)`
    : `sur ${a.total_sessions} séance${a.total_sessions > 1 ? 's' : ''}`);
}

import { enClair } from '../structure/dates.js';

// S2 — MANDAT-41, lot 5 : les décisions du jury et les statuts qu'elles donnent, en clair. Les codes sont ceux du serveur ; les libellés, ceux du
// règlement (Art. 33.1 à 33.8), les mêmes que sur le procès-verbal.
export const DECISIONS = { APD: 'Admission de plein droit', PIN: 'Passage avec indulgence', PRE: 'Passage avec reliquats', PCO: 'Passage conditionnel',
  RED: 'Redoublement', EXC: 'Exclusion', REO: 'Réorientation', COA: 'Congé académique' };
export const STATUTS = { ACT: 'Actif', RED: 'Redoublant', PCO: 'Passage conditionnel', REO: 'Réorienté', COA: 'Congé académique', EXC: 'Exclu', DIP: 'Diplômé',
  DEM: 'Démissionnaire' };
/** S2 — MANDAT-41, lot 23 : le statut qui va avec chaque décision (Art. 33 ; DEC-048). Il se propose, il ne s'impose pas : le jury reste souverain. */
const STATUT_DE = { APD: 'ACT', PIN: 'ACT', PRE: 'ACT', PCO: 'PCO', RED: 'RED', EXC: 'EXC', REO: 'REO', COA: 'COA' };
/** Le statut à proposer pour cette décision ; vide si ce dossier ne l'admet pas (`ouverts` : les statuts que le serveur dit possibles). */
export const statutPropose = (decision, ouverts) => { const s = STATUT_DE[decision] || ''; return !ouverts || ouverts.includes(s) ? s : ''; };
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

/** S2 — MANDAT-41, lot 44 : ce qu'un autre jury, déjà clos, a décidé pour ce semestre (`earlier_decision` du tableau). */
export const dejaJuge = (d) => enMots(DECISIONS, d.decision) + (d.date ? ', jury du ' + enClair(d.date) : '');

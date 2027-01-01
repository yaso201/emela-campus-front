// S2 — MANDAT-41, lot 22 : une note se lit à deux décimales, celles sur lesquelles le seuil se juge (DEC-358). Au dixième, une unité
// à 11,96 se lisait « 12,0 », et non validée.
export const virgule = (n, decimales = 2) => Number(n).toFixed(decimales).replace('.', ',');
export function noteSur20(note) {
  return note === null || note === undefined || note === '' || Number.isNaN(Number(note)) ? '—' : `${virgule(note)} /20`;
}

// Lot 23 : la décision du jury en toutes lettres. Les libellés du règlement (Art. 33), ceux du procès-verbal et de Gestion (`notes/decisions.js`).
const DECISIONS = { APD: 'Admission de plein droit', PIN: 'Passage avec indulgence', PRE: 'Passage avec reliquats', PCO: 'Passage conditionnel',
  RED: 'Redoublement', EXC: 'Exclusion', REO: 'Réorientation', COA: 'Congé académique' };
export const decisionDuJury = (code) => DECISIONS[code] || code || '';
/** L'état d'un module sur un résultat publié. Le jury a statué : le rattrapage est passé (Art. 31.1), « À rattraper » ne se dit plus. */
export function etatDuModule(mod, ue = {}) {
  if (mod.status !== 'failed_compensable') return { ton: mod.status || 'unknown', mot: mod.status_label || '—' };
  if (ue.is_compensated) return { ton: 'validated', mot: 'Compensé' };
  return ue.is_validated ? { ton: 'unknown', mot: 'Sous 12/20' } : { ton: 'failed_compensable', mot: 'Non validé' };
}
/** Le calcul rendu par le serveur, avec nos virgules : « (12,8×9 + 14,2×9) / 18 = 13,50 /20 ». */
export const calculEnClair = (formule) => String(formule || '').replace(/(\d)\.(\d)/g, '$1,$2');

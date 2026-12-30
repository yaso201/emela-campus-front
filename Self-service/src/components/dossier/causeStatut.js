// causeStatut — les mots de la cause d'un statut (S1, MANDAT-40, lot 16, T4-47). Le serveur dit quel acte a posé le statut,
// quand il a été décidé et quand il prend effet, jamais les faits ; l'écran l'écrit.
const JOUR = /^\d{4}-\d{2}-\d{2}/;
/** Les jours à dire, dans l'ordre : la décision, l'effet, la fin d'un congé. Une date absente ne se montre pas. */
const DATES = [['Décidé le', 'decided_on'], ['Prend effet le', 'effect_on'], ['Se termine le', 'leave_end_on']];

/** `cause` rendue par `get_my_status_cause` → { titre, dates: [{ mot, jour }], sansActe }. `null` : rien à dire. */
export function lireCause(cause) {
  if (!cause) return null;
  // Le serveur dit « non documenté » d'un statut posé sans acte retrouvé au registre : il n'y a alors ni acte, ni date.
  if (!cause.source_name) return { titre: '', dates: [], sansActe: true };
  return { titre: cause.category, sansActe: false,
    dates: DATES.filter(([, cle]) => JOUR.test(cause[cle] || '')).map(([mot, cle]) => ({ mot, jour: cause[cle].slice(0, 10) })) };
}

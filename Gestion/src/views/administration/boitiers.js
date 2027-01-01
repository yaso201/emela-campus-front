/** S1 — MANDAT-39, lot 23 — l'état des clés des boîtiers de présence (`attendance_infra`). Le serveur dit l'échéance et le retard ;
 *  l'écran les écrit. Aucun morceau de jeton ne s'affiche. */
const jour = (v) => (v ? new Date(String(v).slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

export function etat(c) {
  if (!c.token_last_rotated_on) return { ton: 'anomalie', texte: 'Jamais datée' };
  return c.rotation_status === 'overdue' ? { ton: 'incomplete', texte: 'À renouveler' } : { ton: 'valide', texte: 'À jour' };
}
export const renouvelee = (c) => jour(c.token_last_rotated_on);
export const echeance = (c) => jour(c.next_rotation_due_on);
export const usages = (c) => [c.allow_attendance_sync && 'Lit le planning, envoie les présences', c.allow_attendance_identity_export && 'Lit la liste des étudiants et des enseignants']
  .filter(Boolean).join(' · ');

/** Le bandeau : ce qu'il y a à faire, et qui le fait. */
export function bilan(r) {
  const n = r.api_clients.filter((c) => c.rotation_status === 'overdue').length;
  if (!n) return { ok: true, lead: 'Toutes les clés sont à jour.', text: 'Une clé se renouvelle au moins tous les ' + r.api_rotation_interval_days + ' jours.' };
  return { ok: false, lead: n > 1 ? n + ' clés sont à renouveler.' : 'Une clé est à renouveler.',
    text: 'Demandez-le à l’administration technique : la clé neuve ne se lit qu’une fois, puis se pose sur le boîtier.' };
}

/** S1 — MANDAT-39, lot 17 — les notifications qui n'ont pas pu partir : ce que la ligne du journal veut dire. */
const GENRES = {
  notification_send_failure: 'L’envoi a échoué',
  notification_dispatch_failure: 'L’envoi n’a pas pu être préparé',
  notification_act_failure: 'La notification n’a pas pu être créée',
  notification_no_recipient: 'La personne n’a pas de compte',
};
export const genre = (l) => GENRES[l.object_type] || 'Échec de notification';
/** Seule une notification déjà créée se renvoie d'ici : les autres échecs se reprennent là où l'acte a été fait. */
export const renvoyable = (l) => l.source_doctype === 'Portal Notification' && Boolean(l.source_name);
export const PLAFOND = 200;
export const sousTitre = (n) => (n === null ? 'Les courriels et les SMS qui n’ont pas pu partir.' : !n ? 'Tout est parti.'
  : n >= PLAFOND ? 'Les ' + n + ' échecs les plus récents.' : n + (n > 1 ? ' échecs à reprendre.' : ' échec à reprendre.'));
/** L'issue d'un renvoi : « en file » n'est pas « reçu » ; un nouvel échec se dit comme tel. */
export function issue(out) {
  if (out.status === 'Rejeté') return { ok: false, text: 'L’envoi a encore échoué (essai ' + out.attempts + ') : la ligne reste dans la liste.' };
  return { ok: true, text: 'La notification est remise en file d’envoi.' };
}
export function momentLu(v) {
  const d = new Date(String(v || '').replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

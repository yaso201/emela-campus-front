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
export { momentLu } from './portee.js';

/** S2 — MANDAT-41 (Q-41-14) — un rappel de nuit, mis en mots : son objet, son échéance, et s'il est parti. */
const RAPPELS = {
  acces: ['Fin de l’accès au dossier', (e) => e + ' jours avant la fermeture'],
  'preavis-demission': ['Démission bientôt définitive', () => 'trois jours avant'],
  'fin-conge': ['Fin de congé', (e) => (e === 'J' ? 'le jour du terme' : String(e).slice(2) + ' jours ' + (String(e)[1] === '-' ? 'avant' : 'après') + ' le terme')],
  'suspension-echue-moodle': ['Suspension : cours à rouvrir', (e) => (e === 'appel-filet' ? 'appel en cours' : 'suspension échue') + ', à la direction des études'],
};
const ISSUES = { notifié: 'Envoyé', envoyé: 'Envoyé', 'rattrapé sans envoi': 'Remplacé par un rappel plus récent', 'sans destinataire': 'Pas de compte où écrire',
  'sans courriel': 'Pas d’adresse où écrire', 'échec journalisé': 'Échec, à reprendre à l’onglet « En échec »' };
export const rappel = (r) => {
  const [objet, quand] = RAPPELS[r.kind] || [r.kind, (e) => e];
  return { objet, quand: quand(r.stage), issue: ISSUES[r.outcome] || r.outcome, parti: ISSUES[r.outcome] === 'Envoyé' };
};

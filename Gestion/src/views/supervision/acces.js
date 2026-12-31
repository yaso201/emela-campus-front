/** S2 — MANDAT-42, lot 6 (D28) — les accès des autres systèmes et des boîtiers, mis en mots. */
import { jour, moment } from './supervision.js';

/** Le code proposé d'après le nom : « Portail de l'ISEP » → « portail-de-l-isep ». */
export const codeDepuis = (nom) => String(nom || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');

export const IDENTITES = 'allow_identity_inbound';
export const systemeVide = () => ({ nom: '', code: '', droits: [], source: '', filiere: '', limite: 60 });
export const accesVide = () => ({ genre: 'personne', sujet: '', boitier: '' });

/** Ce qui manque au formulaire, en une phrase ; vide quand il peut partir. Le serveur redit tout. */
export function manqueSysteme(f) {
  if (!f.nom.trim()) return 'Donnez un nom à ce système.';
  if (!/^[a-z0-9][a-z0-9-]{2,49}$/.test(f.code || codeDepuis(f.nom))) return 'Le code s’écrit en minuscules, chiffres et tirets, de 3 à 50 caractères.';
  if (!f.droits.length) return 'Choisissez au moins un droit.';
  if (f.droits.includes(IDENTITES) && !f.source) return 'Dites d’où viennent les identités.';
  return '';
}
/** Ce qui part au serveur : une source ne se dit que pour un système qui envoie des identités. */
export const envoiSysteme = (f) => ({ nom: f.nom.trim(), code: f.code || codeDepuis(f.nom), droits: f.droits, source: f.droits.includes(IDENTITES) ? f.source : null,
  filiere: f.filiere || null, limite: f.limite });

export const manqueAcces = (f) => (!f.sujet.trim() ? (f.genre === 'personne' ? 'Donnez l’adresse du compte.' : 'Choisissez un enseignant.') : !f.boitier.trim() ? 'Dites sur quel boîtier.' : '');

export function etatSysteme(c) {
  if (!c.actif) return { ton: 'brouillon', texte: 'Suspendu' };
  return c.a_changer ? { ton: 'incomplete', texte: 'Clé à changer' } : { ton: 'valide', texte: 'Ouvert' };
}
export function etatAcces(a) {
  if (a.expire) return { ton: 'incomplete', texte: 'Date passée' };
  return a.actif ? { ton: 'valide', texte: 'Ouvert' } : { ton: 'brouillon', texte: 'Fermé' };
}

/** « Clé du 4 janvier 2027, finit par « a1b2 » · Dernier appel : … · 2 refus en 30 jours » */
export const traceSysteme = (c) => [c.cle_du ? `Clé du ${jour(c.cle_du)}${c.indice ? `, finit par « ${String(c.indice).slice(-4)} »` : ''}` : 'Clé sans date',
  c.dernier_appel ? `Dernier appel : ${moment(c.dernier_appel)}` : 'Aucun appel', c.echecs > 0 && `${c.echecs} refus en 30 jours`, c.filiere && `Filière : ${c.filiere}`, c.source && `Source : ${c.source}`].filter(Boolean).join(' · ');

export const traceAcces = (a) => [a.genre === 'personne' ? 'Secret d’une personne' : 'Code d’un enseignant', `Boîtier ${a.boitier}`, a.expire_le && `Jusqu’au ${jour(a.expire_le)}`].filter(Boolean).join(' · ');

/** Le bandeau : ce qui demande un geste. */
export function bilanAcces(clients) {
  const vieilles = clients.filter((c) => etatSysteme(c).ton === 'incomplete');
  if (vieilles.length) return { variant: 'warning', lead: vieilles.length > 1 ? `${vieilles.length} clés à changer.` : 'Une clé à changer.', text: vieilles.map((c) => c.nom).join(', ') + '.' };
  return { variant: 'success', lead: 'Toutes les clés sont à jour.', text: '' };
}

/** Ce qui ne se lit qu'une fois. */
export const secretDeCle = (r) => ({ titre: `La clé de ${r.nom}`, valeur: r.cle, ou: 'Rangez-la maintenant dans ce système, dans l’en-tête « X-API-Key » de ses appels.' });
export const secretDAcces = (r, nom) => ({ titre: r.genre === 'personne' ? `Le secret de ${nom}` : `Le code de ${nom}`, valeur: r.secret, ou: `Il ouvre le boîtier ${r.boitier} quand le réseau manque. Remettez-le en main propre. Le boîtier le connaîtra à sa prochaine lecture.` });

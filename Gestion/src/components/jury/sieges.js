// S2 — MANDAT-41, lot 5 : composer un jury, la part qui se calcule. Les sièges et les personnes viennent du serveur (`get_jury_options`).

import { aujourdhui } from '../../views/planning/semaine.js';

export const PRESENCES = ['Présent(e)', 'Excusé(e)', 'Absent(e)'];

/** Les lignes à remplir : celles du jury s'il existe, puis chaque siège exigé que personne n'occupe. */
export function rangsDeDepart(sieges, membres = []) {
  const tenus = membres.map((m) => ({ seat: m.seat, user: m.user }));
  const vides = (sieges || []).filter((s) => s.required && !tenus.some((m) => m.seat === s.seat)).map((s) => ({ seat: s.seat, user: '' }));
  const ordre = (sieges || []).map((s) => s.seat);
  return [...tenus, ...vides].sort((a, b) => ordre.indexOf(a.seat) - ordre.indexOf(b.seat));
}

export const siege = (sieges, nom) => (sieges || []).find((s) => s.seat === nom) || { seat: nom, people: [] };

/** Une personne n'occupe qu'un siège : elle reste visible, et ne se choisit plus ailleurs. */
export const prisAilleurs = (rangs, i, user) => rangs.some((r, j) => j !== i && r.user === user);

/** Un siège exigé garde une ligne ; une ligne de plus se retire. */
export const retirable = (sieges, rangs, i) => !siege(sieges, rangs[i].seat).required || rangs.filter((r) => r.seat === rangs[i].seat).length > 1;

/** Ce qui manque avant d'enregistrer le jury, en une phrase ; vide s'il est complet. */
export function manqueAuJury(sieges, rangs) {
  if (!sieges?.length) return 'Les sièges ne sont pas encore lus.';
  const vide = rangs.find((r) => !r.user);
  return vide ? 'Siège à pourvoir : ' + vide.seat + '.' : '';
}

/** Ce qui manque avant de clore une séance ; vide si elle peut l'être. */
export function manqueALaSeance(membres, v) {
  const sans = membres.find((m) => !v.presences[m.user]);
  if (sans) return 'Dites si ' + sans.person + ' siégeait.';
  if (v.jour === '') return 'Donnez la date de la séance.';
  if (v.jour && v.jour > aujourdhui()) return 'Une séance à venir ne se clôt pas : donnez la date où le jury s’est réuni.';
  if (v.debut && v.fin && v.fin <= v.debut) return 'La séance se lève après son ouverture.';
  return '';
}

/** Une séance vierge : rien n'est coché d'avance, le procès-verbal imprime ces présences. */
export const seanceVierge = (lieu = '') => ({ presences: {}, debut: '', fin: '', lieu: lieu || 'Cotonou', observations: '' });

export const enSeance = (v) => ({ attendance: { ...v.presences }, session_start: v.debut || null, session_end: v.fin || null,
  session_location: (v.lieu || '').trim() || null, observations: (v.observations || '').trim() || null });

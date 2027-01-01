/**
 * La semaine du planning (D-GESTION-FILIERE-NON-FILTREE-01). Elle était écrite en dur : du 14 au 18 septembre 2026.
 * Des dates ISO (« 2026-09-14 »), sans heure ni fuseau : une date se calcule à midi UTC.
 */
const JOURS = [['mon', 'Lundi'], ['tue', 'Mardi'], ['wed', 'Mercredi'], ['thu', 'Jeudi'], ['fri', 'Vendredi'],
  ['sat', 'Samedi'], ['sun', 'Dimanche']];
const JOUR_MS = 86400000;
const midi = (iso) => new Date(iso + 'T12:00:00Z');

export const decaler = (iso, jours) => new Date(midi(iso).getTime() + jours * JOUR_MS).toISOString().slice(0, 10);
export const lundiDe = (iso) => decaler(iso, -((midi(iso).getUTCDay() + 6) % 7));

/** La date du jour chez le lecteur, pas en temps universel. */
export function aujourdhui(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

/**
 * Le lundi montré à l'ouverture : la semaine en cours, si le semestre du contexte la couvre ; sinon la semaine la plus
 * proche dans ce semestre (sa première, ou sa dernière). Sans dates de semestre : la semaine en cours.
 */
export function lundiParDefaut(term, jour = aujourdhui()) {
  if (term?.start && jour < term.start) return lundiDe(term.start);
  if (term?.end && jour > term.end) return lundiDe(term.end);
  return lundiDe(jour);
}

/** Hors du semestre du contexte ? Sans dates de semestre, on ne sait pas : non. */
export const horsDuSemestre = (date, term) => !!date && ((!!term?.start && date < term.start) || (!!term?.end && date > term.end));

/** La date proposée pour une séance neuve : le mardi de la semaine montrée, ramené dans le semestre s'il en sort. */
export function dateProposee(lundi, term) {
  const mardi = decaler(lundi, 1);
  if (!horsDuSemestre(mardi, term)) return mardi;
  return term.start && mardi < term.start ? term.start : term.end;
}

/** Les colonnes : du lundi au vendredi ; samedi et dimanche seulement s'ils portent une séance. */
export function joursDe(lundi, seances = [], jour = aujourdhui()) {
  const occupes = new Set(seances.map((s) => s.day));
  return JOURS.map(([key, label], i) => ({ key, label, date: decaler(lundi, i) }))
    .filter((j, i) => i < 5 || occupes.has(j.key))
    .map((j) => ({ ...j, dayNumber: Number(j.date.slice(8)), ...(j.date === jour ? { today: true } : {}) }));
}

/** « Semaine du 14 au 18 septembre 2026 » ; « Semaine du 28 septembre au 2 octobre 2026 ». */
export function titreDe(jours) {
  const ecrire = (iso, options) => midi(iso).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options }).replace(/^1(?= |$)/, '1er');
  const debut = jours[0].date;
  const fin = jours[jours.length - 1].date;
  const court = debut.slice(0, 7) === fin.slice(0, 7) ? { day: 'numeric' }
    : debut.slice(0, 4) === fin.slice(0, 4) ? { day: 'numeric', month: 'long' }
      : { day: 'numeric', month: 'long', year: 'numeric' };
  return 'Semaine du ' + ecrire(debut, court) + ' au ' + ecrire(fin, { day: 'numeric', month: 'long', year: 'numeric' });
}

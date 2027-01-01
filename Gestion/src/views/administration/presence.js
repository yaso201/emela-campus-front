/** S1 — MANDAT-39, lots 13 et 14 — l'écran « Séances de présence » : dates, états, champs et phrases. Fonctions pures, essayées à part. */

const PASTILLES = {
  Draft: ['brouillon', 'Brouillon'], Planned: ['recue', 'Prévue'], Open: ['valide', 'Ouverte'], Closed: ['echue', 'Fermée'],
  Cancelled: ['annulee', 'Annulée'], Consolidated: ['echue', 'Consolidée'], 'To Review': ['incomplete', 'À revoir'],
};
export const MOTIF_MAX = 140; // au-delà, le serveur couperait la fin sans le dire

/** L'état d'une séance, dans le vocabulaire des pastilles ; un état inconnu se montre tel quel. */
export function pastille(status) {
  const [cle, libelle] = PASTILLES[status] || ['echue', status || '—'];
  return { status: cle, label: libelle };
}

/** Le jour d'une date, à l'heure de l'écran, au format des champs de date. */
export function jourISO(d = new Date(), plus = 0) {
  const j = new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus);
  return [j.getFullYear(), String(j.getMonth() + 1).padStart(2, '0'), String(j.getDate()).padStart(2, '0')].join('-');
}
export function jourLu(iso, options = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return iso ? new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z')) : '';
}

export const seanceLue = (s) => [s.course_name || 'séance sans module', s.student_group].filter(Boolean).join(', ')
  + ', ' + jourLu(s.session_date) + ' de ' + s.start + ' à ' + s.end;

export function sousTitre(rendu) {
  if (!rendu) return 'Les séances où se fait l’appel, et qui y remplace le titulaire.';
  const n = rendu.items.length;
  return (rendu.truncated ? 'Les ' + n + ' premières séances' : n + (n > 1 ? ' séances' : ' séance'))
    + ' du ' + jourLu(rendu.date_from) + ' au ' + jourLu(rendu.date_to) + (rendu.truncated ? ' : resserrez les dates.' : '.');
}

/** Les champs du remplacement. Un enseignant pris à la même heure reste choisissable : l'écran le dit, il ne tranche pas. */
export function champsRemplacement({ session, items }) {
  const pris = new Set(items.filter((c) => c.busy).map((c) => c.name));
  return [
    { key: 'titulaire', label: 'Titulaire', fixed: true, initial: session.instructor_name || 'aucun' },
    { key: 'replacement', label: 'Remplaçant', type: 'select', required: true, initial: session.replacement || '',
      options: items.map((c) => ({ value: c.name, label: c.instructor_name + (c.busy ? ' — déjà en séance à cette heure' : '') })),
      live: (f) => (pris.has(f.replacement) ? { text: 'Une autre séance l’occupe à cette heure : vérifiez avec lui avant de le désigner.' } : null) },
    { key: 'reason', label: 'Motif', placeholder: 'Ex. titulaire souffrant', hint: 'Facultatif. Il reste au journal de la séance.', initial: session.replacement_reason || '',
      live: (f) => (String(f.reason || '').trim().length > MOTIF_MAX ? { text: MOTIF_MAX + ' caractères au plus.', tone: 'error' } : null) },
  ];
}

export function phraseRemplacement(s) {
  return s.replacement_name + ' remplace ' + (s.instructor_name || 'le titulaire') + ' : ' + seanceLue(s) + '.';
}

/** Lot 14 : ce que le planning propose à créer, sur les dates de l'écran. */
export function phrasePlanning(r) {
  const dates = 'du ' + jourLu(r.date_from) + ' au ' + jourLu(r.date_to);
  if (!r.items.length) return 'Aucune séance à créer ' + dates + ' : le planning n’en a pas à venir, ou elles existent déjà. Un rattrapage se pose d’abord au planning.';
  return 'Les séances à venir au planning, ' + dates + ', qui n’ont pas encore leur appel' + (r.truncated ? ', les ' + r.items.length + ' premières.' : '.')
    + ' Un rattrapage se pose d’abord au planning.';
}
export const libelleCreer = (n) => (n > 1 ? 'Créer ' + n + ' séances' : 'Créer la séance');
export function phraseCreation(items) {
  return items.length === 1 ? 'La séance de présence est créée : ' + seanceLue(items[0]) + '.' : items.length + ' séances de présence sont créées.';
}

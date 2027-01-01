/**
 * S1 — MANDAT-40 · deux règles des formulaires de structure, sans Vue pour s'éprouver sous node.
 *
 * `resynchroniser` (D-GESTION-LIBELLE-REECRIT-01) : une relecture du MÊME objet ne remplace pas une saisie en cours.
 * `constat` : après un enregistrement, l'écran dit ce que le serveur REND à la relecture, jamais ce qu'il suppose —
 * une réponse 200 ne prouve pas que chaque champ a été gardé (D-BACK-MODULE-RENOMMAGE-IGNORE-01).
 */
/** Les capacités par type d'un module : le formulaire les saisit, le plan de groupes divise par elles (lot 11). */
export const CAPACITES = ['custom_max_students_cm', 'custom_max_students_td', 'custom_max_students_tp', 'custom_max_students_pj'];

/** Les types d'activité de l'allocation horaire d'un module (`Module Hour Allocation`), dans l'ordre du modèle (lot 12). */
export const ACTIVITES = ['CM', 'TA', 'TD', 'TP', 'PJ', 'Autres'];
/** Les heures par type en champs plats, pour `constat` : `{ CM: 20 }` ou les volumes lus `{ cm: 20 }` → `{ h_CM: 20 }`. */
export const heuresPlates = (heures, types = ACTIVITES) => Object.fromEntries(types.map((t) => ['h_' + t, heures?.[t] || heures?.[t.toLowerCase()] || null]));

const vide = (v) => (v === null || v === undefined ? '' : String(v));

/**
 * `form` reçoit les valeurs de `donnee` ; `lu` retient la dernière valeur LUE de chaque champ, et l'objet lu (`lu.cle`).
 * Un autre objet : tous les champs repartent de la donnée. Le même : seul un champ que personne n'a touché (la saisie
 * vaut encore la valeur lue) suit la relecture.
 */
export function resynchroniser(form, lu, cle, donnee, champs) {
  const meme = lu.cle === cle;
  for (const c of champs) {
    const neuve = vide(donnee?.[c]);
    if (!meme || vide(form[c]) === vide(lu[c])) form[c] = neuve;
    lu[c] = neuve;
  }
  lu.cle = cle;
}

/**
 * Ce que l'écran dit après une modification. `champs` : [{ key, label, dire }] ; `attendu` : ce qui a été envoyé ;
 * `lu` : l'objet relu, ou `null` quand la relecture n'a pas abouti. Rend `{ ok, texte }`.
 */
export function constat(objet, champs, attendu, lu) {
  if (!lu) {
    return { ok: false, texte: objet + ' : le serveur a accepté la modification, mais la relecture n’a pas abouti. '
      + 'Rechargez l’écran pour voir ce qui est enregistré.' };
  }
  const envoyes = champs.filter((c) => c.key in attendu);
  const perdus = envoyes.filter((c) => vide(lu[c.key]) !== vide(attendu[c.key]));
  if (perdus.length) {
    return { ok: false, texte: objet + ' : le serveur n’a pas gardé ' + perdus.map((c) => c.label.toLowerCase()).join(', ')
      + '. La valeur enregistrée est affichée.' };
  }
  const dit = (c) => c.label + ' : ' + (vide(lu[c.key]) === '' ? 'vide' : (c.dire ? c.dire(lu[c.key]) : lu[c.key]));
  return { ok: true, texte: objet + ' — ' + envoyes.map(dit).join(' · ') + '.' };
}

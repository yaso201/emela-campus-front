/** Ce qu'exige un profil, tel que le serveur le dit (`get_staff_options`). Fonctions pures, essayées à part. */
export function avertissements(profil, filieres) {
  if (!profil) return [];
  return (profil.by_program && filieres.length ? profil.warnings_with_program : profil.warnings) || [];
}

/** Les accusés à transmettre : ceux des avertissements EN VIGUEUR, et eux seuls. Un accusé donné avant qu'on choisisse
 *  une filière ne part pas : le serveur refuse un accusé sans objet. `null` tant qu'il en manque un. */
export function accuses(warnings, coches) {
  const codes = warnings.map((w) => w.code);
  return codes.every((c) => coches.includes(c)) ? codes : null;
}

/** Ce que dit le succès : la ligne RENDUE par le serveur, et si l'invitation est partie. */
export function phraseCompte(compte) {
  const qui = compte.full_name + ' (' + compte.user + ')' + (compte.profile ? ', profil « ' + compte.profile + ' »' : '');
  if (compte.invited === undefined) return qui + '.';
  return qui + '. ' + (compte.invited
    ? 'L’invitation est en cours d’envoi : la personne choisit elle-même son mot de passe.'
    : 'L’invitation n’est pas partie : la messagerie du site n’est pas réglée ou ne répond pas. « Renvoyer l’invitation » la relancera.');
}

/**
 * Les noms d'usage des rôles (DEC-367, MOA) : « Education Manager » s'affiche « Responsable de la scolarité », partout où un
 * rôle se lit. La table est celle du serveur (`people_search.ROLE_LABELS`), qui la rend avec une personne cherchée ; la session
 * et les dossiers rendent encore le nom technique. Un rôle déjà en français se rend tel quel.
 */
const NOMS = {
  Instructor: 'Enseignant', Director: 'Directeur',
  'Education Manager': 'Responsable de la scolarité', 'Program Manager': 'Responsable de programme',
};
export const nomDuRole = (role) => NOMS[role] || role;

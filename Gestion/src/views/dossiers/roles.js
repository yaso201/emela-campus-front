/**
 * Les noms d'usage des rôles (DEC-367, MOA) : « Education Manager » s'affiche « Responsable de la scolarité », partout où un
 * rôle se lit. La table est celle du serveur (`people_search.ROLE_LABELS`), qui la rend avec une personne cherchée ; la session
 * et les dossiers rendent encore le nom technique. Un rôle déjà en français se rend tel quel.
 */
const NOMS = {
  Instructor: 'Enseignant', Director: 'Directeur',
  'Education Manager': 'Responsable de la scolarité', 'Program Manager': 'Responsable de programme',
  // S2 — MANDAT-41, lot 26 : les rôles qu'un dossier ou la session nomment aussi ; les mots de l'annuaire du support et du registre des décisions.
  'System Manager': 'Administration technique', 'Accounts User': 'Comptabilité', 'HR User': 'Ressources humaines',
  'Quality Manager': 'Responsable qualité',
};
export const nomDuRole = (role) => NOMS[role] || role;
/** Une liste de rôles que le serveur rend en une seule phrase (`decider_role`, « A, B »). */
export const nomsDesRoles = (roles) => (roles || '').split(', ').map(nomDuRole).join(', ');

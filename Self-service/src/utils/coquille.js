// MANDAT-24 (Q-24-16, X2 de VERDICT-MANDAT-24-PC2) : l'état de la coquille de l'espace selon la lecture du profil
// (D-ESPACE-AMORCE-PROFIL-ILLISIBLE-01). Avant, tout ce qui n'était pas `loaded` gardait l'amorce « Chargement de
// votre espace... » : un profil illisible y restait pour toujours, sans phrase ni « Réessayer ».
// Contrat : `tests/l4i-coquille.mjs`.

/**
 * Le profil est-il illisible ? `avant` : la réponse au statut précédent. Une relecture (`loading`) la garde : la
 * coquille et la page du refus ne repassent pas à l'amorce pendant que « Réessayer » relit le profil.
 */
export function profilIllisible(status, avant = false) {
  if (status === 'error') return true;
  if (status === 'loading') return avant;
  return false;
}

/**
 * L'état de la coquille : `authenticated` (profil lu), `illisible` (profil illisible, relecture comprise) ou
 * `bootstrap` (première lecture, ou invité que la coquille renvoie à la connexion).
 */
export function etatCoquille(status, illisible = false) {
  if (status === 'loaded') return 'authenticated';
  if (profilIllisible(status, illisible)) return 'illisible';
  return 'bootstrap';
}

/**
 * Le statut que la page du refus lit : pendant la relecture d'un profil illisible, il reste `error`. La phrase reste
 * « Votre profil n'a pas pu être lu », et le « Réessayer » reste là, avec le focus (A1).
 */
export function statutLu(status, illisible = false) {
  return status === 'loading' && illisible ? 'error' : status;
}

/**
 * useActe — un acte tient son drapeau JUSQU'À LA FIN DE SA RELECTURE.
 *
 * MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01). Le patron de toute la gestion était :
 *   try { busy = true; await acte(); relire(); } finally { busy = false; }
 * La relecture n'était pas attendue : le drapeau retombait pendant qu'elle courait, et les boutons hors des corps de
 * table (la « famille 1 » de RAPPORT-MANDAT-24 § 1.5) restaient cliquables sur la donnée d'avant — un second
 * « Renvoyer » renotifiait l'enseignant, un second « Publier » republiait, un double clic doublait une ligne.
 *
 *   const { busy, jouer } = useActe(busy);   // un drapeau existant de la vue, ou un neuf
 *   try { await jouer(() => acte(...), () => recharger()); } catch (e) { erreur = e.message; }
 *
 *   - `busy` est levé avant l'acte et baissé APRÈS la relecture (succès de l'acte) ou après l'échec de l'acte ;
 *   - un second appel pendant `busy` est IGNORÉ (il rend `undefined`, sans rien jouer : ce que la vue fait du résultat
 *     se fait donc DANS `acte`, jamais après `jouer`) ;
 *   - l'erreur de l'acte est relancée telle quelle (la vue la dit, comme avant) ; la relecture, elle, dit son propre
 *     échec dans l'écran qui relit (`useResource`) : son rejet éventuel n'est pas pris pour un échec de l'acte ;
 *   - `relire` reçoit le résultat de l'acte ; ce que la vue doit faire du résultat se fait DANS `acte`.
 */
import { ref } from 'vue';

// S2 — MANDAT-42, lot 19 (E-42-20) : un acte réussi se compte, pour que le menu relise ses pastilles (`useCompteurs`).
export const actesReussis = ref(0);

export function useActe(busy = ref(false)) {
  async function jouer(acte, relire) {
    if (busy.value) return undefined;
    busy.value = true;
    try {
      const out = await acte();
      if (relire) {
        try { await relire(out); } catch { /* la relecture dit son échec dans l'écran qui relit */ }
      }
      actesReussis.value += 1;
      return out;
    } finally {
      busy.value = false;
    }
  }
  return { busy, jouer };
}

/**
 * S2 — MANDAT-42, lot 19 (E-42-20) : les pastilles du menu suivent les actes.
 *
 * Elles ne se lisaient qu'à l'ouverture de la page : la dernière demande décidée, « Justificatifs 2 » restait affiché
 * jusqu'au rechargement. Chaque acte réussi (`useActe`) les fait relire, une seule fois pour des actes qui se suivent. Changer
 * d'écran aussi, trente secondes après la dernière lecture : ce qu'un collègue a déposé ou décidé entre-temps se voit.
 * Une lecture refusée ou en échec laisse les pastilles telles quelles et ne se répète pas : elles ne bloquent aucun écran.
 */
import { ref, watch } from 'vue';
import { actesReussis } from './useActe.js';

export function useCompteurs(lire, { delai = 300, repos = 30000 } = {}) {
  const counts = ref({ total: 0, by_domain: {}, overdue: 0 });
  let servies = false;
  let minuterie;
  let derniere = 0;
  let lueA = 0;
  async function relire() {
    derniere += 1;
    const moi = derniere;
    lueA = Date.now();
    try {
      const lues = await lire({});
      if (moi !== derniere) return;      // une lecture plus récente est partie : la sienne fait foi
      counts.value = lues;
      servies = true;
    } catch { /* les pastilles ne bloquent aucun écran */ }
  }
  watch(actesReussis, () => {
    if (!servies) return;
    clearTimeout(minuterie);
    minuterie = setTimeout(relire, delai);
  });
  const relireSiAncien = () => { if (servies && Date.now() - lueA >= repos) relire(); };
  return { counts, relire, relireSiAncien };
}

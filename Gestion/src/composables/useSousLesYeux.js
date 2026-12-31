import { nextTick, onMounted, ref } from 'vue';

/** La hauteur du bandeau fixe : ce qui est dessous ne se lit pas. */
const HAUT = 100;

/**
 * S2 — MANDAT-41, lot 16 : un acte joué au bas d'une page annonçait son succès, ou son échec, tout en haut, hors de l'écran ; la personne ne
 * voyait rien et recommençait. Le bandeau né AU-DESSUS de l'écran vient sous les yeux. Né plus bas, ou déjà visible, il ne fait rien bouger :
 * une page qui se charge ne saute pas.
 */
export function amener(el) {
  if (!el?.getBoundingClientRect || el.getBoundingClientRect().bottom > HAUT) return false;
  el.scrollIntoView?.({ block: 'nearest' });
  return true;
}

export function useSousLesYeux(concerne) {
  const racine = ref(null);
  onMounted(async () => { if (concerne()) { await nextTick(); amener(racine.value); } });
  return racine;
}

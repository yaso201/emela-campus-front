/**
 * S2 — MANDAT-41, lot 8 (D15, D17) : la fiche ouverte à côté d'une liste.
 *
 *   — « À traiter » mène droit à l'objet (`?numero=`) : l'écran s'ouvrait toujours sur le premier de sa liste ;
 *   — la fiche se relit seule à l'ouverture : on décide sur l'état du jour, pas sur une liste lue il y a une heure ;
 *   — un objet hors de la liste (elle est bornée) s'ouvre quand même.
 *
 * `liste` : les lignes affichées. `lire({ name })` : la même ligne, seule, sous la même forme.
 */
import { computed, ref, shallowRef } from 'vue';
import { useRoute } from 'vue-router';

/** Ce que l'adresse demande d'ouvrir (`?numero=`, `?onglet=`…). */
export const lienDirect = () => useRoute()?.query || {};

export function useFiche(liste, lire) {
  let demandee = String(lienDirect().numero || '');
  const nom = ref(null);
  const relue = shallowRef(null);
  const introuvable = ref('');
  const dansLaListe = (name) => liste.value.find((x) => x.name === name) || null;
  const fiche = computed(() => (relue.value && relue.value.name === nom.value ? relue.value : dansLaListe(nom.value)));
  const horsListe = computed(() => !!fiche.value && !dansLaListe(nom.value));

  // Une relecture partie avant un acte ne revient pas par-dessus son résultat.
  let tour = 0;
  async function ouvrir(name) {
    const moi = ++tour;
    nom.value = name || null;
    if (dansLaListe(name) || relue.value?.name !== name) relue.value = null; // hors de la liste, l'ancienne lecture reste jusqu'à la neuve
    introuvable.value = '';
    if (!name) return;
    try {
      const lu = await lire({ name });
      if (moi === tour) relue.value = lu;
    } catch (e) {
      // La ligne de la liste reste montrée : le serveur rejuge chaque acte. Sans ligne, on dit pourquoi rien ne s'ouvre.
      if (moi === tour && !dansLaListe(name)) { nom.value = null; introuvable.value = e.message || 'Cet élément ne se lit pas.'; }
    }
  }

  /** Après chaque lecture de la liste : l'objet demandé, sinon celui qui était ouvert, sinon le premier. */
  async function suivre() {
    const vise = demandee || nom.value;
    demandee = '';
    if (vise) await ouvrir(vise);
    if (!nom.value && liste.value.length) {
      const dit = introuvable.value;
      await ouvrir(liste.value[0].name);
      introuvable.value = dit;
    }
  }
  /** L'objet ouvert ; en changer ouvre le nouveau. */
  const choisie = computed({ get: () => nom.value, set: ouvrir });
  return { choisie, fiche, horsListe, introuvable, ouvrir, suivre };
}

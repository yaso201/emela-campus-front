/**
 * La filière — un FILTRE D'ÉCRAN, avec une vraie source.
 *
 * ⚠️ Le lot 1 a tranché que la filière n'est pas un contexte : le bandeau n'en
 * porte pas, parce qu'un responsable de formation n'a pas à la choisir et qu'un
 * gestionnaire académique en change dix fois par heure. Mais les écrans de
 * groupes, de planning et d'examens en ont besoin comme PARAMÈTRE.
 *
 * Les grappes 4 et 5 portaient un bouchon — un nom de filière écrit en dur,
 * nommé pour qu'on ne le prenne pas pour une donnée. Il est retiré : la source
 * existe, et elle est double.
 *
 *   1. LA PORTÉE DU LECTEUR, dans la session : `scope.program` est renseigné pour
 *      un rôle scopé (responsable de formation, responsable de programme). Quand
 *      elle existe, elle N'EST PAS UN DÉFAUT — c'est une contrainte. Le serveur
 *      refuse déjà hors périmètre, en fail-closed ; proposer un sélecteur libre à
 *      quelqu'un de scopé lui offrirait des choix qui échoueront.
 *
 *   2. LES OPTIONS DE STRUCTURE, sinon : `list_structure_options()` rend les
 *      filières, les années et les semestres en un appel.
 *
 * D'où la forme : `locked` dit lequel des deux cas s'applique, et l'écran affiche
 * un libellé fixe ou un sélecteur — jamais un sélecteur grisé.
 */
import { computed, ref, shallowRef } from 'vue';
import { useSession } from './useSession.js';
import { listStructureOptions } from '../api/structure.js';
import { denial, scopeFailure } from './useResource.js';
import { isDenied } from '../api/client.js';

// MANDAT-24 (E2, Q-24-2) : la phrase d'une liste des filières illisible — l'écran qui l'attend la dit.
const FILIERES_ILLISIBLES = 'La liste des filières n’a pas pu être lue : réessayez.';

// La liste des filières, NON filtrée : elle ne dépend pas du lecteur, elle se garde le temps de l'application.
const toutes = shallowRef([]);
const picked = ref(null);
const loaded = ref(false);
let started = null;

export function useProgramScope() {
  const { scope } = useSession();

  /**
   * La portée du lecteur fait foi quand elle existe. MANDAT-16 (répétition du lot 6, 08/12) : la session RÉELLE rend
   * `scope.programs` (la liste des filières liées, `_scope_report` ; null = visibilité globale), le simulacre rend
   * `scope.program` — seule la seconde forme était lue : la portée d'un RF ne se fixait jamais en branché, et l'écran
   * lui offrait un sélecteur dont le serveur refusait les autres choix. Les deux formes sont lues (patron de
   * `CatalogueView.inScope`). Une seule filière liée : la portée est fixe ; plusieurs : le sélecteur s'y borne.
   *
   * Revue adversariale (lot 7, 08/12) : la portée se lit à CHAQUE lecture, jamais une fois pour toutes au chargement.
   * Au chargement à froid, `list_programs` peut répondre avant la session : la liste non filtrée et un premier choix
   * hors portée restaient alors en cache pour toute l'application, et un RF à filière unique voyait une autre filière
   * marquée « votre périmètre ». `options` et `program` sont désormais calculés : quand la portée arrive, ils suivent,
   * et les écrans qui observent `program` relisent.
   */
  const liees = computed(() => (Array.isArray(scope.value?.programs) ? scope.value.programs : null));
  const scoped = computed(() => scope.value?.program || (liees.value && liees.value.length === 1 ? liees.value[0] : null));
  const locked = computed(() => !!scoped.value);

  const options = computed(() => {
    if (locked.value) {
      const p = toutes.value.find((x) => x.name === scoped.value);
      return [{ name: scoped.value, program_name: p?.program_name || scoped.value }];
    }
    return toutes.value.filter((p) => !liees.value || liees.value.includes(p.name));
  });

  async function load() {
    // Portée fixe : rien à charger — la portée EST la réponse, un appel de plus n'apporterait que des choix refusés.
    if (locked.value) { loaded.value = true; return; }
    if (started) return started;
    started = (async () => {
      try {
        const opts = await listStructureOptions();
        toutes.value = opts?.programs || [];
        loaded.value = true;
        scopeFailure.value = null;
      } catch (e) {
        started = null;   // un échec ne se garde pas : la lecture suivante réessaie
        // MANDAT-24 (E2, Q-24-2) : l'échec SE DIT à l'écran qui attend la filière (`scopeFailure`, effacé au changement
        // de route) ; et la promesse rejette TOUJOURS — `ExamView` compte sur ce rejet pour dire l'erreur dans son
        // formulaire. Un refus n'est pas un échec de lecture.
        // S2 — MANDAT-42, lot 22 : il se dit à la place de la page, comme celui d'une ressource (`useResource`). Personne ne le disait : les
        // écrans attendent leur filière pour lire, et restaient sur « Chargement… ».
        if (isDenied(e)) {
          if (!denial.value?.globalDenial) denial.value = e;
        } else {
          scopeFailure.value = { title: 'Filières illisibles', phrase: FILIERES_ILLISIBLES, retry: () => load().catch(() => {}) };
        }
        throw e;
      }
    })();
    return started;
  }

  // Pas de « toutes les filières » implicite : sans choix (ou un choix hors portée), le premier élément est un choix,
  // non un défaut universel. L'écran dit lequel est affiché.
  const program = computed(() => {
    if (locked.value) return scoped.value;
    return options.value.some((p) => p.name === picked.value) ? picked.value : (options.value[0]?.name || null);
  });
  const label = computed(() =>
    (options.value.find((p) => p.name === program.value) || {}).program_name || program.value || '');

  function pick(name) {
    if (locked.value) return;   // la portée ne se contourne pas depuis l'écran
    picked.value = name;
  }

  return { program, label, options, locked, loaded, load, pick };
}

<template>
  <!-- CHARGEMENT — la forme du squelette est celle du contenu attendu, pour que
       rien ne saute à l'arrivée. Le volume annoncé transforme une attente en
       information (exposition D-04 du relevé). -->
  <!-- MANDAT-16 (D-RECETTE-ETAT-VIDE-01) : `data-etat` est le repère stable que la recette de la gestion compte
       (`L4E/recette-gestion.mjs`) — un écran titré dont le bloc est vide ne passe plus pour « ok ». -->
  <div v-if="state === 'loading'" data-etat="chargement" class="rounded-md-ln border border-ln-gray-200 p-4" role="status" aria-live="polite">
    <div v-for="n in rows" :key="n" class="flex items-center gap-4 border-b border-ln-gray-100 last:border-0" :style="rowStyle">
      <span v-for="(w, i) in skeletonWidths" :key="i" class="ln-skeleton h-2.5 rounded-full" :style="widthStyle(w)"></span>
    </div>
    <p v-if="expectedCount" class="mt-4 border-t border-ln-gray-100 pt-4 text-caption text-ln-gray-500">
      Chargement de <b class="text-ln-gray-700">{{ expectedCount }} {{ expectedLabel }}</b> — cela peut prendre
      quelques secondes sur une connexion lente.
    </p>
    <span class="sr-only">Chargement en cours</span>
  </div>

  <!-- VIDE — trois phrases au plus : ce qui manque, pourquoi, la sortie. -->
  <div v-else-if="state === 'empty'" data-etat="vide" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-white px-6 py-8 text-center">
    <h4 class="text-h3 text-ln-gray-900">{{ title }}</h4>
    <p v-if="message" class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">{{ message }}</p>
    <slot name="action" />
  </div>

  <!-- MANDAT-24 (E2, Q-24-8) : UN ÉTAT DE PLUS, « le contexte est illisible ». Une erreur pendant que le contexte (année
       et semestre) ou la liste des filières n'a pas pu être lu dit CET échec, sa phrase et sa reprise — jamais le texte de
       l'état vide de la vue. Sans échec posé, les trois états d'origine ci-dessous ne changent pas. -->
  <div v-else-if="state === 'error' && failure" data-etat="erreur" data-contexte="illisible"
       class="rounded-md-ln border border-ln-error/20 bg-ln-error-bg px-6 py-8 text-center">
    <!-- Revue (17/12) : seule la phrase est annoncée. Une alerte se relit entière à chaque changement ; le libellé du
         bouton, qui change pendant la tentative, reste hors de la région (comme dans le bandeau du contexte).
         G3 : jetons `ln-*` seuls — `ln-error` sur `ln-error-bg` vaut 5,9:1 ; la phrase a la couleur du bandeau. -->
    <div role="alert">
      <h4 class="text-h3 text-ln-error">{{ failure.title }}</h4>
      <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-error">{{ failure.phrase }}<template v-if="sansReponse"> {{ sansReponse }}</template></p>
    </div>
    <div class="mt-5 flex justify-center gap-2">
      <button type="button" class="ln-btn-secondary" :aria-disabled="reprise ? 'true' : 'false'" @click="reprendre">{{ reprise ? 'Nouvelle tentative…' : 'Réessayer' }}</button>
      <slot name="action" />
    </div>
  </div>

  <!-- ERREUR — jamais de code technique au premier plan, toujours une phrase
       sur ce qui est sauf : c'est la seule question de quelqu'un qui travaillait. -->
  <div v-else-if="state === 'error'" data-etat="erreur" class="rounded-md-ln border border-[#F3C6C6] bg-ln-error-bg px-6 py-8 text-center" role="alert">
    <h4 class="text-h3 text-ln-error">{{ title }}</h4>
    <p v-if="message" class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-[#7A2020]">{{ message }}</p>
    <p v-if="safeguard" class="mx-auto mt-2 max-w-md text-body-sm font-semibold text-[#7A2020]">{{ safeguard }}</p>
    <div class="mt-5 flex justify-center gap-2">
      <button type="button" class="ln-btn-secondary" @click="emit('retry')">Réessayer</button>
      <slot name="action" />
    </div>
  </div>
</template>

<script setup>
/**
 * BlockState — mise en œuvre partagée des états des quinze composants.
 * Réf : lot 4 §2. CE N'EST PAS UN SEIZIÈME COMPOSANT : il n'est pas exporté par
 * components/index.js et aucune page ne l'importe. Le rendre public créerait
 * deux façons d'afficher un état vide — exactement ce que l'inventaire interdit.
 */
import { computed, ref, watch } from 'vue';
import { contextFailure, scopeFailure } from '../../composables/useResource.js';

// MANDAT-24 (E2, Q-24-8) : l'échec du contexte posé (`{ title, phrase, retry }`), l'année et le semestre d'abord.
const failure = computed(() => contextFailure.value || scopeFailure.value);

const props = defineProps({
  state: { type: String, required: true },            // 'loading' | 'empty' | 'error'
  title: { type: String, default: '' },
  message: { type: String, default: '' },
  safeguard: { type: String, default: '' },           // erreur : ce qui n'est pas perdu
  rows: { type: Number, default: 4 },                 // chargement : lignes du squelette
  skeletonWidths: { type: Array, default: () => [186, 54, 180, 148] },
  rowHeight: { type: Number, default: 44 },
  expectedCount: { type: [Number, String], default: null },
  expectedLabel: { type: String, default: 'lignes' },
});

const emit = defineEmits(['retry']);

// MANDAT-24 (E2, audit G4 — H1) : la panne levée, par ce bloc ou par le bandeau, relance la lecture de la vue (`retry`).
// Sans cela, une vue qui ne lit qu'au montage (Documents, les résultats de cohorte) restait au squelette pour toujours :
// sa lecture, court-circuitée pendant la panne, n'était jamais rejouée. Une panne qui passe du contexte aux filières
// n'est pas levée : rien n'est relancé.
let panneMontree = false;
watch(() => props.state === 'error' && !!failure.value, (montree) => { if (montree) panneMontree = true; },
  { immediate: true });
watch(failure, (f) => {
  if (!f && panneMontree) { panneMontree = false; emit('retry'); }
}, { flush: 'post' });

// A1 : le bouton garde le focus pendant la tentative (`aria-disabled`, jamais `disabled`) et dit ce qu'il fait.
// M2 et A2 : une tentative sans réponse relance quand même la lecture propre de la vue (une ressource en échec pour sa
// raison se relit), et se dit dans l'alerte, avec son heure : le texte change, le lecteur d'écran l'annonce.
const reprise = ref(false);
const sansReponse = ref('');
const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
  .replace(/^0/, '');
// Revue des commits d'après l'audit (17/12, F1) : la panne se nomme par sa SOURCE, jamais par son objet (une tentative
// manquée en pose un neuf). Un clic reprend chaque panne posée une fois, le contexte d'abord, puis la liste des filières
// s'il en reste une : le contexte revenu ne laisse plus la liste se dire « toujours sans réponse » sans l'avoir relue.
// La phrase d'une tentative manquée ne passe pas à la panne suivante. Contrat : tests/l4i-reprise.mjs (F1-a à F1-d).
const source = computed(() => (contextFailure.value ? 'contexte' : scopeFailure.value ? 'filieres' : null));
watch(source, () => { sansReponse.value = ''; });
async function reprendre() {
  if (reprise.value || !failure.value) return;
  reprise.value = true;
  sansReponse.value = '';
  const reprises = new Set();
  try {
    while (failure.value && !reprises.has(source.value)) {
      reprises.add(source.value);
      await failure.value.retry();
    }
  } finally { reprise.value = false; }
  if (failure.value) {
    sansReponse.value = `Nouvelle tentative à ${heure()} : toujours sans réponse.`;
    emit('retry');
  }
}

const rowStyle = computed(() => ({ height: props.rowHeight + 'px' }));
function widthStyle(w) {
  if (w === 'auto') return { flex: '1 1 auto' };
  return { width: w + 'px' };
}
</script>

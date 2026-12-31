<template>
  <div class="sticky top-14 z-[29] flex min-h-11 items-center gap-4 border-b border-ln-gray-200 bg-ln-gray-50 px-5 text-body-sm">
    <span class="text-micro font-semibold uppercase tracking-wider text-ln-gray-500">Contexte</span>

    <!-- MANDAT-24 (E2) : un contexte illisible se dit — plus de squelette perpétuel — et se relit d'un geste. -->
    <template v-if="failure">
      <p role="alert" class="min-w-0 flex-1 py-1 text-body-sm text-ln-error">
        <b class="font-semibold">{{ failure.title }}</b> — {{ failure.phrase }}<template v-if="sansReponse"> {{ sansReponse }}</template>
      </p>
      <!-- Audit G4 (A1, A2) : le bouton garde le focus pendant la tentative (`aria-disabled`) et dit ce qu'il fait ; une
           tentative sans réponse change le texte de l'alerte, que le lecteur d'écran annonce. -->
      <button type="button" class="ln-btn-secondary min-h-[44px]" :aria-disabled="retrying ? 'true' : 'false'"
              @click="retry">{{ retrying ? 'Nouvelle tentative…' : 'Réessayer' }}</button>
    </template>

    <!-- MANDAT-24 (E2) : un contexte REFUSÉ n'a pas de squelette : c'est la coquille qui dit le refus. -->
    <template v-else-if="denied"></template>

    <template v-else-if="loading">
      <span class="ln-skeleton h-[30px] w-40 rounded-sm-ln"></span>
      <span class="ln-skeleton h-[30px] w-28 rounded-sm-ln"></span>
    </template>

    <template v-else>
      <button ref="annee" type="button" class="ln-ctx-pick shrink-0 whitespace-nowrap" @click="emit('pick', 'year')">
        {{ yearLabel }} <span class="text-[10px] text-ln-gray-400">▾</span>
      </button>
      <button v-if="term" type="button" class="ln-ctx-pick shrink-0 whitespace-nowrap" @click="emit('pick', 'term')">
        {{ term.label }} <span class="text-[10px] text-ln-gray-400">▾</span>
      </button>
      <!-- MANDAT-12 (M8, Q8 b) : plusieurs semestres en cours — le serveur n'en choisit aucun ; le
           lecteur choisit, et son choix vit dans l'adresse comme tout contexte. -->
      <span v-else-if="candidates.length" class="inline-flex items-center gap-2 rounded-sm-ln bg-ln-warning-bg px-2.5 py-1 text-caption text-[var(--ln-warning-ink)]"
            role="group" aria-label="Choisir le semestre">
        <b class="font-semibold">{{ plusieursEnCours ? 'Plusieurs semestres en cours :' : 'Choisissez le semestre :' }}</b>
        <button v-for="t in candidates" :key="t.id" type="button" class="ln-ctx-pick !h-[26px]" @click="emit('choose', t.id)">{{ t.label }}</button>
      </span>
      <p v-if="note" class="ml-auto truncate text-caption text-ln-gray-500">{{ note }}</p>
    </template>
  </div>
</template>

<script setup>
/**
 * 2 · Bandeau de contexte académique — année et semestre, permanents, hérités
 * par tout écran. Réf : lot 1 §1. La filière N'EST PAS un contexte : elle est
 * un filtre d'écran, parce qu'un responsable n'en a qu'une et qu'un
 * gestionnaire les manipule toutes à la fois.
 * Props : year · term · note · loading
 * Événement : pick('year'|'term')
 */
import { computed, nextTick, ref } from 'vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';

// MANDAT-24 (E2) : l'échec et le refus du contexte se lisent au module partagé (la coquille, `App.vue`, ne change pas).
const { failure, denied, retry: relire, plusieursEnCours } = useAcademicContext();
const retrying = ref(false);
const sansReponse = ref('');
const annee = ref(null);
const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
  .replace(/^0/, '');
async function retry() {
  if (retrying.value) return;
  retrying.value = true;
  sansReponse.value = '';
  try { await relire(); } finally { retrying.value = false; }
  if (failure.value) {
    sansReponse.value = `Nouvelle tentative à ${heure()} : toujours sans réponse.`;
  } else {
    // Audit G4 (A1) : la panne levée, le bouton disparaît ; le focus va au sélecteur de l'année, pas au corps de la page.
    await nextTick();
    annee.value?.focus();
  }
}

const props = defineProps({
  year: { type: Object, default: null },
  term: { type: Object, default: null },
  note: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  candidates: { type: Array, default: () => [] },   // [{ id, label }] — MANDAT-12 (Q8 b) : semestres à choisir
});
const emit = defineEmits(['pick', 'choose']);

const yearLabel = computed(() => (props.year ? 'Année ' + props.year.label : 'Année —'));
</script>

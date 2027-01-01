<template>
  <div class="sticky top-14 z-[29] flex min-h-11 items-center gap-4 border-b border-ln-gray-200 bg-ln-gray-50 px-5 text-body-sm">
    <span class="hidden text-micro font-semibold uppercase tracking-wider text-ln-gray-500 sm:inline">Contexte</span>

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
      <!-- S2 — MANDAT-41, lot 19 : deux vraies listes. « S1 ▾ » passait au semestre suivant à chaque clic ; et sans semestre, un bouton
           par semestre : quatorze le 12 janvier, les derniers hors de l'écran. -->
      <select ref="annee" class="ln-ctx-pick shrink-0" aria-label="Année académique" :value="year?.id || ''" @change="setYear($event.target.value)">
        <option v-if="!year" value="" disabled>Choisir l’année…</option>
        <option v-for="y in years" :key="y.id" :value="y.id">Année {{ y.label }}</option>
      </select>
      <!-- MANDAT-12 (M8, Q8 b) : plusieurs semestres en cours — le serveur n'en choisit aucun ; le lecteur choisit, et son choix vit dans
           l'adresse comme tout contexte. -->
      <select v-if="yearTerms.length" class="ln-ctx-pick min-w-0" :class="!term && 'border-ln-warning bg-ln-warning-bg text-[var(--ln-warning-ink)]'"
              aria-label="Semestre" :value="term?.id || ''" @change="setTerm($event.target.value)">
        <option v-if="!term" value="" disabled>Choisir le semestre…</option>
        <template v-if="enCours.length">
          <optgroup label="En cours aujourd’hui"><option v-for="t in enCours" :key="t.id" :value="t.id">{{ t.label }}</option></optgroup>
          <optgroup v-if="autres.length" label="Autres semestres de l’année"><option v-for="t in autres" :key="t.id" :value="t.id">{{ t.label }}</option></optgroup>
        </template>
        <template v-else><option v-for="t in yearTerms" :key="t.id" :value="t.id">{{ t.label }}</option></template>
      </select>
      <p v-if="note" class="ml-auto hidden min-w-0 truncate text-caption text-ln-gray-500 lg:block" :title="note">{{ note }}</p>
    </template>
  </div>
</template>

<script setup>
/**
 * 2 · Bandeau de contexte académique — année et semestre, permanents, hérités
 * par tout écran. Réf : lot 1 §1. La filière N'EST PAS un contexte : elle est
 * un filtre d'écran, parce qu'un responsable n'en a qu'une et qu'un
 * gestionnaire les manipule toutes à la fois.
 * Props : year · term · note · loading. L'année et le semestre se choisissent ici, au module partagé (`setYear`, `setTerm`).
 */
import { computed, nextTick, ref } from 'vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';

// MANDAT-24 (E2) : l'échec et le refus du contexte se lisent au module partagé (la coquille, `App.vue`, ne change pas).
const { failure, denied, retry: relire, years, yearTerms, candidateTerms, plusieursEnCours, setYear, setTerm } = useAcademicContext();
const enCours = computed(() => (plusieursEnCours.value ? candidateTerms.value : []));
const autres = computed(() => yearTerms.value.filter((t) => !enCours.value.includes(t)));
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

defineProps({
  year: { type: Object, default: null },
  term: { type: Object, default: null },
  note: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  candidates: { type: Array, default: () => [] },   // [{ id, label }] — donnés encore par la coquille (`App.vue`) ; la liste se lit au module partagé
});
defineEmits(['pick', 'choose']);   // la coquille les écoute encore ; le choix ne passe plus par elle
</script>

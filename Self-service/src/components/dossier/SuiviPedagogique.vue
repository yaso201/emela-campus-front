<script setup>
// SuiviPedagogique — les avertissements, le contrat et les conseils du conseil pédagogique (S1, MANDAT-40, lot 27,
// D-TROU-PRECONISATIONS-ETUDIANT-01). La notification dit « inscrit à votre dossier » : ils se relisent ici. Sans écrit,
// la section n'existe pas.
import { computed, onMounted, ref } from 'vue';
import { callApi, formatDate } from '@/composables/useDemarche';
import { lireSuivi } from './suiviPedagogique.js';

const lignes = ref([]);
const erreur = ref('');
async function lire() {
  erreur.value = '';
  try {
    lignes.value = (await callApi('portal_app.api.academic.early_warning.get_my_preconisations')) || [];
  } catch (err) {
    erreur.value = err.message || 'Lecture impossible.';
  }
}
onMounted(lire);
const ecrits = computed(() => lireSuivi(lignes.value));
</script>

<template>
  <section v-if="ecrits.length || erreur" class="rounded-lg border border-ln-gray-200 bg-white p-4" aria-labelledby="suivi-pedagogique">
    <h2 id="suivi-pedagogique" class="text-base font-semibold text-ln-gray-900">Suivi pédagogique</h2>
    <div v-if="erreur" class="mt-2 text-sm text-ln-gray-700" role="alert">
      <p>{{ erreur }}</p>
      <button type="button" class="min-h-[44px] font-semibold text-ln-blue-800 hover:underline" @click="lire">Réessayer</button>
    </div>
    <article v-for="e in ecrits" :key="e.cle" class="mt-3 border-t border-ln-gray-100 pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 class="text-sm font-semibold" :class="e.ton === 'avertissement' ? 'text-ln-warning' : 'text-ln-gray-900'">{{ e.titre }}</h3>
      <p v-if="e.semestre" class="text-sm text-ln-gray-600">{{ e.semestre }}</p>
      <p v-if="e.contenu" class="mt-1 whitespace-pre-line break-words text-sm text-ln-gray-900">{{ e.contenu }}</p>
      <dl v-if="e.objectifs || e.accompagnement || e.constat" class="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        <div v-if="e.objectifs">
          <dt class="text-ln-gray-600">Vos objectifs</dt>
          <dd class="whitespace-pre-line break-words text-ln-gray-900">{{ e.objectifs }}</dd>
        </div>
        <div v-if="e.accompagnement">
          <dt class="text-ln-gray-600">L’accompagnement prévu</dt>
          <dd class="whitespace-pre-line break-words text-ln-gray-900">{{ e.accompagnement }}</dd>
        </div>
        <div v-if="e.constat">
          <dt class="text-ln-gray-600">Le constat du directeur des études</dt>
          <dd class="font-semibold text-ln-gray-900">{{ e.constat }}</dd>
        </div>
      </dl>
      <p v-if="e.note" class="mt-1 text-sm text-ln-gray-700">{{ e.note }}</p>
      <p v-if="e.termine" class="mt-1 text-sm text-ln-gray-700">Suivi terminé<template v-if="e.termine !== true"> le {{ formatDate(e.termine) }}</template>.</p>
    </article>
  </section>
</template>

<script setup>
// CauseStatut — l'acte qui a posé le statut (S1, MANDAT-40, lot 16, T4-47). Un étudiant diplômé, démissionnaire ou en congé
// lit quel acte l'a mis dans ce statut, et ses dates. Les faits n'y sont pas : ils restent au dossier de la scolarité.
// Le dernier jour de l'accès n'est pas répété : l'accueil le dit déjà, d'après la facette du profil.
import { computed, onMounted, ref } from 'vue';
import { callApi, formatDate } from '@/composables/useDemarche';
import { lireCause } from './causeStatut.js';

const lecture = ref(null);
const erreur = ref('');
const enCours = ref(true);
async function lire() {
  enCours.value = true;
  erreur.value = '';
  try {
    lecture.value = await callApi('portal_app.api.academic.status_cause.get_my_status_cause');
  } catch (err) {
    erreur.value = err.message || 'Lecture impossible.';
  } finally {
    enCours.value = false;
  }
}
onMounted(lire);
const cause = computed(() => lireCause(lecture.value?.cause));
</script>

<template>
  <section v-if="enCours || erreur || cause" class="rounded-lg border border-ln-gray-200 bg-white p-4" :aria-busy="enCours">
    <h2 class="text-base font-semibold text-ln-gray-900">L’acte à l’origine de votre statut</h2>
    <p v-if="enCours" class="mt-2 text-sm text-ln-gray-600">Lecture en cours…</p>
    <div v-else-if="erreur" class="mt-2 text-sm text-ln-gray-700" role="alert">
      <p>{{ erreur }}</p>
      <button type="button" class="min-h-[44px] font-semibold text-ln-blue-800 hover:underline" @click="lire">Réessayer</button>
    </div>
    <p v-else-if="cause.sansActe" class="mt-2 text-sm text-ln-gray-700">
      Aucun acte n’est retrouvé en ligne pour ce statut. La scolarité vous dira quelle décision l’a posé.
    </p>
    <template v-else>
      <p class="mt-2 text-sm text-ln-gray-900">{{ cause.titre }}</p>
      <dl v-if="cause.dates.length" class="mt-3 flex flex-wrap gap-x-8 gap-y-2">
        <div v-for="d in cause.dates" :key="d.mot">
          <dt class="text-xs text-ln-gray-600">{{ d.mot }}</dt>
          <dd class="text-sm font-semibold text-ln-gray-900">{{ formatDate(d.jour) }}</dd>
        </div>
      </dl>
    </template>
  </section>
</template>

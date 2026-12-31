<script setup>
// SuiviNotes — les envois de l'enseignant et la réponse de la scolarité, tous modules réunis (S2, MANDAT-41, lot 8, D20). Avant, il fallait ouvrir
// chaque module pour savoir si ses notes étaient intégrées, et le motif d'un renvoi ne se lisait nulle part.
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { callApi, formatDate } from '@/composables/useDemarche';
import { lireSuivi } from './suiviNotes.js';

const PAS = 20;
const MAXI = 100; // la borne du serveur
const lus = ref(null);
const tronque = ref(false);
const limite = ref(PAS);
const erreur = ref('');
const occupe = ref(false);
async function lire(n = limite.value) {
  if (occupe.value) return;
  occupe.value = true; erreur.value = '';
  try {
    const r = await callApi('portal_app.api.academic.instructor_api.get_grade_action_history', { limit: n });
    lus.value = lireSuivi(r.actions, formatDate); tronque.value = r.truncated; limite.value = n;
  } catch (err) {
    erreur.value = err.message || 'Lecture impossible.';
  } finally { occupe.value = false; }
}
onMounted(() => lire());
const reste = computed(() => tronque.value && limite.value < MAXI);
</script>

<template>
  <section class="rounded-lg border border-ln-gray-200 bg-white p-4" aria-labelledby="suivi-notes">
    <h2 id="suivi-notes" class="text-base font-semibold text-ln-gray-900">Vos envois à la scolarité</h2>
    <p class="text-sm text-ln-gray-600">Notes soumises et demandes de modification, le plus récent d’abord.</p>
    <div v-if="erreur" class="mt-3 text-sm text-ln-gray-700" role="alert">
      <p>{{ erreur }}</p>
      <button type="button" class="min-h-[44px] font-semibold text-ln-blue-800 hover:underline" @click="lire()">Réessayer</button>
    </div>
    <p v-else-if="!lus" class="mt-3 text-sm text-ln-gray-500">Chargement…</p>
    <p v-else-if="!lus.length" class="mt-3 text-sm text-ln-gray-600">Aucun envoi pour l’instant. Vos notes soumises apparaîtront ici, avec la réponse de la scolarité.</p>
    <ul v-if="lus?.length" class="mt-2 divide-y divide-ln-gray-100">
      <li v-for="a in lus" :key="a.cle" class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3">
        <div class="min-w-0 flex-1 basis-64">
          <RouterLink :to="a.vers" class="text-sm font-semibold text-ln-blue-800 hover:underline">{{ a.module }}</RouterLink>
          <p class="text-sm text-ln-gray-900">{{ a.titre }}</p>
          <p class="text-xs text-ln-gray-600">{{ a.detail }}</p>
          <p v-if="a.reponse" class="mt-1 whitespace-pre-line break-words text-sm text-ln-gray-700">{{ a.reponse }}</p>
        </div>
        <StatusBadge :status="a.ton" :label="a.etat" />
      </li>
    </ul>
    <button v-if="reste" type="button" :disabled="occupe" class="mt-1 min-h-[44px] text-sm font-semibold text-ln-blue-800 hover:underline disabled:opacity-50" @click="lire(MAXI)">Voir plus ancien</button>
    <p v-else-if="tronque" class="mt-1 text-xs text-ln-gray-600">Les {{ MAXI }} derniers envois seulement. Les plus anciens se lisent dans chaque module.</p>
  </section>
</template>

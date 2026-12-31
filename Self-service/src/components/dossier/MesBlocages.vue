<script setup>
// MesBlocages — ce qui bloque l'espace de l'étudiant : pourquoi, depuis quand, et le geste qui le lève (S2, MANDAT-41, lot 7, D27). L'accueil
// montre une alerte ; ici se lisent aussi les blocages levés. Sans blocage, rien ne s'affiche.
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { callApi, formatDate } from '@/composables/useDemarche';
import { lireBlocages } from './mesBlocages.js';

const emit = defineEmits(['ecrire']);
const lus = ref([]);
const erreur = ref('');
async function lire() {
  erreur.value = '';
  try {
    lus.value = lireBlocages(await callApi('portal_app.api.messaging.notifications.get_my_blocks', { active_only: 0 }), formatDate);
  } catch (err) {
    erreur.value = err.message || 'Lecture impossible.';
  }
}
onMounted(lire);
const actifs = computed(() => lus.value.filter((b) => b.actif));
const leves = computed(() => lus.value.filter((b) => !b.actif));
</script>

<template>
  <section v-if="lus.length || erreur" class="rounded-lg border bg-white p-4" :class="actifs.length ? 'border-ln-error' : 'border-ln-gray-200'" aria-labelledby="mes-blocages">
    <h2 id="mes-blocages" class="text-base font-semibold text-ln-gray-900">{{ erreur ? 'Vos blocages' : actifs.length ? 'Ce qui bloque votre espace' : 'Aucun blocage en cours' }}</h2>
    <div v-if="erreur" class="mt-2 text-sm text-ln-gray-700" role="alert">
      <p>{{ erreur }}</p>
      <button type="button" class="min-h-[44px] font-semibold text-ln-blue-800 hover:underline" @click="lire">Réessayer</button>
    </div>
    <article v-for="b in actifs" :key="b.cle" class="mt-3 border-t border-ln-gray-100 pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 class="text-sm font-semibold text-ln-error">{{ b.titre }}</h3>
      <p class="mt-1 whitespace-pre-line break-words text-sm text-ln-gray-900">{{ b.motif }}</p>
      <p v-if="b.quand" class="text-sm text-ln-gray-600">{{ b.quand }}</p>
      <button v-if="b.geste?.ecrire" type="button" class="min-h-[44px] text-sm font-semibold text-ln-blue-800 hover:underline" @click="emit('ecrire', b.geste.ecrire)">{{ b.libelle }}</button>
      <RouterLink v-else-if="b.geste" :to="b.geste.vers" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-800 hover:underline">{{ b.libelle }}</RouterLink>
    </article>
    <details v-if="leves.length" class="mt-2 text-sm text-ln-gray-700">
      <summary class="flex min-h-[44px] cursor-pointer items-center font-semibold text-ln-blue-800">Blocages levés ({{ leves.length }})</summary>
      <ul class="space-y-2 pb-1">
        <li v-for="b in leves" :key="b.cle"><b class="font-semibold text-ln-gray-900">{{ b.titre }}</b>. {{ b.motif }} <span class="text-ln-gray-600">{{ b.quand }}.</span></li>
      </ul>
    </details>
  </section>
</template>

<script setup>
// MaDiplomation — la décision du jury et les documents du diplôme (S1, MANDAT-40, lot 19, T4-30). Sans décision, la section
// n'existe pas. S2 — MANDAT-41, lot 11 : chaque pièce s'ouvre en PDF ; celle d'avant garde son seul numéro au registre.
import { computed, onMounted, ref } from 'vue';
import { callApi, formatDate } from '@/composables/useDemarche';
import { lireDiplomation } from './diplomation.js';

const lignes = ref([]);
const erreur = ref('');
async function lire() {
  erreur.value = '';
  try {
    lignes.value = (await callApi('portal_app.api.academic.graduation.get_my_graduation'))?.graduation || [];
  } catch (err) {
    erreur.value = err.message || 'Lecture impossible.';
  }
}
onMounted(lire);
const dossiers = computed(() => lignes.value.map(lireDiplomation));
</script>

<template>
  <section v-if="dossiers.length || erreur" class="rounded-lg border border-ln-gray-200 bg-white p-4" aria-labelledby="ma-diplomation">
    <h2 id="ma-diplomation" class="text-base font-semibold text-ln-gray-900">Ma diplomation</h2>
    <div v-if="erreur" class="mt-2 text-sm text-ln-gray-700" role="alert">
      <p>{{ erreur }}</p>
      <button type="button" class="min-h-[44px] font-semibold text-ln-blue-800 hover:underline" @click="lire">Réessayer</button>
    </div>
    <article v-for="d in dossiers" :key="d.cle" class="mt-3 border-t border-ln-gray-100 pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <p class="text-sm text-ln-gray-600">{{ d.filiere }}</p>
      <p class="text-sm text-ln-gray-900"><span class="font-semibold">{{ d.decision }}</span> le {{ formatDate(d.le) }}<template v-if="d.mention"> · {{ d.mention }}</template></p>
      <p v-if="d.motif" class="mt-1 break-words text-sm text-ln-gray-700"><span class="font-semibold">Motif du jury :</span> {{ d.motif }}</p>
      <p v-if="d.delai" class="mt-1 text-sm text-ln-gray-700">Votre complément est attendu au plus tard le <span class="font-semibold">{{ formatDate(d.delai) }}</span>.</p>
      <p v-if="d.recours" class="mt-1 text-sm text-ln-gray-700">Vous pouvez former un recours (article 53) auprès de la scolarité.</p>
      <ul v-if="d.documents.length" class="mt-3 grid gap-3 sm:grid-cols-2">
        <li v-for="doc in d.documents" :key="doc.nom" class="rounded-md bg-ln-gray-50 p-3 text-sm">
          <p class="font-semibold text-ln-gray-900">{{ doc.nom }}</p>
          <template v-if="doc.numero">
            <p class="text-ln-gray-700">N° <span class="font-mono text-xs">{{ doc.numero }}</span>, le {{ formatDate(doc.le) }}</p>
            <p v-if="doc.specimen" class="text-ln-gray-700">Spécimen sans valeur.</p>
            <p v-if="doc.revoqueeLe" class="mt-1 break-words text-ln-error"><span class="font-semibold">Révoqué le {{ formatDate(doc.revoqueeLe) }}.</span> {{ doc.motif }}</p>
            <p v-else-if="doc.code" class="text-ln-gray-700">Code de vérification <span class="font-mono text-xs">{{ doc.code }}</span></p>
            <a v-if="doc.pdf" :href="doc.pdf" target="_blank" rel="noopener" class="inline-flex min-h-[44px] items-center font-semibold text-ln-blue-800 hover:underline">Ouvrir le PDF<span class="sr-only"> : {{ doc.nom }}</span></a>
          </template>
          <p v-else class="text-ln-gray-600">Pas encore émis. Vous serez prévenu.</p>
        </li>
      </ul>
    </article>
  </section>
</template>

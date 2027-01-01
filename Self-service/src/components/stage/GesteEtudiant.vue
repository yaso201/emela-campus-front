<script setup>
// S1 — MANDAT-40, lot 25 : le geste de l'étudiant sur son stage — signer la convention, puis déposer le rapport.
import { ref } from 'vue';
import { deposerRapport, signerEtudiant } from './api.js';
import { refusDuRapport } from './stage.js';

const props = defineProps({
  stage: { type: Object, required: true }, // { name, my_act, convention_url }
});
const emit = defineEmits(['fait']);

const nom = ref('');
const lu = ref(false);
const fichier = ref(null);
const envoi = ref(false);
const refus = ref('');

async function jouer(geste) {
  if (envoi.value) return;
  envoi.value = true;
  refus.value = '';
  try {
    await geste();
    emit('fait');
  } catch (e) {
    refus.value = e.message || 'L’envoi a échoué. Réessayez.';
  } finally {
    envoi.value = false;
  }
}

const signer = () => jouer(() => signerEtudiant(props.stage.name, nom.value.trim()));
function deposer() {
  refus.value = refusDuRapport(fichier.value);
  if (!refus.value) jouer(() => deposerRapport(props.stage.name, fichier.value));
}
</script>

<template>
  <form v-if="stage.my_act === 'sign'" class="bg-white rounded-lg border border-ln-gray-200 p-6 flex flex-col gap-4" @submit.prevent="signer">
    <h3 class="text-base font-semibold text-ln-gray-900">Signer la convention</h3>
    <p class="text-sm text-ln-gray-600">
      Lisez-la d’abord. Votre signature l’envoie à l’entreprise, puis à votre tuteur académique ; elle ne se retire pas.
    </p>
    <a v-if="stage.convention_url" :href="stage.convention_url" target="_blank" rel="noopener"
      class="text-sm font-semibold text-ln-blue-700 underline min-h-[44px] inline-flex items-center self-start">Lire la convention (PDF)</a>
    <label class="flex flex-col gap-1">
      <span class="text-sm font-medium text-ln-gray-900">Votre nom complet, en guise de signature</span>
      <input v-model="nom" type="text" maxlength="140" autocomplete="name" class="rounded border border-ln-gray-300 px-3 py-2 min-h-[44px]" />
    </label>
    <label class="flex items-start gap-3 text-sm text-ln-gray-900 min-h-[44px]">
      <input v-model="lu" type="checkbox" class="mt-1 h-5 w-5" />
      <span>J’ai lu la convention et je la signe.</span>
    </label>
    <p v-if="refus" role="alert" class="text-sm text-red-800">{{ refus }}</p>
    <button type="submit" class="self-start inline-flex items-center justify-center text-sm font-semibold text-white bg-ln-blue-900 hover:bg-ln-blue-700 px-5 py-2.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500 focus:ring-offset-2 min-h-[44px] disabled:opacity-60" :disabled="envoi || !lu || !nom.trim()">
      {{ envoi ? 'Signature en cours…' : 'Signer la convention' }}
    </button>
  </form>

  <form v-else-if="stage.my_act === 'report'" class="bg-white rounded-lg border border-ln-gray-200 p-6 flex flex-col gap-4" @submit.prevent="deposer">
    <h3 class="text-base font-semibold text-ln-gray-900">Déposer le rapport de stage</h3>
    <p class="text-sm text-ln-gray-600">
      Un seul PDF, 20 Mo au plus. Déposez la version finale : le dépôt ne se refait pas, et la scolarité fixe ensuite la soutenance.
    </p>
    <label class="flex flex-col gap-1">
      <span class="text-sm font-medium text-ln-gray-900">Le fichier du rapport</span>
      <input type="file" accept="application/pdf,.pdf" class="text-sm min-h-[44px]" @change="fichier = $event.target.files[0] || null; refus = ''" />
    </label>
    <p v-if="refus" role="alert" class="text-sm text-red-800">{{ refus }}</p>
    <button type="submit" class="self-start inline-flex items-center justify-center text-sm font-semibold text-white bg-ln-blue-900 hover:bg-ln-blue-700 px-5 py-2.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500 focus:ring-offset-2 min-h-[44px] disabled:opacity-60" :disabled="envoi || !fichier">
      {{ envoi ? 'Dépôt en cours…' : 'Déposer le rapport' }}
    </button>
  </form>
</template>

<script setup>
// S1 — MANDAT-40, lot 25 : les stages dont l'enseignant est le tuteur. Il y signe la convention, après l'étudiant et l'entreprise.
import { onMounted, ref } from 'vue';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import { lireStagesSuivis, signerTuteur } from './api.js';
import { jour } from './stage.js';

const stages = ref(null);
const erreur = ref('');
const aSigner = ref(null);
const envoi = ref(false);
const refus = ref('');
const annonce = ref('');

async function lire() {
  erreur.value = '';
  try {
    stages.value = (await lireStagesSuivis()).internships || [];
  } catch (e) {
    erreur.value = e.message || 'La liste ne se lit pas pour l’instant.';
  }
}
onMounted(lire);

function ouvrir(stage) {
  aSigner.value = stage?.name || null;
  refus.value = '';
}

async function signer(stage) {
  if (envoi.value) return;
  envoi.value = true;
  refus.value = '';
  try {
    await signerTuteur(stage.name);
    annonce.value = `Convention signée : le stage de ${stage.student_name} est en cours.`;
    ouvrir(null);
    await lire();
  } catch (e) {
    refus.value = e.message || 'La signature a échoué. Réessayez.';
  } finally {
    envoi.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="text-2xl font-bold text-ln-gray-900">Stages suivis</h1>
      <p class="text-sm text-ln-gray-600 mt-1">Les stages dont vous êtes le tuteur académique.</p>
    </header>
    <p role="status" class="text-sm text-emerald-800" :class="{ 'sr-only': !annonce }">{{ annonce }}</p>

    <BlockError v-if="erreur" title="Vos stages ne se lisent pas" :message="erreur" :retry="lire" />
    <BlockSkeleton v-else-if="!stages" :lines="6" :show-title="false" />
    <EmptyState v-else-if="!stages.length" label="Aucun stage suivi" description="Un stage apparaît ici dès qu’un étudiant vous choisit comme tuteur." />

    <ul v-else class="flex flex-col gap-4">
      <li v-for="s in stages" :key="s.name" class="bg-white rounded-lg border border-ln-gray-200 p-5 flex flex-col gap-3">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-base font-semibold text-ln-gray-900">{{ s.student_name }}</h2>
          <span class="text-sm font-medium text-ln-gray-700">{{ s.my_act === 'sign' ? 'Attend votre signature' : s.status }}</span>
        </div>
        <p class="text-sm text-ln-gray-700">
          {{ s.company_name }}<template v-if="s.company_city">, {{ s.company_city }}</template> · {{ s.mission_title }}<br />
          Du {{ jour(s.start_date) }} au {{ jour(s.end_date) }}
          <template v-if="s.defense_date"><br />Soutenance le {{ jour(s.defense_date) }}<template v-if="s.defense_location">, {{ s.defense_location }}</template></template>
          <template v-if="s.final_grade_capped !== null"><br />Note : {{ String(s.final_grade_capped).replace('.', ',') }} sur 20</template>
        </p>
        <div v-if="s.convention_url || s.report_url" class="flex flex-wrap gap-x-5">
          <a v-if="s.convention_url" :href="s.convention_url" target="_blank" rel="noopener"
            class="text-sm font-semibold text-ln-blue-700 underline min-h-[44px] inline-flex items-center">Lire la convention (PDF)</a>
          <a v-if="s.report_url" :href="s.report_url" target="_blank" rel="noopener"
            class="text-sm font-semibold text-ln-blue-700 underline min-h-[44px] inline-flex items-center">Lire le rapport (PDF)</a>
        </div>

        <template v-if="s.my_act === 'sign'">
          <button v-if="aSigner !== s.name" type="button" class="self-start inline-flex items-center justify-center text-sm font-semibold text-white bg-ln-blue-900 hover:bg-ln-blue-700 px-5 py-2.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500 focus:ring-offset-2 min-h-[44px] disabled:opacity-60" :disabled="envoi" @click="ouvrir(s)">
            Signer la convention
          </button>
          <div v-else class="flex flex-col gap-3 border-t border-ln-gray-200 pt-3">
            <p class="text-sm text-ln-gray-900">
              L’étudiant et l’entreprise ont signé. Votre signature clôt la convention et le stage commence ; elle ne se retire pas.
            </p>
            <p v-if="refus" role="alert" class="text-sm text-red-800">{{ refus }}</p>
            <div class="flex flex-wrap gap-3">
              <button type="button" class="inline-flex items-center justify-center text-sm font-semibold text-white bg-ln-blue-900 hover:bg-ln-blue-700 px-5 py-2.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500 focus:ring-offset-2 min-h-[44px] disabled:opacity-60" :disabled="envoi" @click="signer(s)">
                {{ envoi ? 'Signature en cours…' : 'Je signe' }}
              </button>
              <button type="button" class="text-sm font-semibold text-ln-gray-700 min-h-[44px] px-3" :disabled="envoi" @click="ouvrir(null)">Annuler</button>
            </div>
          </div>
        </template>
      </li>
    </ul>
  </div>
</template>

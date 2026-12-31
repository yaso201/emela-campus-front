<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Présences · <b class="font-semibold text-ln-gray-900">Clés des boîtiers</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Clés des boîtiers</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Chaque boîtier de présence se présente à emela avec une clé. Cette page dit lesquelles sont à renouveler.</p>
    </header>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="48"
                :title="state === 'empty' ? 'Aucun boîtier relié' : 'L’état des clés ne se lit pas'"
                :message="state === 'empty' ? 'L’administration technique relie les boîtiers ; leur clé apparaîtra ici.' : (error?.message || 'La lecture a échoué.')" @retry="load" />
    <template v-else>
      <StateBanner :variant="dit.ok ? 'success' : 'warning'" :lead="dit.lead" :text="dit.text" />
      <div class="mt-4 overflow-x-auto rounded-md-ln border border-ln-gray-200">
        <table class="w-full border-collapse text-body-sm">
          <caption class="sr-only">Les clés des boîtiers de présence</caption>
          <thead><tr><th v-for="t in ['Boîtier', 'Clé', 'Renouvelée le', 'À renouveler avant le', 'Ce qu’elle permet']" :key="t" scope="col" :class="headTh" class="!text-left">{{ t }}</th></tr></thead>
          <tbody>
            <tr v-for="c in data.api_clients" :key="c.name">
              <td :class="bodyTd" class="!py-2 !text-left"><b class="font-semibold text-ln-gray-900">{{ c.client_name }}</b><span class="block text-caption text-ln-gray-600">{{ c.client_code }}</span></td>
              <td :class="bodyTd" class="!text-left"><StatusPill :status="etat(c).ton" :label="etat(c).texte" /></td>
              <td :class="bodyTd" class="!text-left">{{ renouvelee(c) }}</td>
              <td :class="bodyTd" class="!text-left">{{ echeance(c) }}</td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ usages(c) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <section v-if="data?.captive_portal" class="mt-6" aria-labelledby="reseau-titre">
      <h2 id="reseau-titre" class="text-[15px] font-semibold text-ln-gray-900">À prouver sur le réseau avant le pilote</h2>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Un aide-mémoire : emela ne sait pas si ces points sont faits. Leur preuve se garde hors d’emela.</p>
      <ul class="mt-3 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200">
        <li v-for="p in data.captive_portal.checklist" :key="p.key" class="px-4 py-3 text-body-sm">
          <b class="font-semibold text-ln-gray-900">{{ p.label }}</b> <span class="text-ln-gray-600">· {{ p.owner }}</span>
          <span class="block text-ln-gray-700">{{ p.required_evidence }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 23 : l'état des clés des boîtiers. Lecture seule : renouveler une clé rend un jeton en clair, une seule
 *  fois ; ce geste reste à l'administration technique. */
import { computed, onMounted } from 'vue';
import { StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { bilan, echeance, etat, renouvelee, usages } from './boitiers.js';
import { useResource } from '../../composables/useResource.js';
import { getAttendanceInfraReadiness } from '../../api/socle.js';

const { state, data, error, load } = useResource(getAttendanceInfraReadiness, { isEmpty: (d) => !d?.api_clients?.length });
const dit = computed(() => bilan(data.value));
onMounted(load);
</script>

<template>
  <!-- S2 — MANDAT-41, lot 8 (D14) : les moyennes qu'une personne a fixées autrement que le calcul, avec leur motif. -->
  <section aria-label="Moyennes ajustées à la main">
    <p class="mb-3 max-w-3xl text-body-sm text-ln-gray-700">Ces moyennes diffèrent du calcul, ou le calcul était incomplet. Relisez-les avant le jury : chacune garde son motif et le nom de qui l’a validée.</p>
    <BlockState v-if="res.state.value !== 'ready'" :state="res.state.value === 'denied' ? 'loading' : res.state.value"
                :title="res.state.value === 'error' ? 'Les moyennes ajustées ne se lisent pas' : 'Aucune moyenne ajustée cette année'"
                :message="res.state.value === 'error' ? (res.error.value?.message || 'La lecture a échoué.') : 'Toutes les moyennes validées sont celles du calcul.'" :rows="5" :row-height="44" @retry="relire" />
    <template v-else>
      <div class="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label for="ajustees-recherche" class="block text-caption font-semibold text-ln-gray-700">Étudiant ou module</label>
          <input id="ajustees-recherche" v-model="texte" type="search" autocomplete="off" class="mt-1 h-9 w-[280px] max-w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm" />
        </div>
        <p class="pb-2 text-caption text-ln-gray-600" role="status">{{ compte }}</p>
      </div>
      <div class="overflow-x-auto rounded-md-ln border border-ln-gray-200">
        <table class="w-full border-collapse text-body-sm">
          <thead><tr>
            <th :class="headTh" class="!text-left">Étudiant</th><th :class="headTh" class="!text-left">Module</th><th :class="headTh">Calculée</th><th :class="headTh">Validée</th>
            <th :class="headTh" class="!text-left">Motif</th><th :class="headTh" class="!text-left">Par</th>
          </tr></thead>
          <tbody>
            <tr v-for="r in montrees" :key="r.parent + r.course" class="align-top">
              <td :class="bodyTd" class="!py-2 min-w-[170px] !whitespace-normal !text-left"><b class="font-semibold text-ln-gray-900">{{ r.student_name }}</b><span class="block font-mono text-[11.5px] text-ln-gray-500">{{ r.student }}</span></td>
              <td :class="bodyTd" class="!py-2 min-w-[180px] !whitespace-normal !text-left">{{ r.course_name }}<span class="block text-caption text-ln-gray-500">{{ [r.module_code, r.academic_term].filter(Boolean).join(' · ') }}</span></td>
              <td :class="bodyTd" class="!py-2">{{ r.proposed_average === null ? 'Incomplète' : num(r.proposed_average) }}</td>
              <td :class="bodyTd" class="!py-2"><b class="font-semibold text-ln-gray-900">{{ num(r.module_average) }}</b><span v-if="ecart(r)" class="block text-caption text-ln-gray-600">{{ ecart(r) }}</span></td>
              <td :class="bodyTd" class="!py-2 min-w-[200px] !whitespace-normal !text-left">{{ r.adjustment_reason || '—' }}</td>
              <td :class="bodyTd" class="!py-2 min-w-[130px] !whitespace-normal !text-left">{{ r.validated_by_name || '—' }}<span class="block text-caption text-ln-gray-500">{{ enClair(r.validated_at) }}</span></td>
            </tr>
            <tr v-if="!montrees.length"><td colspan="6" class="px-4 py-6 text-center text-ln-gray-600">Aucune ligne ne correspond à « {{ texte }} ».</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useResource } from '../../composables/useResource.js';
import { listAdjustedModuleAverages } from '../../api/grades.js';
import { enClair } from '../structure/dates.js';
import { ecart, filtrer, num } from './moyennes.js';

const LIMITE = 500; // celle du serveur
const { params } = useAcademicContext();
const res = useResource(listAdjustedModuleAverages, { isEmpty: (d) => !d?.length });
const texte = ref('');
const montrees = computed(() => filtrer(res.data.value, texte.value));
const compte = computed(() => {
  const n = res.data.value.length;
  const total = n + (n > 1 ? ' moyennes ajustées' : ' moyenne ajustée') + (n === LIMITE ? ', les plus récentes seulement' : '');
  return texte.value.trim() ? montrees.value.length + ' sur ' + total : total;
});
const relire = () => (params.value.academic_year ? res.load({ academic_year: params.value.academic_year }) : undefined);
onMounted(relire);
watch(() => params.value.academic_year, relire);
</script>

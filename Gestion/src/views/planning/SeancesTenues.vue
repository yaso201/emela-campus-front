<template>
  <!-- S1 — MANDAT-40, lot 18 (T4-09) : les séances qui font le « réalisé », à la demande. C'est ce que la paie d'un vacataire
       reprend : une heure contestée se retrouve ici, une par une. -->
  <section class="mt-6 overflow-hidden rounded-md-ln border border-ln-gray-200" data-charge="seances">
    <header class="flex flex-wrap items-center gap-3 bg-ln-gray-50 px-4 py-3">
      <div class="mr-auto">
        <h3 class="text-[14px] font-semibold text-ln-gray-900">Séances tenues</h3>
        <p class="mt-0.5 text-caption text-ln-gray-500">Marquées « Réalisé » au planning. Les épreuves n’y sont pas.</p>
      </div>
      <button type="button" class="ln-btn-secondary" :aria-expanded="ouvert" @click="ouvert = !ouvert">{{ ouvert ? 'Fermer' : 'Voir le détail' }}</button>
    </header>
    <template v-if="ouvert">
      <BlockState v-if="etat !== 'ready'" :state="etat === 'denied' ? 'error' : etat" class="m-4" :rows="4" :row-height="40"
                  :title="etat === 'empty' ? 'Aucune séance tenue' : 'Les séances ne se lisent pas'"
                  :message="etat === 'empty' ? 'Aucune séance de cet enseignant n’est marquée « Réalisé » cette année.' : lecture.error.value?.message" @retry="lire" />
      <template v-else>
        <p class="border-b border-ln-gray-100 px-4 py-3 text-body-sm text-ln-gray-700">
          <b class="font-semibold text-ln-gray-900">{{ h(data.total_hours) }}</b> tenues, au {{ jour(data.as_of) }}<span v-for="r in reserves" :key="r"> · {{ r }}</span>.</p>
        <DenseTable v-if="data.sessions.length" state="ready" :row-height="40" max-height="420px">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Date</th>
              <th :class="headTh" class="!text-left">Module</th>
              <th :class="headTh" class="!text-left">Type</th>
              <th :class="headTh">Heures</th>
            </tr>
          </template>
          <template #body>
            <tr v-for="s in data.sessions" :key="s.name">
              <td :class="bodyTd" class="!text-left tabular">{{ jour(s.date) }}</td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ s.course }}<span v-if="s.mutualized" class="text-caption text-ln-gray-500"> · mutualisée</span></td>
              <td :class="bodyTd" class="!text-left">{{ s.activity_type }}</td>
              <td :class="bodyTd" class="tabular">{{ s.hours ? h(s.hours) : 'sans durée' }}</td>
            </tr>
          </template>
        </DenseTable>
      </template>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { DenseTable, bodyTd, headTh } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useResource } from '../../composables/useResource.js';
import { getServiceRealized } from '../../api/service.js';

const props = defineProps({ enseignant: { type: String, required: true } });
const { params } = useAcademicContext();

// Un responsable de filière peut n'avoir que des heures hors de ses filières : ce n'est pas « aucune séance ».
const lecture = useResource(getServiceRealized, { localDenial: true, isEmpty: (d) => !d?.sessions?.length && !d?.total_hours });
const etat = lecture.state;
const data = computed(() => lecture.data.value || { sessions: [] });
const h = (n) => String(Math.round((Number(n) || 0) * 100) / 100).replace('.', ',') + ' h';
const jour = (d) => String(d || '').slice(0, 10).split('-').reverse().join('/');
const reserves = computed(() => [
  data.value.out_of_scope_hours ? h(data.value.out_of_scope_hours) + ' hors de vos filières, non détaillées' : null,
  data.value.mutualized_deduplicated ? data.value.mutualized_deduplicated + ' séance(s) mutualisée(s) comptée(s) une fois' : null,
  data.value.zero_duration_sessions ? data.value.zero_duration_sessions + ' séance(s) sans durée, à corriger au planning' : null,
].filter(Boolean));

const ouvert = ref(false);
const lire = () => (props.enseignant && params.value.academic_year
  ? lecture.load({ instructor: props.enseignant, academic_year: params.value.academic_year }) : undefined);
watch([ouvert, () => props.enseignant, () => params.value.academic_year], () => { if (ouvert.value) lire(); });
</script>

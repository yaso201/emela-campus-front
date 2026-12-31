<template>
  <div>
    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'La synthèse ne se lit pas' : 'Aucune campagne close en ' + (year?.label || 'cette année')"
                :message="etat === 'error' ? lecture.error.value?.message : 'La synthèse compte les campagnes closes et archivées. Changez d’année en haut de la page pour en lire une autre.'" :rows="3" :row-height="56" :skeleton-widths="[220, 160, 120]" @retry="relire" />
    <template v-else>
      <p class="text-body-sm text-ln-gray-700">{{ s.campagnes > 1 ? s.campagnes + ' campagnes closes' : 'Une campagne close' }} en {{ year?.label }}.</p>
      <dl class="mt-3 grid grid-cols-1 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div v-for="c in chiffres" :key="c.label" class="p-5">
          <dt class="text-body-sm font-semibold text-ln-gray-900">{{ c.label }}</dt>
          <dd class="mt-1"><span class="tabular text-[24px] font-semibold leading-8 text-ln-gray-900">{{ c.dit }}</span><span class="block text-body-sm text-ln-gray-600">{{ c.texte }}</span></dd>
        </div>
      </dl>

      <template v-if="s.modules.length">
        <h2 class="mt-6 text-[17px] font-semibold text-ln-gray-900">Note moyenne par module</h2>
        <table class="mt-2 w-full max-w-[860px] text-body-sm">
          <thead class="sr-only"><tr><th>Module</th><th>Comparaison</th><th>Note</th></tr></thead>
          <tbody>
            <tr v-for="m in s.modules" :key="m.cle" class="border-t border-ln-gray-100">
              <td class="w-[52%] py-2.5 pr-4 text-ln-gray-900">{{ m.label }}</td>
              <td class="py-2.5 pr-4" aria-hidden="true"><span class="block h-2 rounded-r-[4px] bg-ln-gray-100"><span class="block h-2 rounded-r-[4px] bg-ln-blue-700" :style="{ width: m.part + '%' }"></span></span></td>
              <td class="tabular w-[84px] whitespace-nowrap py-2.5 text-right font-semibold text-ln-gray-900">{{ m.dit }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 10 (D23) — la synthèse d'une année d'évaluations (D03 § 9) : participation, note moyenne, modules. Aucun nom d'enseignant. */
import { computed, watch } from 'vue';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useResource } from '../../composables/useResource.js';
import { getSummary } from '../../api/pilotage.js';
import { synthese } from './campagnes.js';

const { params, year } = useAcademicContext();
const lecture = useResource(getSummary, { isEmpty: (d) => !synthese(d).campagnes });
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const s = computed(() => synthese(lecture.data.value));
const chiffres = computed(() => [{ label: 'Participation', ...s.value.participation }, { label: 'Note moyenne', ...s.value.note },
  { label: 'Commentaires', dit: String(s.value.commentaires), texte: 'recueillis, à lire campagne par campagne' }]);
const relire = () => (params.value.academic_year ? lecture.load({ academic_year: params.value.academic_year }) : undefined);
watch(() => params.value.academic_year, relire, { immediate: true });
</script>

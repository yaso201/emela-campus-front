<template>
  <!-- S1 — MANDAT-40, lot 16 (T4-46) : ce que les deux filières ont en commun, semestre par semestre (Art. 41.2). La
       commission le lit avant de siéger ; il est montré, jamais bloquant. Le serveur réserve cette lecture à la commission
       et à la direction : pour un autre lecteur du dossier, le panneau n'existe pas. -->
  <section v-if="!refuse" class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200" data-dossier="mutualisation">
    <header class="flex flex-wrap items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <div class="mr-auto">
        <h3 class="text-[14px] font-semibold text-ln-gray-900">Ce que les deux filières partagent</h3>
        <p class="mt-0.5 text-caption text-ln-gray-500">Montré à la commission, jamais bloquant.</p>
      </div>
      <label class="flex items-center gap-2 text-caption font-semibold text-ln-gray-700">Semestre
        <select v-model="semestre" class="h-9 max-w-[220px] rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm font-normal">
          <option v-for="s in semestres" :key="s.id" :value="s.id">{{ s.label }}</option>
        </select>
      </label>
    </header>
    <BlockState v-if="etat !== 'ready'" :state="etat" class="m-4" :rows="3" :row-height="32" title="Le taux ne se lit pas"
                :message="erreur" @retry="lire" />
    <div v-else class="px-4 py-3">
      <p v-if="taux.rate === null" class="text-body-sm text-ln-gray-700">
        La filière d’origine n’a aucune unité à ce semestre : le taux ne se calcule pas. La commission apprécie sur pièces.</p>
      <template v-else>
        <p class="text-body-sm text-ln-gray-900">
          <b class="text-h3 font-semibold tabular">{{ nombre(taux.rate) }} %</b>
          — {{ credits(taux.shared_ects) }} des {{ credits(taux.total_ects) }} ECTS de la filière d’origine sont aussi dans la filière visée.</p>
        <ul class="mt-3 divide-y divide-ln-gray-100 border-t border-ln-gray-100">
          <li v-for="u in unites" :key="u.ue" class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
            <span class="min-w-0 flex-1 text-body-sm text-ln-gray-900">{{ u.label || u.ue }}</span>
            <span class="text-caption tabular text-ln-gray-500">{{ credits(u.ects) }} ECTS</span>
            <span class="w-[104px] text-right text-caption" :class="u.shared ? 'font-semibold text-ln-gray-900' : 'text-ln-gray-500'">
              {{ u.shared ? 'en commun' : 'origine seule' }}</span>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { isDenied } from '../../api/client.js';
import { getMutualizationRate } from '../../api/dossiers-read.js';
import { credits } from '../notes/credits.js';

/** Props : `origine`, `visee` — les deux filières du dossier ; `constat` — le semestre du taux déjà constaté, s'il existe. */
const props = defineProps({
  origine: { type: String, required: true },
  visee: { type: String, required: true },
  constat: { type: String, default: null },
});
const { terms, term, years } = useAcademicContext();
const semestres = computed(() => {
  // Les semestres de toutes les années : la réorientation peut porter sur l'année passée, l'année les distingue.
  const annee = (id) => years.value.find((y) => y.id === id)?.label;
  const liste = terms.value.map((t) => ({ id: t.id, label: [t.label, annee(t.academic_year)].filter(Boolean).join(' · ') }));
  return !props.constat || liste.some((t) => t.id === props.constat) ? liste : [{ id: props.constat, label: props.constat }, ...liste];
});
const semestre = ref(null);
watch(() => [props.constat, term.value?.id], ([c, t]) => { semestre.value = c || t || null; }, { immediate: true });

const taux = ref(null);
const etat = ref('loading');
const erreur = ref('');
// Le refus ne passe pas par `useResource` : il remplacerait toute la page, alors que le reste du dossier est lisible.
const refuse = ref(false);
let tour = 0;
async function lire() {
  const mien = ++tour;
  if (!semestre.value) return;
  etat.value = 'loading';
  try {
    const r = await getMutualizationRate({ origin_program: props.origine, target_program: props.visee, semestre: semestre.value });
    if (mien !== tour) return;
    taux.value = r;
    etat.value = 'ready';
  } catch (e) {
    if (mien !== tour) return;
    refuse.value = isDenied(e);
    erreur.value = e.message || 'Réessayez.';
    etat.value = 'error';
  }
}
watch(() => [props.origine, props.visee, semestre.value], lire, { immediate: true });

const unites = computed(() => [...(taux.value?.ues || [])].sort((a, b) => Number(b.shared) - Number(a.shared)));
const nombre = (v) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
defineExpose({ lire });
</script>

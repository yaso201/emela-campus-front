<template>
  <!-- S2 — MANDAT-41, lot 37 : les heures d'un enseignant, le réalisé de son service, l'échéance des notes et l'ouverture des évaluations
       lisent les séances « Réalisé » ; aucun écran ne posait cet état. La personne choisit, l'appel l'éclaire. -->
  <section v-if="aDire.length || rapport" class="mt-6 overflow-hidden rounded-md-ln border border-ln-gray-200" data-planning="a-dire-tenues">
    <header class="bg-ln-gray-50 px-4 py-3">
      <h3 class="text-[14px] font-semibold text-ln-gray-900">Séances à dire tenues</h3>
      <p class="mt-0.5 text-caption text-ln-gray-500">Ces séances sont finies. Dites lesquelles ont eu lieu : elles comptent alors dans les heures
        de l’enseignant, et l’échéance des notes en part. Cet état ne se reprend pas ; une séance qui n’a pas eu lieu s’annule.</p>
    </header>
    <BatchReport v-if="rapport" class="m-4" title="Séances dites tenues" :report="rapport" ok-label="tenues" ko-label="refusées" :retryable="false" />
    <template v-if="aDire.length">
      <ul class="divide-y divide-ln-gray-100">
        <li v-for="s in aDire" :key="s.name">
          <label class="flex cursor-pointer items-start gap-3 px-4 py-2 text-body-sm">
            <input v-model="choisies" type="checkbox" class="mt-1" :value="s.name" :disabled="busy" />
            <span class="mr-auto"><b class="font-semibold text-ln-gray-900">{{ s.course_name || s.course }}</b> · {{ quand(s) }}
              <span class="block text-caption text-ln-gray-500">{{ [s.custom_session_type, s.student_group, s.instructor_name || s.instructor].filter(Boolean).join(' · ') }}</span></span>
            <span class="text-right text-caption" :class="s.roll_call ? 'text-ln-success' : 'text-ln-gray-500'">{{ appel(s) }}</span>
          </label>
        </li>
      </ul>
      <footer class="flex flex-wrap items-center gap-3 border-t border-ln-gray-100 px-4 py-3">
        <p class="mr-auto text-caption text-ln-gray-500">Sont cochées d’avance les séances dont l’appel est terminé.</p>
        <button v-if="aDire.length > 1" type="button" class="ln-btn-secondary" :disabled="busy" @click="toutCocher">
          {{ toutes ? 'Tout décocher' : 'Tout cocher' }}</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !choisies.length" @click="emit('dire', [...choisies])">
          Dire tenue{{ choisies.length > 1 ? 's' : '' }} · {{ choisies.length }}</button>
      </footer>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BatchReport from '../../components/BatchReport.vue';

const props = defineProps({
  // Les lignes de `listSchedules`. `ended` et `roll_call` viennent du serveur.
  seances: { type: Array, default: () => [] },   // [{ name, course_name, custom_session_type, student_group, instructor_name, schedule_date, from_time, to_time, custom_status, ended, roll_call }]
  busy: { type: Boolean, default: false },
  rapport: { type: Object, default: null },
});
const emit = defineEmits(['dire']);

/** Finie, et ni annulée ni déjà dite tenue. Le serveur dit la fin (`ended`) : l'heure du poste ne compte pas. */
const aDire = computed(() => props.seances.filter((s) => s.ended && !['Annulé', 'Réalisé'].includes(s.custom_status)));
const choisies = ref([]);
watch(aDire, (l) => { choisies.value = l.filter((s) => s.roll_call).map((s) => s.name); }, { immediate: true });

const toutes = computed(() => choisies.value.length === aDire.value.length);
function toutCocher() { choisies.value = toutes.value ? [] : aDire.value.map((s) => s.name); }

const heure = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? `${Number(m[1])} h ${m[2]}` : '—'; };
const quand = (s) => new Date(s.schedule_date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ')
  + ', ' + heure(s.from_time) + ' – ' + heure(s.to_time);
const appel = (s) => (!s.roll_call ? 'Appel non terminé' : `Appel terminé · ${s.roll_call.present} présent${s.roll_call.present > 1 ? 's' : ''}`);
</script>

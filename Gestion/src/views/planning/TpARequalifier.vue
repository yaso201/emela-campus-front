<template>
  <!-- S1 — MANDAT-40, lot 17 (T4-12) : les séances de TP qui étaient peut-être des épreuves, et les épreuves sans modalité.
       Le serveur donne des indices, une personne tranche. La liste se lit à la demande. -->
  <section class="mt-6 overflow-hidden rounded-md-ln border border-ln-gray-200" data-planning="tp-a-requalifier">
    <header class="flex flex-wrap items-center gap-3 bg-ln-gray-50 px-4 py-3">
      <div class="mr-auto">
        <h3 class="text-[14px] font-semibold text-ln-gray-900">Travaux pratiques à requalifier</h3>
        <p class="mt-0.5 text-caption text-ln-gray-500">Un TP n’est plus une épreuve : une vraie épreuve restée en TP n’a ni préavis ni convocation.</p>
      </div>
      <button type="button" class="ln-btn-secondary" :aria-expanded="ouvert" @click="basculer">{{ ouvert ? 'Fermer' : 'Chercher' }}</button>
    </header>
    <template v-if="ouvert">
      <BlockState v-if="etat !== 'ready'" :state="etat === 'denied' ? 'error' : etat" class="m-4" :rows="3" :row-height="44"
                  :title="etat === 'empty' ? 'Rien à requalifier' : 'La liste ne se lit pas'"
                  :message="etat === 'empty' ? 'Aucun TP lié à une épreuve, aucune épreuve sans modalité.' : lecture.error.value?.message" @retry="lire" />
      <div v-else class="divide-y divide-ln-gray-100">
        <p v-for="t in liees" :key="t.name" class="flex flex-wrap items-center gap-3 px-4 py-2 text-body-sm">
          <span class="mr-auto"><b class="font-semibold">{{ t.course }}</b> · {{ jour(t.schedule_date) }} · {{ t.student_group }}
            <span class="block text-caption text-ln-gray-500">Liée à l’épreuve {{ t.linked_exam_schedule }} · {{ t.custom_planning_status }}</span></span>
          <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Requalifier la séance ' + t.name" @click="emit('ouvrir', t.name)">Changer le type…</button>
        </p>
        <p v-for="e in sansModalite" :key="e.name" class="flex flex-wrap items-center gap-3 px-4 py-2 text-body-sm">
          <span class="mr-auto"><b class="font-semibold">{{ e.course }}</b> · {{ jour(e.schedule_date) }} · {{ e.exam_type }}
            <span class="block text-caption text-ln-gray-500">Épreuve {{ e.name }}, sans modalité : elle se complète aux épreuves.</span></span>
        </p>
        <p v-if="publiees" class="px-4 py-2 text-caption text-ln-gray-500">
          {{ publiees }} autre{{ publiees > 1 ? 's' : '' }} TP publié{{ publiees > 1 ? 's' : '' }} sans épreuve liée : un indice faible, non {{ publiees > 1 ? 'listés' : 'listé' }}.</p>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import BlockState from '../../components/internal/BlockState.vue';
import { useResource } from '../../composables/useResource.js';
import { listTpRequalificationCandidates } from '../../api/planning.js';

defineProps({ busy: { type: Boolean, default: false } });
const emit = defineEmits(['ouvrir']);

const lecture = useResource(listTpRequalificationCandidates, { localDenial: true,
  isEmpty: (d) => !d?.exams_without_modality?.length && !d?.tp_sessions?.some((t) => t.linked_exam_schedule) });
const etat = lecture.state;
const liees = computed(() => (lecture.data.value?.tp_sessions || []).filter((t) => t.linked_exam_schedule));
const publiees = computed(() => (lecture.data.value?.tp_sessions || []).filter((t) => !t.linked_exam_schedule && t.hint_likely_exam).length);
const sansModalite = computed(() => lecture.data.value?.exams_without_modality || []);
const jour = (d) => (d || '').slice(0, 10).split('-').reverse().join('/');

const ouvert = ref(false);
const lire = () => lecture.load({ limit: 200 });
function basculer() { ouvert.value = !ouvert.value; if (ouvert.value) lire(); }
// Après un acte, la vue relit : la séance requalifiée quitte la liste.
defineExpose({ relire: () => (ouvert.value ? lire() : undefined) });
</script>

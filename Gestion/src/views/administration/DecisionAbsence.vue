<template>
  <!-- S1 — MANDAT-39, lot 15 : accepter ou refuser une demande d'absence. Les effets et l'échéance sont les phrases du serveur. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="'Décider — ' + demande.student_name">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ demande.student_name }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-600">{{ demande.type_label }} · {{ demande.period_label }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5 text-body-sm text-ln-gray-900">
        <p class="whitespace-pre-line">« {{ demande.reason }} »</p>
        <p>
          <b class="font-semibold">Pièce :</b>
          <a v-if="lien?.url" :href="lien.url" target="_blank" rel="noopener" class="ml-1 font-semibold text-ln-blue-700 underline">{{ lien.file_name }}</a>
          <span v-else class="ml-1 text-ln-gray-600">{{ lien ? lien.file_name + ' (illisible d’ici)' : 'aucune' }}</span>
        </p>
        <ul v-if="demande.sessions?.length" class="max-h-[180px] divide-y divide-ln-gray-100 overflow-y-auto rounded-sm-ln border border-ln-gray-200">
          <li v-for="s in demande.sessions" :key="s.attendance_session" class="px-3 py-2">
            {{ jourLu(s.date) }}, {{ heures(s) }}<span class="block text-caption text-ln-gray-600">{{ [s.course_name, s.instructor_name].filter(Boolean).join(' · ') }}</span>
          </li>
        </ul>
        <p v-if="demande.deadline_line" class="text-ln-gray-700">{{ demande.deadline_line }}</p>
        <ul class="list-disc space-y-1 pl-5 text-caption leading-normal text-ln-gray-700"><li>{{ demande.accept_effect }}</li><li>{{ demande.refuse_effect }}</li></ul>
        <!-- Ses demandes d'avant : on ne décide pas la troisième panne de transport comme la première. -->
        <div>
          <p class="font-semibold">Ses autres demandes</p>
          <p class="mt-1 text-caption text-ln-gray-600" role="status">{{ PHRASES[state] || resume(autres) }}</p>
          <ul v-if="state === 'ready' && autres.length" class="mt-2 max-h-[110px] space-y-1 overflow-y-auto text-caption text-ln-gray-700">
            <li v-for="a in autres" :key="a.name">{{ periode(a) }} · {{ a.status }} · {{ a.reason }}</li>
          </ul>
        </div>
        <div>
          <label for="absence-motif" class="font-semibold">Motif de la décision <span class="font-normal text-ln-gray-600">— obligatoire pour refuser ; l’étudiant le lit</span></label>
          <textarea id="absence-motif" v-model="motif" rows="3" :disabled="busy"
                    class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 px-3 py-2 text-body-sm outline-none focus:border-ln-blue-600"></textarea>
        </div>
        <StateBanner v-if="error" variant="error" lead="Décision refusée." :text="error" />
      </div>
      <footer class="flex justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-secondary" :disabled="busy || !motif.trim()" @click="emit('submit', { decision: 'Rejetée', reason: motif.trim() })">Refuser la demande</button>
        <button type="button" class="ln-btn-primary" :disabled="busy" @click="emit('submit', { decision: 'Approuvée', reason: motif.trim() })">Accepter la demande</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { jourLu } from './presence.js';
import { autresDemandes, periode, piece, resume } from './justificatif.js';
import { useResource } from '../../composables/useResource.js';
import { listStudentJustifications } from '../../api/socle.js';

const props = defineProps({
  demande: { type: Object, required: true },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const motif = ref('');
const PHRASES = { loading: 'Lecture…', error: 'Elles ne se lisent pas pour l’instant.', denied: 'Elles ne se lisent pas pour l’instant.' };
const { state, data, load } = useResource(listStudentJustifications, { isEmpty: () => false });
const autres = computed(() => autresDemandes(data.value, props.demande.name));
onMounted(() => load(props.demande.student));
const lien = computed(() => piece(props.demande));
const heures = (s) => [s.from_time, s.to_time].filter(Boolean).map((h) => h.slice(0, 5)).join(' – ');
</script>

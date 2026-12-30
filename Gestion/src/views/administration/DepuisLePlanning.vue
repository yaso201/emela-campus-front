<template>
  <!-- S1 — MANDAT-39, lot 14 : choisir les séances du planning dont on ouvre l'appel. Un rattrapage se pose d'abord au
       planning : sans sa ligne, ses présences se confondraient avec celles d'un autre cours du même jour. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Créer depuis le planning">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Créer depuis le planning</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-600">{{ phrasePlanning(rendu) }}</p>
      </header>
      <div class="p-5">
        <label v-if="libres.length > 1" class="mb-2 flex items-center gap-3 px-3 text-body-sm font-semibold text-ln-gray-900">
          <input type="checkbox" class="h-4 w-4" :checked="toutes" :disabled="busy" @change="choisies = toutes ? [] : libres.map((s) => s.name)" />
          Toutes ({{ libres.length }})
        </label>
        <ul v-if="rendu.items.length" class="max-h-[360px] divide-y divide-ln-gray-100 overflow-y-auto rounded-sm-ln border border-ln-gray-200">
          <li v-for="s in rendu.items" :key="s.name">
            <label class="flex items-start gap-3 px-3 py-2" :class="s.refusal ? '' : 'cursor-pointer hover:bg-ln-gray-50'">
              <input v-model="choisies" type="checkbox" :value="s.name" class="mt-1 h-4 w-4" :disabled="busy || !!s.refusal" />
              <span class="min-w-0">
                <span class="block text-body-sm text-ln-gray-900"><b class="font-semibold">{{ jourLu(s.session_date) }}, {{ s.start }} – {{ s.end }}</b> · {{ s.course_name }}</span>
                <span class="block text-caption text-ln-gray-600">{{ [s.session_type, s.student_group, s.instructor_name].filter(Boolean).join(' · ') }}</span>
                <span v-if="s.refusal" class="block text-caption text-ln-gray-700 first-letter:uppercase">{{ s.refusal }}</span>
              </span>
            </label>
          </li>
        </ul>
        <StateBanner v-if="error" class="mt-4" variant="error" lead="Rien n’a été créé." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption leading-normal text-ln-gray-600">{{ rendu.items.length ? 'Un changement ultérieur du planning ne suivra pas.' : '' }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button v-if="libres.length" type="button" class="ln-btn-primary" :disabled="busy || !choisies.length" @click="emit('submit', [...choisies])">{{ libelleCreer(choisies.length) }}</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { jourLu, libelleCreer, phrasePlanning } from './presence.js';

const props = defineProps({
  rendu: { type: Object, required: true }, // { items, date_from, date_to, truncated } : `list_planned_sessions`
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const choisies = ref([]);
const libres = computed(() => props.rendu.items.filter((s) => !s.refusal));
const toutes = computed(() => choisies.value.length === libres.value.length);
</script>

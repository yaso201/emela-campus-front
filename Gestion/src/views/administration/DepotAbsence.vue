<template>
  <!-- S1 — MANDAT-39, lot 15 : la scolarité ressaisit une pièce papier (`absence`), ou déclare une absence prévue. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="titre">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ titre }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-600">{{ absence ? absenceLue(absence) + ' · ' + echeance(absence) : 'Au nom de l’étudiant, pour aujourd’hui ou un jour à venir.' }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <template v-if="!absence">
          <p v-if="form.student" class="flex items-center gap-3 text-body-sm text-ln-gray-900">
            <span><b class="font-semibold">{{ form.student.student_name }}</b> · {{ form.student.student }}</span>
            <button type="button" class="ln-btn-secondary ml-auto" :disabled="busy" @click="form.student = null">Changer</button>
          </p>
          <PeopleSearch v-else id="absence-etudiant" kind="student" label="Étudiant" @pick="form.student = $event" />
          <div class="flex gap-4">
            <div v-for="b in BORNES" :key="b.key" class="flex-1">
              <label :for="'absence-' + b.key" class="text-body-sm font-semibold text-ln-gray-900">{{ b.label }}</label>
              <input :id="'absence-' + b.key" v-model="form[b.key]" type="date" :disabled="busy"
                     class="mt-1 block h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm outline-none focus:border-ln-blue-600" />
            </div>
          </div>
        </template>
        <div>
          <label for="absence-raison" class="text-body-sm font-semibold text-ln-gray-900">Motif</label>
          <textarea id="absence-raison" v-model="form.reason" rows="3" :disabled="busy"
                    class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 px-3 py-2 text-body-sm outline-none focus:border-ln-blue-600"></textarea>
        </div>
        <div>
          <label for="absence-piece" class="text-body-sm font-semibold text-ln-gray-900">Pièce {{ absence ? '' : '(facultative)' }}</label>
          <input id="absence-piece" type="file" accept=".pdf,.jpg,.jpeg,.png" :disabled="busy" class="mt-2 block w-full text-body-sm text-ln-gray-700" @change="form.file = $event.target.files?.[0] || null" />
          <p class="mt-1 text-caption text-ln-gray-600">PDF ou image. Fichier privé : l’étudiant n’en voit que le nom.</p>
        </div>
        <StateBanner v-if="error" variant="error" lead="Dépôt refusé." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-600">{{ manque(form, absence) || 'La demande restera à décider.' }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !!manque(form, absence)" @click="emit('submit', form)">Déposer</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive } from 'vue';
import { StateBanner } from '../../components/index.js';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { absenceLue, echeance, manque } from './justificatif.js';

const props = defineProps({
  absence: { type: Object, default: null }, // une ligne de `pending_absences` ; absente : une absence prévue
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const BORNES = [{ key: 'from_date', label: 'Du' }, { key: 'to_date', label: 'Au' }];
const form = reactive({ student: null, from_date: '', to_date: '', reason: '', file: null, envoyee: null });
const titre = computed(() => (props.absence ? 'Déposer un justificatif' : 'Déclarer une absence prévue'));
</script>

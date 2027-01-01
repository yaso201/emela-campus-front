<template>
  <!-- S1 — MANDAT-39, lot 24 : cocher les groupes que suit un responsable de programme. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6" @keydown.esc="busy || emit('cancel')">
    <div class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-labelledby="perimetre-titre">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 id="perimetre-titre" class="text-[17px] font-semibold text-ln-gray-900">Groupes suivis — {{ responsable.full_name }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-600">{{ responsable.sees_all ? 'Un autre de ses rôles lui montre déjà tous les groupes : ce choix n’y change rien aujourd’hui.' : 'Dans les écrans de présence, cette personne ne verra que les groupes cochés.' }}</p>
      </header>
      <div class="p-5">
        <label for="perimetre-filtre" class="text-body-sm font-semibold text-ln-gray-900">Chercher un groupe</label>
        <input id="perimetre-filtre" ref="filtre" v-model="texte" type="search" autocomplete="off" placeholder="Nom, filière ou année" :disabled="busy"
               class="mb-3 mt-1 block h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
        <ul v-if="vus.length" class="max-h-[360px] divide-y divide-ln-gray-100 overflow-y-auto rounded-sm-ln border border-ln-gray-200" aria-label="Groupes">
          <li v-for="g in vus" :key="g.name">
            <label class="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-ln-gray-50">
              <input v-model="choisis" type="checkbox" :value="g.name" class="mt-1 h-4 w-4" :disabled="busy" />
              <span class="min-w-0">
                <b class="block text-body-sm font-semibold text-ln-gray-900">{{ g.label }}</b>
                <span class="block text-caption text-ln-gray-600">{{ groupeLu(g) }}{{ g.disabled ? ' · groupe fermé' : '' }}</span>
              </span>
            </label>
          </li>
        </ul>
        <p v-else class="text-body-sm text-ln-gray-600" role="status">{{ tous.length ? 'Aucun groupe ne correspond à cette recherche.' : 'Aucun groupe ouvert : créez-les d’abord dans « Groupes ».' }}</p>
        <StateBanner v-if="error" class="mt-4" variant="error" lead="Rien n’a été changé." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption leading-normal text-ln-gray-600" role="status">{{ phraseChangements(change) }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !(change.add.length || change.remove.length)" @click="emit('submit', change)">Enregistrer</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { changements, filtrer, groupeLu, phraseChangements, proposables } from './perimetres.js';

const props = defineProps({
  responsable: { type: Object, required: true }, // une ligne de `list_attendance_scopes().managers`
  ouverts: { type: Array, required: true }, // [{ name, label, program_name, academic_year, disabled }]
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const texte = ref('');
const filtre = ref(null);
const choisis = ref(props.responsable.groups.map((g) => g.name));
const tous = computed(() => proposables(props.responsable, props.ouverts));
const vus = computed(() => filtrer(tous.value, texte.value));
const change = computed(() => changements(props.responsable, choisis.value));
onMounted(() => filtre.value?.focus?.());
</script>

<template>
  <!-- S1 — MANDAT-39, lot 16 : la suite d'une revue de seuil. Les choix et leurs libellés viennent du serveur. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="'Décider — ' + revue.student_name">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ revue.student_name }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-600">{{ revue.decide_note }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div>
          <label for="seuil-suite" class="text-body-sm font-semibold text-ln-gray-900">Suite</label>
          <select id="seuil-suite" v-model="suite" :disabled="busy" class="mt-1 block h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm outline-none focus:border-ln-blue-600">
            <option value="" disabled>Choisir…</option>
            <option v-for="c in choix" :key="c.value" :value="c.value">{{ c.label }}</option>
          </select>
        </div>
        <div>
          <label for="seuil-motif" class="text-body-sm font-semibold text-ln-gray-900">Motif <span class="font-normal text-ln-gray-600">— l’étudiant le lit</span></label>
          <textarea id="seuil-motif" v-model="motif" rows="3" :disabled="busy" class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 px-3 py-2 text-body-sm outline-none focus:border-ln-blue-600"></textarea>
        </div>
        <div>
          <label for="seuil-pv" class="text-body-sm font-semibold text-ln-gray-900">Procès-verbal (facultatif)</label>
          <input id="seuil-pv" type="file" accept=".pdf,.jpg,.jpeg,.png" :disabled="busy" class="mt-2 block w-full text-body-sm text-ln-gray-700" @change="fichier = $event.target.files?.[0] || null" />
        </div>
        <StateBanner v-if="error" variant="error" lead="Décision refusée." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-600">Une revue décidée ne se rouvre pas.</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !suite || !motif.trim()" @click="emit('submit', { suite, motif: motif.trim(), fichier })">Enregistrer la décision</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { StateBanner } from '../../components/index.js';

defineProps({
  revue: { type: Object, required: true },
  choix: { type: Array, required: true },   // [{ value, label }]
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const suite = ref('');
const motif = ref('');
const fichier = ref(null);
</script>

<template>
  <!-- S1 — MANDAT-39 : confirmer une fermeture (compte, enseignant). Le focus et Échap sont tenus par
       `composables/dialogFocus.js` : Échap vaut « Annuler ». -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="alertdialog" aria-modal="true" :aria-label="title">
      <div class="p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ title }}</h3>
        <p class="mt-2 text-body-sm leading-normal text-ln-gray-700">{{ text }}</p>
        <StateBanner v-if="error" class="mt-4" variant="error" lead="L’acte a échoué." :text="error" />
      </div>
      <footer class="flex justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy" @click="emit('confirm')">{{ confirmLabel }}</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { StateBanner } from '../../components/index.js';

defineProps({
  title: { type: String, required: true },
  text: { type: String, required: true },
  confirmLabel: { type: String, required: true },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'confirm']);
</script>

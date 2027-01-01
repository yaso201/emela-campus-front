<template>
  <!-- S2 — MANDAT-41, lot 13 : une décision instruite se retire tant que le jury n'est pas clos : saisie par erreur, ou étudiant parti depuis. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <section class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
             role="dialog" aria-modal="true" aria-label="Retirer la décision">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-h3 text-ln-gray-900">Retirer la décision ?</h3>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ row.student_name || row.student }} : {{ enMots(DECISIONS, row.decision) }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <p v-if="row.decision_blocked" class="text-body-sm leading-relaxed text-ln-gray-900">{{ row.decision_blocked }}</p>
        <p class="text-body-sm leading-relaxed text-ln-gray-700">
          {{ row.departed ? 'Le jury peut ensuite se prononcer sur son semestre, sans changer son statut ; sinon, le procès-verbal nomme l’étudiant sans décision.' : 'L’étudiant redevient « à instruire ».' }}
          Ce qui avait été instruit reste au dossier du jury, avec votre motif.
        </p>
        <div>
          <label for="rd-motif" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Pourquoi <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <textarea id="rd-motif" v-model="motif" rows="3" maxlength="500"
                    class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
        </div>
        <StateBanner v-if="error" variant="error" lead="Décision non retirée." :text="error" />
      </div>
      <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !motif.trim()" @click="emit('submit', motif.trim())">Retirer la décision</button>
      </footer>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { DECISIONS, enMots } from './decisions.js';

defineProps({
  row: { type: Object, required: true },   // la ligne du tableau : `decision`, `decision_blocked`, `departed`
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const motif = ref('');
</script>

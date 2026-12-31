<template>
  <!-- S2 — MANDAT-41, lot 3 (DEC-393) : une épreuve publiée se déplace avec sa séance, et des personnes l'apprennent : l'écran
       montre avant quoi, vers quoi et combien, puis fait confirmer. Le serveur a déjà jugé les conflits. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <section class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
             role="dialog" aria-modal="true" aria-label="Déplacer l’épreuve">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-h3 text-ln-gray-900">Déplacer l’épreuve et sa séance ?</h3>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ titre }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <dl class="grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-body-sm">
          <dt class="text-ln-gray-500">Avant</dt><dd class="text-ln-gray-700 line-through decoration-ln-gray-400">{{ phrase(vu.from) }}</dd>
          <dt class="text-ln-gray-500">Désormais</dt><dd class="font-semibold text-ln-gray-900">{{ phrase(vu.to) }}</dd>
        </dl>
        <p class="text-body-sm leading-relaxed text-ln-gray-700">
          La séance suit au planning.
          <template v-if="vu.recipients">{{ vu.recipients }} {{ vu.recipients > 1 ? 'personnes seront prévenues' : 'personne sera prévenue' }} (étudiants convoqués, enseignant, surveillant), au portail et par courriel.</template>
          <template v-else>Personne ne sera prévenu : la nouvelle date est passée, ou aucun étudiant n’est inscrit.</template>
        </p>
        <label v-if="vu.short_notice" class="flex items-start gap-3 rounded-sm-ln border border-ln-warning px-3 py-2.5 text-body-sm text-ln-gray-900">
          <input v-model="assume" type="checkbox" class="mt-0.5 h-4 w-4 flex-none" data-epreuve="preavis" />
          <span>{{ preavis }} Je confirme ce déplacement.</span>
        </label>
        <StateBanner v-if="error" variant="error" lead="Épreuve non déplacée." :text="error" />
      </div>
      <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || (vu.short_notice && !assume)" @click="emit('submit', assume)">Déplacer et prévenir</button>
      </footer>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { StateBanner } from '../../components/index.js';

const props = defineProps({
  vu: { type: Object, required: true },            // `check_exam_move`
  titre: { type: String, default: '' },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);
const assume = ref(false);
const phrase = (lieu) => String(lieu || '').replace(/^le /, 'Le ');
const preavis = computed(() => {
  const j = props.vu.days_ahead;
  const quand = j < 0 ? 'L’ancienne date est passée' : j === 0 ? 'L’une des deux dates est aujourd’hui' : 'L’une des deux dates est dans ' + j + ' jour' + (j > 1 ? 's' : '');
  return quand + ' : le règlement (Art. 14.1) demande au moins une semaine.';
});
</script>

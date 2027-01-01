<script setup>
// S2 — MANDAT-42, lot 5 — un geste qui demande une raison ou une confirmation, dans l'écran (jamais `window.prompt`).
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  titre: { type: String, required: true },
  phrase: { type: String, default: '' },
  verbe: { type: String, required: true },
  note: { type: Boolean, default: true },
  choix: { type: Array, default: null },   // [{ user, full_name }] : à qui
  danger: { type: Boolean, default: false },
  occupe: { type: Boolean, default: false },
});
const emit = defineEmits(['valider', 'fermer']);

const texte = ref('');
const elu = ref('');
const boite = ref(null);
let avant = null;

const pret = () => (!props.note || texte.value.trim()) && (!props.choix || elu.value);

function fermer() {
  if (!props.occupe) emit('fermer');
}
function valider() {
  if (pret() && !props.occupe) emit('valider', { note: texte.value.trim(), elu: elu.value });
}
function garder(e) {
  if (e.key === 'Escape') { fermer(); return; }
  if (e.key !== 'Tab') return;
  const cibles = [...boite.value.querySelectorAll('textarea, select, button')].filter((x) => !x.disabled);
  const bord = e.shiftKey ? cibles[0] : cibles.at(-1);
  if (document.activeElement === bord) { e.preventDefault(); (e.shiftKey ? cibles.at(-1) : cibles[0]).focus(); }
}

onMounted(async () => {
  avant = document.activeElement;
  await nextTick();
  boite.value?.querySelector('textarea, select, button')?.focus();
});
onBeforeUnmount(() => avant?.focus?.());
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" @keydown="garder">
      <div class="absolute inset-0 bg-ln-gray-900/50" @click="fermer" />
      <form ref="boite" role="dialog" aria-modal="true" aria-labelledby="geste-titre"
        class="relative w-full max-w-lg space-y-4 rounded-md-ln bg-white p-6" @submit.prevent="valider">
        <h2 id="geste-titre" class="text-lg font-semibold text-ln-gray-900">{{ titre }}</h2>
        <p v-if="phrase" class="text-sm text-ln-gray-700">{{ phrase }}</p>
        <template v-if="choix">
          <label v-if="choix.length" class="block">
            <span class="text-sm font-semibold text-ln-gray-900">À qui</span>
            <select v-model="elu" required class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
              <option value="" disabled>Choisir</option>
              <option v-for="c in choix" :key="c.user" :value="c.user">{{ c.full_name || c.user }}</option>
            </select>
          </label>
          <p v-else class="text-sm text-ln-error">Aucun compte ne peut la recevoir : aucun responsable de programme n’est actif.</p>
        </template>
        <label v-if="note" class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Raison</span>
          <textarea v-model="texte" rows="3" required class="mt-2 w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" />
        </label>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" :disabled="occupe" @click="fermer">Annuler</button>
          <button type="submit" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            :class="danger ? 'bg-ln-error' : 'bg-ln-blue-800 hover:bg-ln-blue-900'" :disabled="!pret() || occupe">{{ occupe ? 'En cours…' : verbe }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

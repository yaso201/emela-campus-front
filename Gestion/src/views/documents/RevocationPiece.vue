<template>
  <!-- S1 — MANDAT-40, lot 28 (T4-09) : la pièce émise vaut toujours, ou ne vaut plus et l'écran le dit ; révoquer demande un motif. -->
  <section v-if="piece" class="mt-5 rounded-md-ln border border-ln-gray-200 px-4 py-3" :aria-labelledby="'revocation-titre-' + request.name">
    <template v-if="piece.revoquee">
      <h4 :id="'revocation-titre-' + request.name" class="text-[14px] font-semibold text-ln-gray-900">Pièce révoquée le {{ piece.le }}</h4>
      <p class="mt-1 text-body-sm text-ln-gray-700">{{ piece.motif }}</p>
      <p class="mt-1 text-caption text-ln-gray-600">
        La vérification en ligne ne la reconnaît plus. Pour un document corrigé, l’étudiant dépose une nouvelle demande.
      </p>
    </template>
    <template v-else-if="piece.remplacee">
      <h4 :id="'revocation-titre-' + request.name" class="text-[14px] font-semibold text-ln-gray-900">Pièce remplacée le {{ piece.le }}</h4>
      <p class="mt-1 text-body-sm text-ln-gray-700">{{ piece.motif }}</p>
      <p class="mt-1 text-caption text-ln-gray-600">L’étudiant trouve la version qui vaut dans « Mes documents ».</p>
    </template>
    <template v-else>
      <h4 :id="'revocation-titre-' + request.name" class="text-[14px] font-semibold text-ln-gray-900">Pièce émise par erreur</h4>
      <div v-if="!ouvert" class="mt-2 flex flex-wrap items-center gap-3">
        <p class="min-w-0 flex-1 text-body-sm text-ln-gray-700">Une pièce émise ne s’efface pas : elle se révoque, avec un motif.</p>
        <button type="button" class="ln-btn-secondary" @click="ouvert = true">Révoquer cette pièce…</button>
      </div>
      <form v-else class="mt-2" @submit.prevent="revoquer">
        <label :for="'revocation-motif-' + request.name" class="text-body-sm font-semibold text-ln-gray-900">Motif de la révocation</label>
        <textarea :id="'revocation-motif-' + request.name" v-model="motif" rows="3" :disabled="busy" :aria-describedby="'revocation-effet-' + request.name"
                  class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
        <p :id="'revocation-effet-' + request.name" class="mt-1 text-caption text-ln-gray-600">
          La pièce {{ numero }} ne vaudra plus, et cela ne se défait pas. L’étudiant lit la révocation dans son espace.
        </p>
        <StateBanner v-if="refus" class="mt-3" variant="error" lead="Révocation refusée." :text="refus" />
        <div class="mt-3 flex flex-wrap justify-end gap-2">
          <button type="button" class="ln-btn-secondary" :disabled="busy" @click="fermer">Annuler</button>
          <button type="submit" class="ln-btn-danger" :disabled="busy || !motif.trim()">{{ busy ? 'Envoi…' : 'Révoquer la pièce' }}</button>
        </div>
      </form>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { revokeDocument } from '../../api/documents.js';
import { lirePiece } from './revocation.js';

const props = defineProps({
  request: { type: Object, required: true }, // une ligne de `list_document_requests`
  relire: { type: Function, required: true },
  ouverte: { type: Boolean, default: false }, // la saisie est déjà demandée (la fenêtre des documents d'un étudiant)
});
const emit = defineEmits(['fait', 'fermer']);
const { busy, jouer } = useActe();
const ouvert = ref(props.ouverte);
const motif = ref('');
const refus = ref('');
const piece = computed(() => lirePiece(props.request));
const numero = computed(() => props.request.document_number || props.request.issued_document); // S2 — MANDAT-41 : le numéro imprimé, pas le code interne

function fermer() { ouvert.value = false; motif.value = ''; refus.value = ''; emit('fermer'); }
async function revoquer() {
  if (!motif.value.trim()) return;
  refus.value = '';
  const { document_uuid, student_name } = props.request;
  const laquelle = numero.value;
  try {
    await jouer(async () => {
      await revokeDocument({ document_uuid, reason: motif.value.trim() });
      emit('fait', `Pièce ${laquelle} de ${student_name} révoquée.`);
      fermer();
    }, props.relire);
  } catch (err) { refus.value = err.message || 'La pièce vaut toujours.'; }
}
// Une autre demande choisie : le motif commencé n'est pas pour elle.
watch(() => props.request.name, fermer);
</script>

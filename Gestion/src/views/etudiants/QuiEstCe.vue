<template>
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated" role="dialog" aria-modal="true" aria-labelledby="qui-titre">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 id="qui-titre" class="text-[17px] font-semibold text-ln-gray-900">{{ nom }} : est-ce l’une de ces personnes ?</h3>
        <p class="mt-1 text-body-sm text-ln-gray-600">Rien n’est encore créé.</p>
      </header>
      <ul class="divide-y divide-ln-gray-200 px-5">
        <li v-for="p in proches" :key="p.person" class="flex flex-wrap items-center justify-between gap-3 py-3">
          <div class="min-w-0 flex-1 basis-[220px]">
            <p class="text-body-sm font-semibold text-ln-gray-900">{{ p.name }}</p>
            <p class="text-caption text-ln-gray-600">{{ connue(p) }}</p>
          </div>
          <button v-if="choisissable(p)" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'C’est cette personne : ' + p.name" @click="emit('choisir', { person: p.person })">C’est cette personne</button>
          <p v-else class="text-caption text-ln-gray-600">Déjà étudiant : passez par « Inscriptions ».</p>
        </li>
      </ul>
      <div class="px-5"><StateBanner v-if="error" variant="error" lead="Création refusée." :text="error" /></div>
      <footer class="flex flex-wrap items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-600">{{ autrePossible(proches) ? '' : 'Quelqu’un d’autre ? Donnez-lui une adresse à lui.' }}</p>
        <button type="button" class="ln-btn-secondary" data-dialog-cancel :disabled="busy" @click="emit('revenir')">Revenir à la saisie</button>
        <button v-if="autrePossible(proches)" type="button" class="ln-btn-primary" :disabled="busy" @click="emit('choisir', { distinct: 1 })">C’est quelqu’un d’autre</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 7 — avant de créer : les personnes connues qui ressemblent. La scolarité tranche, jamais le serveur seul. */
import { StateBanner } from '../../components/index.js';
import { autrePossible, choisissable, connue } from './horsAdmission.js';

defineProps({ nom: { type: String, required: true }, proches: { type: Array, required: true }, error: { type: String, default: '' }, busy: { type: Boolean, default: false } });
const emit = defineEmits(['choisir', 'revenir']);
</script>

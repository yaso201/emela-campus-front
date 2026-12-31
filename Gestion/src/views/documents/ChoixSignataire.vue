<template>
  <!-- S2 — MANDAT-41, lot 4 (DEC-395) : qui signe la pièce qu'on émet. Celui par défaut est déjà choisi. -->
  <fieldset class="rounded-md-ln border border-ln-gray-200 bg-white px-4 pb-4 pt-2">
    <legend class="px-1 text-caption font-semibold text-ln-gray-700">Qui signe</legend>
    <p v-if="erreur" class="flex flex-wrap items-center gap-3 text-body-sm text-ln-gray-700" role="alert">
      {{ erreur }} <button type="button" class="ln-btn-secondary" @click="lire">Réessayer</button>
    </p>
    <p v-else-if="!options" class="text-body-sm text-ln-gray-500" role="status">Lecture des signataires…</p>
    <p v-else-if="!options.issuable" class="text-body-sm text-ln-gray-700" role="status">{{ options.blocked_reason }}</p>
    <template v-else>
      <p v-if="!personne" class="text-body-sm text-ln-gray-700">
        Aucun signataire n’est inscrit pour cette pièce.
        {{ options.specimen ? 'Le spécimen sortira sans nom.' : 'Le Directeur l’inscrit dans sa page « Signataires » ; l’émission attend.' }}
      </p>
      <div v-else class="grid gap-3 sm:grid-cols-2">
        <div :class="delegation ? '' : 'sm:col-span-2'">
          <label :for="id + '-qui'" class="text-caption text-ln-gray-600">Signataire</label>
          <select :id="id + '-qui'" v-model="valeur" :disabled="busy" class="mt-1 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900">
            <option value="" disabled>Choisir…</option>
            <option v-for="s in options.signatories" :key="s.name" :value="'t:' + s.name">{{ s.person_name }}, {{ enMinuscule(s.quality) }}</option>
            <optgroup v-if="options.delegates.length && options.on_behalf_of.length" label="Par délégation">
              <option v-for="s in options.delegates" :key="s.name" :value="'d:' + s.name">{{ s.person_name }}, {{ enMinuscule(s.quality) }}</option>
            </optgroup>
          </select>
        </div>
        <div v-if="delegation">
          <label :for="id + '-pour'" class="text-caption text-ln-gray-600">Au nom de</label>
          <select :id="id + '-pour'" v-model="pour" :disabled="busy" class="mt-1 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900">
            <option value="" disabled>Choisir…</option>
            <option v-for="s in titulaires" :key="s.name" :value="s.name">{{ s.quality }}</option>
          </select>
        </div>
        <p v-if="lu.dit" class="text-caption text-ln-gray-600 sm:col-span-2" aria-live="polite">Sur la pièce : « {{ lu.dit }} ».</p>
      </div>
      <p v-if="options.specimen" class="mt-3 text-caption text-[var(--ln-warning-ink)]">
        La forme de cette pièce attend la validation de la direction : elle sort barrée « SPÉCIMEN », sans valeur.
      </p>
    </template>
  </fieldset>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { getIssuanceOptions } from '../../api/documents.js';
import { auNomDe, choixParDefaut, enMinuscule, lireChoix, sansPersonne } from './signataires.js';

const props = defineProps({ documentType: { type: String, required: true }, id: { type: String, default: 'signataire' }, busy: { type: Boolean, default: false } });
const emit = defineEmits(['choix']);
const options = ref(null);
const erreur = ref('');
const valeur = ref('');
const pour = ref('');
let tour = 0;

const personne = computed(() => !sansPersonne(options.value));
const delegation = computed(() => valeur.value[0] === 'd');
const titulaires = computed(() => auNomDe(options.value, valeur.value));
const lu = computed(() => (options.value ? lireChoix(options.value, valeur.value, pour.value) : { pret: false, signatory: null, on_behalf_of: null, dit: '' }));

async function lire() {
  const moi = ++tour;
  options.value = null; erreur.value = ''; valeur.value = ''; pour.value = '';
  try {
    const o = await getIssuanceOptions({ document_type: props.documentType });
    if (moi === tour) { options.value = o; valeur.value = choixParDefaut(o); }
  } catch (err) {
    if (moi === tour) erreur.value = 'Les signataires ne se lisent pas : ' + (err.message || 'réessayez.');
  }
}
watch(delegation, (oui) => { pour.value = oui && titulaires.value.length === 1 ? titulaires.value[0].name : ''; });
watch(lu, (c) => emit('choix', c), { immediate: true });
watch(() => props.documentType, lire);
onMounted(lire);
</script>

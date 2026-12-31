<template>
  <!-- S2 — MANDAT-41, lot 5 (DEC-392) : le président confie CE jury à un représentant, ou reprend la main. -->
  <form ref="cadre" tabindex="-1" class="rounded-md-ln border border-ln-blue-900 p-4 outline-none" data-jury="representant" @submit.prevent="enregistrer(personne, qualite)">
    <h4 class="text-[14px] font-semibold text-ln-gray-900">Désigner un représentant</h4>
    <p class="mt-1 text-caption leading-relaxed text-ln-gray-600">
      {{ kind === 'graduation' ? 'Il pourra prononcer les décisions de ce jury, attribuer ses félicitations et signer son procès-verbal' : 'Il pourra clore ce jury et signer son procès-verbal' }}
      à votre place, par délégation. Il n'a aucun droit sur les autres jurys.</p>
    <BlockState v-if="etat !== 'ready'" class="mt-3" :state="etat === 'denied' ? 'error' : etat" title="Personne à désigner"
                :message="etat === 'empty' ? 'Aucun directeur des études ni membre de la direction n’a de compte actif.' : 'La liste n’a pas pu être lue. Réessayez.'" :rows="2" :row-height="40" @retry="lire" />
    <template v-else>
      <label for="jury-representant" class="mt-3 block text-caption font-semibold text-ln-gray-700">Représentant</label>
      <select id="jury-representant" v-model="personne" class="mt-1 h-10 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm" @change="reprendreLaQualite">
        <option value="">— Choisir —</option>
        <option v-for="p in gens" :key="p.user" :value="p.user">{{ p.person }} · {{ p.quality }}</option>
      </select>
      <template v-if="personne">
        <label for="jury-qualite" class="mt-3 block text-caption font-semibold text-ln-gray-700">Sa qualité, telle qu'elle s'imprime</label>
        <input id="jury-qualite" v-model="qualite" type="text" maxlength="140" class="mt-1 h-10 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm" />
        <p class="mt-1 text-caption text-ln-gray-500">Sur le procès-verbal : « Pour le Directeur, président du jury, et par délégation, {{ qualite || '…' }}, représentant désigné pour ce jury ».</p>
      </template>
    </template>
    <p v-if="erreur" class="mt-3 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
    <div class="mt-4 flex flex-wrap justify-end gap-2">
      <button v-if="actuel" type="button" class="ln-btn-secondary mr-auto" :disabled="occupe" @click="enregistrer('', '')">Reprendre la présidence</button>
      <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="emit('fermer')">Annuler</button>
      <button type="submit" class="ln-btn-primary" :disabled="!personne || !qualite.trim() || occupe">Désigner</button>
    </div>
  </form>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import BlockState from '../internal/BlockState.vue';
import { useResource } from '../../composables/useResource.js';
import { designateRepresentative, getJuryOptions } from '../../api/jury.js';

/** Props : `kind`, `name`, `program` — le jury ; `president` — son compte ; `actuel` — le représentant d'aujourd'hui `{ user, quality }`. */
const props = defineProps({
  kind: { type: String, required: true },
  name: { type: String, required: true },
  program: { type: String, required: true },
  president: { type: String, default: '' },
  actuel: { type: Object, default: null },
});
/** Événements : `fermer` ; `fait(phrase)` — la désignation est enregistrée. */
const emit = defineEmits(['fermer', 'fait']);
const res = useResource(getJuryOptions, { isEmpty: (d) => !(d?.representatives || []).some((p) => p.user !== props.president), localDenial: true });
const etat = res.state;
const gens = computed(() => (res.data.value?.representatives || []).filter((p) => p.user !== props.president));
const personne = ref(props.actuel?.user || '');
const qualite = ref(props.actuel?.quality || '');
const erreur = ref('');
const occupe = ref(false);
function reprendreLaQualite() { qualite.value = gens.value.find((p) => p.user === personne.value)?.quality || ''; }
async function enregistrer(representative, quality) {
  if (occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  try {
    const r = await designateRepresentative({ kind: props.kind, name: props.name, representative, quality: quality.trim() });
    emit('fait', r.representative ? r.representative_name + ' représente le président pour ce jury.' : 'Le président reprend ce jury.');
  } catch (e) {
    erreur.value = e.message || 'La désignation n’a pas été enregistrée.';
  } finally {
    occupe.value = false;
  }
}
const lire = () => res.load({ kind: props.kind, program: props.program });
const cadre = ref(null);
onMounted(() => { lire(); cadre.value?.focus?.(); });
</script>

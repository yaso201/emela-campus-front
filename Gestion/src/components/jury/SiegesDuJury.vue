<template>
  <!-- S2 — MANDAT-41, lot 5 (DEC-392) : les sièges du jury, chacun avec les personnes qui peuvent l'occuper. Rien ne se tape. -->
  <fieldset data-jury="sieges">
    <legend class="text-body-sm font-semibold text-ln-gray-900">Composition du jury{{ article ? ' (' + article + ')' : '' }}</legend>
    <p v-if="!program" class="mt-2 text-caption text-ln-gray-500">Choisissez d'abord la filière : ses responsables en dépendent.</p>
    <BlockState v-else-if="etat !== 'ready'" class="mt-2" :state="etat === 'denied' ? 'error' : etat" title="Sièges illisibles"
                :message="erreurLecture || 'Les personnes qui peuvent siéger n’ont pas pu être lues. Réessayez.'" :rows="4" :row-height="40" @retry="lire" />
    <template v-else>
      <div v-for="(r, i) in rangs" :key="i" class="mt-3">
        <label :for="id + '-siege-' + i" class="block text-caption font-semibold text-ln-gray-700">
          {{ r.seat }}{{ siege(sieges, r.seat).required ? ' — obligatoire' : '' }}</label>
        <div class="mt-1 flex items-center gap-2">
          <select :id="id + '-siege-' + i" :value="r.user" class="h-10 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm text-ln-gray-900"
                  @change="choisir(i, $event.target.value)">
            <option value="">— Choisir —</option>
            <option v-for="p in personnes(r)" :key="p.user" :value="p.user" :disabled="prisAilleurs(rangs, i, p.user)">
              {{ p.person }}{{ prisAilleurs(rangs, i, p.user) ? ' — siège déjà' : '' }}</option>
          </select>
          <button v-if="retirable(sieges, rangs, i)" type="button" class="flex-shrink-0 text-caption font-semibold text-ln-blue-600" @click="poser(rangs.filter((_, j) => j !== i))">Retirer</button>
        </div>
        <p v-if="!siege(sieges, r.seat).people.length" class="mt-1 text-caption text-[var(--ln-warning-ink)]">{{ personne(r.seat) }}</p>
      </div>
      <div class="mt-3 flex flex-wrap gap-4">
        <button v-for="s in sieges.filter((x) => !x.single)" :key="s.seat" type="button" class="text-caption font-semibold text-ln-blue-600"
                @click="poser([...rangs, { seat: s.seat, user: '' }])">Ajouter : {{ s.seat.toLowerCase() }}</button>
      </div>
    </template>
  </fieldset>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue';
import BlockState from '../internal/BlockState.vue';
import { useResource } from '../../composables/useResource.js';
import { getJuryOptions } from '../../api/jury.js';
import { manqueAuJury, prisAilleurs, rangsDeDepart, retirable, siege } from './sieges.js';

/** Props : `kind` — « deliberation » ou « graduation » ; `program` — la filière ; `membres` — le jury d'aujourd'hui `[{ seat, user }]`. */
const props = defineProps({
  kind: { type: String, required: true },
  program: { type: String, default: '' },
  membres: { type: Array, default: () => [] },   // [{ seat, user, person }]
  rangs: { type: Array, default: () => [] },     // [{ seat, user }] — v-model:rangs
  id: { type: String, default: 'jury' },
});
/** Événements : `update:rangs` ; `manque(phrase)` — vide quand chaque siège est pourvu ; `options` — la lecture du serveur. */
const emit = defineEmits(['update:rangs', 'manque', 'options']);
const res = useResource(getJuryOptions, { isEmpty: (d) => !d?.seats?.length, localDenial: true });
const etat = res.state;
const sieges = computed(() => res.data.value?.seats || []);
const article = computed(() => res.data.value?.article || '');
const erreurLecture = computed(() => res.error.value?.message || '');
// Un membre dont le rôle a changé depuis garde son siège : il reste nommé dans sa liste.
const personnes = (r) => {
  const gens = siege(sieges.value, r.seat).people;
  const tenu = props.membres.find((m) => m.user === r.user && m.seat === r.seat);
  return tenu && !gens.some((p) => p.user === tenu.user) ? [{ user: tenu.user, person: tenu.person || tenu.user }, ...gens] : gens;
};
const personne = (nom) => (nom === 'Responsable de formation' ? 'Aucun responsable de formation ne suit cette filière. L’administrateur du système règle ses filières.'
  : 'Aucun compte actif ne porte ce rôle. L’administrateur du système le donne.');
function poser(rangs) { emit('update:rangs', rangs); emit('manque', manqueAuJury(sieges.value, rangs)); }
const choisir = (i, user) => poser(props.rangs.map((r, j) => (j === i ? { ...r, user } : r)));
async function lire() {
  emit('manque', props.program ? 'Les sièges se lisent encore.' : 'Choisissez d’abord la filière.');   // la composition d'avant ne part pas pendant la lecture
  if (!props.program) return emit('update:rangs', []);
  await res.load({ kind: props.kind, program: props.program });
  emit('options', res.data.value || null);
  return poser(rangsDeDepart(sieges.value, props.membres));
}
onMounted(lire);
watch(() => props.program, lire);
</script>

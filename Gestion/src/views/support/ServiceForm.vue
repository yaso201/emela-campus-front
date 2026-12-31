<template>
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-4 sm:p-6">
    <form class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated" role="dialog" aria-modal="true" :aria-label="titre" novalidate
          @submit.prevent="emit('submit', valeursDe(f))">
      <header class="border-b border-ln-gray-200 p-5"><h3 class="text-[17px] font-semibold text-ln-gray-900">{{ titre }}</h3></header>
      <div class="flex flex-col gap-4 p-5">
        <div>
          <label for="as-nom" class="text-body-sm font-semibold text-ln-gray-900">Nom du service</label>
          <input id="as-nom" v-model="f.label" type="text" maxlength="80" autocomplete="off" required :class="champ" />
        </div>
        <div>
          <label for="as-dit" class="text-body-sm font-semibold text-ln-gray-900">Ce qu’on y demande</label>
          <textarea id="as-dit" v-model="f.description" rows="2" maxlength="300" required aria-describedby="as-dit-aide" :class="champ" class="!h-auto py-2" />
          <p id="as-dit-aide" class="mt-1 text-caption text-ln-gray-600">L’étudiant lit cette phrase pour choisir le bon service.</p>
        </div>
        <fieldset>
          <legend class="text-body-sm font-semibold text-ln-gray-900">Qui répond</legend>
          <label v-for="r in f.roles" :key="r.value" class="flex min-h-[44px] items-center gap-3 text-body-sm text-ln-gray-900">
            <input v-model="r.choisi" type="checkbox" class="h-4 w-4 accent-ln-blue-800" /> {{ r.label }}
            <span class="text-caption" :class="r.people ? 'text-ln-gray-600' : 'text-ln-error'">{{ r.people ? r.people + (r.people > 1 ? ' comptes' : ' compte') : 'aucun compte' }}</span>
          </label>
        </fieldset>
        <fieldset>
          <legend class="text-body-sm font-semibold text-ln-gray-900">Qui peut écrire</legend>
          <div class="flex flex-wrap gap-x-6">
            <label v-for="a in f.audience" :key="a.value" class="flex min-h-[44px] items-center gap-3 text-body-sm text-ln-gray-900">
              <input v-model="a.choisi" type="checkbox" class="h-4 w-4 accent-ln-blue-800" :disabled="tous && a.value !== TOUS" /> {{ a.label }}
            </label>
          </div>
        </fieldset>
        <div>
          <label for="as-delai" class="text-body-sm font-semibold text-ln-gray-900">Délai de réponse annoncé</label>
          <select id="as-delai" v-model="f.response_sla_hours" aria-describedby="as-delai-aide" :class="champ">
            <option v-for="[h, l] in delais" :key="h" :value="h">{{ l }}</option>
          </select>
          <p id="as-delai-aide" class="mt-1 text-caption text-ln-gray-600">Passé ce délai, la demande se dit en retard dans « Support ».</p>
        </div>
        <label class="flex min-h-[44px] items-center gap-3 text-body-sm font-semibold text-ln-gray-900">
          <input v-model="f.is_active" type="checkbox" class="h-4 w-4 accent-ln-blue-800" /> Proposé dans l’espace
        </label>
        <StateBanner v-if="averti" variant="warning" lead="À savoir." :text="averti" />
        <StateBanner v-if="error" variant="error" lead="Refusé." :text="error" />
      </div>
      <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="busy || !complet(f)">{{ busy ? 'Envoi…' : service ? 'Enregistrer' : 'Ajouter' }}</button>
      </footer>
    </form>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 7 (D27) : la fiche d'un service du support. */
import { computed, reactive } from 'vue';
import { StateBanner } from '../../components/index.js';
import { TOUS, avertissement, complet, delaisPour, saisieDe, valeursDe } from './annuaire.js';

const props = defineProps({ lu: { type: Object, required: true }, service: { type: Object, default: null }, busy: { type: Boolean, default: false }, error: { type: String, default: '' } });
const emit = defineEmits(['cancel', 'submit']);
const champ = 'mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600';
const f = reactive(saisieDe(props.lu, props.service));
const titre = computed(() => (props.service ? 'Régler : ' + props.service.label : 'Ajouter un service'));
const delais = delaisPour(f.response_sla_hours);
const tous = computed(() => f.audience.some((a) => a.value === TOUS && a.choisi)); // « Tout le monde » comprend les autres
const averti = computed(() => avertissement(props.lu, f, props.service));
</script>

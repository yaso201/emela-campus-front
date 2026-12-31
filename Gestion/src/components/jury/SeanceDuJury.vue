<template>
  <!-- S2 — MANDAT-41, lot 5 (DEC-392) : qui siégeait, quand et où. Le procès-verbal imprime ces lignes telles quelles. -->
  <div data-jury="seance">
    <div class="flex items-baseline justify-between gap-3">
      <p class="text-body-sm font-semibold text-ln-gray-900">Présences — obligatoires</p>
      <button type="button" class="text-caption font-semibold text-ln-blue-600" @click="tous">Tous présents</button>
    </div>
    <fieldset v-for="m in membres" :key="m.user" class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ln-gray-100 pb-2">
      <legend class="sr-only">{{ m.person }}, {{ m.seat }}</legend>
      <span class="min-w-[220px] flex-1 text-body-sm text-ln-gray-900">{{ m.person }}<span class="block text-caption text-ln-gray-500">{{ m.seat }}</span></span>
      <label v-for="p in PRESENCES" :key="p" class="flex items-center gap-1.5 text-caption text-ln-gray-700">
        <input v-model="v.presences[m.user]" type="radio" :name="'presence-' + m.user" :value="p" class="accent-ln-blue-900" /> {{ p }}</label>
    </fieldset>
    <!-- Le jury de diplôme n'a pas de date à donner : c'est celle des décisions. -->
    <label v-if="v.jour !== undefined" class="mt-4 block text-caption font-semibold text-ln-gray-700">Date de la séance
      <input v-model="v.jour" type="date" :max="aujourdhui()" class="mt-1 block h-10 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm font-normal sm:w-1/3" /></label>
    <div class="mt-4 grid gap-3 sm:grid-cols-3">
      <label class="text-caption font-semibold text-ln-gray-700">Séance ouverte à
        <input v-model="v.debut" type="time" class="mt-1 block h-10 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm font-normal" /></label>
      <label class="text-caption font-semibold text-ln-gray-700">Séance levée à
        <input v-model="v.fin" type="time" class="mt-1 block h-10 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm font-normal" /></label>
      <label class="text-caption font-semibold text-ln-gray-700">Lieu
        <input v-model="v.lieu" type="text" maxlength="140" class="mt-1 block h-10 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm font-normal" /></label>
    </div>
    <label class="mt-3 block text-caption font-semibold text-ln-gray-700">Observations du jury
      <textarea v-model="v.observations" rows="2" class="mt-1 block w-full rounded-sm-ln border border-ln-gray-300 p-2 text-body-sm font-normal" /></label>
  </div>
</template>

<script setup>
import { aujourdhui } from '../../views/planning/semaine.js';
import { PRESENCES } from './sieges.js';

/** Props : `membres` — `[{ user, person, seat }]` ; `v` — la séance (`seanceVierge`), modifiée ici. */
const props = defineProps({
  membres: { type: Array, required: true },   // [{ user, person, seat }]
  v: { type: Object, required: true },
});
function tous() { for (const m of props.membres) props.v.presences[m.user] = PRESENCES[0]; }
</script>

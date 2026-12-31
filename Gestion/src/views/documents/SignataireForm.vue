<template>
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-4 sm:p-6">
    <form class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated" role="dialog" aria-modal="true" :aria-label="titre"
          novalidate @submit.prevent="emit('submit', valeursDe(f))">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ titre }}</h3>
        <p v-if="signataire?.signed" class="mt-1 text-body-sm text-ln-gray-600">
          {{ pluriel(signataire.signed, 'pièce déjà signée garde', 'pièces déjà signées gardent') }} le nom et la qualité imprimés.
        </p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div>
          <label for="sg-nom" class="text-body-sm font-semibold text-ln-gray-900">Prénom et nom</label>
          <input id="sg-nom" v-model="f.person_name" type="text" autocomplete="off" required :class="champ" />
        </div>
        <div>
          <label for="sg-qualite" class="text-body-sm font-semibold text-ln-gray-900">Qualité, avec son article</label>
          <input id="sg-qualite" v-model="f.quality" type="text" autocomplete="off" required placeholder="Ex. La Directrice des études" aria-describedby="sg-qualite-dit" :class="champ" />
          <p id="sg-qualite-dit" class="mt-1 text-caption text-ln-gray-500">Elle s’imprime ainsi au-dessus de la signature.</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="sg-debut" class="text-body-sm font-semibold text-ln-gray-900">Signe à partir du</label>
            <input id="sg-debut" v-model="f.valid_from" type="date" required :class="champ" />
          </div>
          <div>
            <label for="sg-fin" class="text-body-sm font-semibold text-ln-gray-900">Jusqu’au (facultatif)</label>
            <input id="sg-fin" v-model="f.valid_until" type="date" :min="f.valid_from" aria-describedby="sg-fin-dit" :class="champ" />
            <p id="sg-fin-dit" class="mt-1 text-caption text-ln-gray-500">Un départ ou une absence : mettez la fin ici.</p>
          </div>
        </div>
        <div>
          <h4 id="sg-pieces" class="text-body-sm font-semibold text-ln-gray-900">Pièces signées</h4>
          <table class="mt-2 w-full border-collapse text-body-sm" aria-labelledby="sg-pieces">
            <thead>
              <tr class="border-b border-ln-gray-200 text-caption text-ln-gray-600">
                <th scope="col" class="py-2 text-left font-semibold">Pièce</th>
                <th scope="col" class="w-16 py-2 font-semibold">Signe</th>
                <th scope="col" class="w-24 py-2 font-semibold">Par défaut</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in f.pieces" :key="p.value" class="border-b border-ln-gray-100">
                <th scope="row" class="py-1 pr-2 text-left font-normal text-ln-gray-900">{{ p.label }}</th>
                <td class="text-center">
                  <label class="inline-flex h-11 w-11 items-center justify-center">
                    <input v-model="p.signe" type="checkbox" class="h-4 w-4 accent-ln-blue-800" :aria-label="'Signe : ' + p.label" @change="p.defaut = p.defaut && p.signe" />
                  </label>
                </td>
                <td class="text-center">
                  <label class="inline-flex h-11 w-11 items-center justify-center">
                    <input v-model="p.defaut" type="checkbox" class="h-4 w-4 accent-ln-blue-800" :aria-label="'Par défaut : ' + p.label" @change="p.signe = p.signe || p.defaut" />
                  </label>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div>
          <label class="flex min-h-[44px] items-center gap-3 text-body-sm font-semibold text-ln-gray-900">
            <input v-model="f.can_sign_by_delegation" type="checkbox" class="h-4 w-4 accent-ln-blue-800" aria-describedby="sg-delegation-dit" /> Peut signer par délégation
          </label>
          <p id="sg-delegation-dit" class="text-caption text-ln-gray-500">
            Au nom d’un autre signataire, absent ou parti : « Pour le Directeur et par délégation, le Directeur des études ».
          </p>
        </div>
        <StateBanner v-if="error" variant="error" lead="Refusé." :text="error" />
      </div>
      <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="busy || !complet">{{ busy ? 'Envoi…' : signataire ? 'Enregistrer' : 'Inscrire' }}</button>
      </footer>
    </form>
  </div>
</template>

<script setup>
import { computed, reactive } from 'vue';
import { StateBanner } from '../../components/index.js';
import { pluriel, saisieDe, valeursDe } from './signataires.js';

const props = defineProps({ types: { type: Array, required: true }, signataire: { type: Object, default: null }, jour: { type: String, required: true },
  busy: { type: Boolean, default: false }, error: { type: String, default: '' } });
const emit = defineEmits(['cancel', 'submit']);
const champ = 'mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600';
const f = reactive(saisieDe(props.types, props.signataire, props.jour));
const titre = computed(() => (props.signataire ? 'Modifier : ' + props.signataire.person_name : 'Inscrire un signataire'));
const complet = computed(() => f.person_name.trim() && f.quality.trim() && f.valid_from && (f.can_sign_by_delegation || f.pieces.some((p) => p.signe)));
</script>

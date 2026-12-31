<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Fiches à relier</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Fiches à relier</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Une identité, un compte et une fiche d’employé saisis séparément, à la même adresse. S’il s’agit de la même personne, reliez-les.</p>
    </header>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="96" title="La liste ne se lit pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <template v-else>
      <div role="status" aria-live="polite">
        <StateBanner v-if="message" :variant="message.variant" :lead="message.lead" :text="message.text" />
      </div>
      <StateBanner v-if="!message" v-bind="bilan(data.items)" />
      <p v-if="data.truncated" class="mb-3 text-body-sm text-ln-gray-600">Les cent premières adresses sont montrées ; les suivantes viendront à mesure.</p>

      <section v-for="g in groupes" :key="g.cle" class="mb-8" :aria-labelledby="'relier-' + g.cle">
        <h2 :id="'relier-' + g.cle" class="text-[15px] font-semibold text-ln-gray-900">{{ g.titre }} · {{ g.items.length }}</h2>
        <ul class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="x in g.items" :key="x.email" class="px-4 py-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="min-w-0 break-words text-body-sm font-semibold text-ln-gray-900">{{ x.email }}</p>
              <button v-if="!x.refusal" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'C’est la même personne : ' + x.email" @click="ouvrir(x)">C’est la même personne…</button>
            </div>
            <dl class="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-[120px_1fr]">
              <template v-for="f in x.records" :key="f.type + f.ref">
                <dt class="text-caption text-ln-gray-500">{{ f.type_label }}</dt>
                <dd class="min-w-0 break-words text-body-sm text-ln-gray-900">{{ f.label }} <span class="text-caption text-ln-gray-600">{{ ditFiche(f) }}</span></dd>
              </template>
            </dl>
            <p v-if="x.refusal" class="mt-2 text-body-sm text-ln-gray-700">{{ x.refusal }}</p>
          </li>
        </ul>
      </section>
    </template>

    <CharpenteForm v-if="choisie" name="meme-personne" title="C’est la même personne" :subtitle="choisie.records.map((f) => f.type_label + ' : ' + f.label).join(' · ')"
                   :fields="champMotif" confirm-label="Relier les fiches" refusal-lead="Rien n’est relié." :error="erreur" :busy="busy"
                   :footnote="consequence(choisie)" @cancel="choisie = null" @submit="relier" />
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 7 (DEC-394, Q-39-8) — la clé `grant_role` est la garde des deux points d'entrée. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { bilan, bloquees, champMotif, consequence, ditFiche, ditRelie, reliables } from './memePersonne.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { linkSamePerson, listRecordsToLink } from '../../api/accounts.js';

const { state, data, error, load } = useResource(listRecordsToLink, { isEmpty: () => false });
const { busy, jouer } = useActe();
const choisie = ref(null);
const erreur = ref('');
const message = ref(null);
const groupes = computed(() => [
  { cle: 'reliables', titre: 'À confirmer', items: reliables(data.value.items) },
  { cle: 'bloquees', titre: 'À corriger d’abord', items: bloquees(data.value.items) },
].filter((g) => g.items.length));

function ouvrir(x) { message.value = null; erreur.value = ''; choisie.value = x; }
async function relier({ reason }) {
  erreur.value = '';
  const { email, seen } = choisie.value;
  try {
    await jouer(async () => {
      const lu = await linkSamePerson({ email, seen, reason });
      choisie.value = null;
      message.value = ditRelie(lu);
    }, load);
  } catch (e) { erreur.value = e.message || 'La demande n’a pas abouti.'; }
}
onMounted(load);
</script>

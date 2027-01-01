<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Services du portail</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Services du portail</h1>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Les tuiles que l’école ajoute à l’accueil des étudiants et des enseignants.</p>
      </div>
      <button type="button" class="ln-btn-primary" :disabled="state !== 'ready' || busy" @click="ouvrir({})">+ Ajouter un service</button>
    </header>

    <div role="status" aria-live="polite">
      <StateBanner v-if="message" :variant="message.variant" :lead="message.lead" :text="message.text" />
    </div>
    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="64" title="La liste ne se lit pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <template v-else>
      <p v-if="!data.items.length" class="text-body-sm text-ln-gray-700">Aucun service : l’accueil ne montre que les pages de l’espace.</p>
      <section v-for="g in groupes(data.items)" :key="g.cle" class="mb-8" :aria-labelledby="'services-' + g.cle">
        <h2 :id="'services-' + g.cle" class="text-[15px] font-semibold text-ln-gray-900">{{ g.titre }} · {{ g.items.length }}</h2>
        <ul class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="x in g.items" :key="x.name" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div class="min-w-0 flex-1 basis-[280px]">
              <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ x.service_name }}</b> · {{ pourQui(x, data.audiences) }}</p>
              <p class="break-words text-caption text-ln-gray-600">{{ x.target_url }}</p>
              <p v-if="x.description" class="break-words text-caption text-ln-gray-600">{{ x.description }}</p>
            </div>
            <p v-if="x.managed" class="text-caption text-ln-gray-600">Posé par l’installation</p>
            <div v-else class="flex flex-wrap gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Modifier : ' + x.service_name" @click="ouvrir(x)">Modifier</button>
              <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="(x.is_active ? 'Retirer : ' : 'Remettre : ') + x.service_name" @click="basculer(x)">{{ x.is_active ? 'Retirer' : 'Remettre' }}</button>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <CharpenteForm v-if="choisi" name="service-portail" :title="choisi.name ? 'Modifier un service' : 'Ajouter un service'" :fields="champs(data, choisi)"
                   :modification="Boolean(choisi.name)" confirm-label="Enregistrer" refusal-lead="Rien n’est enregistré." :error="erreur" :busy="busy"
                   footnote="La tuile s’ouvre dans un nouvel onglet." @cancel="choisi = null" @submit="enregistrer" />
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 7 (D19) — la clé `grant_role` est la garde des deux points d'entrée. */
import { onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { champs, ditFait, groupes, lePublic, pourQui } from './servicesPortail.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listPortalServices, savePortalService } from '../../api/students.js';

const { state, data, error, load } = useResource(listPortalServices, { isEmpty: () => false });
const { busy, jouer } = useActe();
const choisi = ref(null);
const erreur = ref('');
const message = ref(null);

function ouvrir(x) { message.value = null; erreur.value = ''; choisi.value = x; }
async function envoyer(p, neuf) {
  await jouer(async () => {
    const lu = await savePortalService(p);
    choisi.value = null;
    message.value = ditFait(lu, neuf);
  }, load);
}
async function enregistrer(saisie) {
  erreur.value = '';
  const { name, is_active: ouvert = true } = choisi.value;
  try { await envoyer({ ...saisie, audience: lePublic(saisie.audience), name, is_active: ouvert }, !name); } catch (e) { erreur.value = e.message || 'La demande n’a pas abouti.'; }
}
async function basculer(x) {
  message.value = null;
  try { await envoyer({ ...x, is_active: !x.is_active }, false); } catch (e) { message.value = { variant: 'error', lead: 'Rien n’est changé.', text: e.message || 'La demande n’a pas abouti.' }; }
}
onMounted(load);
</script>

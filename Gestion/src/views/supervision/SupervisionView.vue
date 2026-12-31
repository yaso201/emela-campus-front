<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Intégrations</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Intégrations</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Ce qui circule entre emela et les autres systèmes : le dernier passage, les échecs, et leur relance.</p>
    </header>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="6" :row-height="56" title="L’état des intégrations ne se lit pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <template v-else>
      <StateBanner :variant="dit.ok ? 'success' : 'warning'" :lead="dit.lead" :text="dit.text" />
      <section v-for="g in familles(data.flux)" :key="g.cle" class="mb-8" :aria-labelledby="'famille-' + g.cle">
      <h2 :id="'famille-' + g.cle" class="mb-2 text-[15px] font-semibold text-ln-gray-900">{{ g.titre }} · {{ g.flux.length }}</h2>
      <ul class="divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200">
        <li v-for="f in g.flux" :key="f.cle">
          <h3>
            <button type="button" class="flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-ln-gray-50" :aria-expanded="ouvert === f.cle ? 'true' : 'false'" :aria-controls="'flux-' + f.cle" @click="ouvrir(f.cle)">
              <span class="min-w-0 flex-1 basis-[260px]">
                <span class="block text-body-sm font-semibold text-ln-gray-900">{{ f.libelle }}</span>
                <span class="block text-caption text-ln-gray-600">{{ f.resume }}</span>
              </span>
              <span class="flex flex-col items-start gap-1 sm:items-end">
                <StatusPill :status="etat(f).ton" :label="etat(f).texte" />
                <span class="text-caption text-ln-gray-600">{{ f.dernier_passage ? 'Dernier passage : ' + moment(f.dernier_passage) : 'Jamais passé' }}</span>
              </span>
            </button>
          </h3>

          <div v-if="ouvert === f.cle" :id="'flux-' + f.cle" class="border-t border-ln-gray-200 bg-ln-gray-50 px-4 py-4">
            <div role="status" aria-live="polite">
              <StateBanner v-if="message" :variant="message.variant" :lead="message.lead" :text="message.text" />
            </div>
            <StateBanner v-if="refus" variant="error" lead="Relance refusée." :text="refus" />
            <StateBanner v-if="f.empechement" variant="error" lead="Rien ne peut passer." :text="f.empechement" />
            <p v-if="f.ferme" class="text-body-sm text-ln-gray-700">{{ f.ferme }}</p>
            <p class="text-body-sm text-ln-gray-700">{{ compte(f) }}</p>
            <p v-if="f.relance_note" class="mt-1 text-body-sm text-ln-gray-600">{{ f.relance_note }}</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button v-if="gesteDuFlux(f)" type="button" class="ln-btn-primary" :disabled="busy" @click="relancer(f.cle)">{{ gesteDuFlux(f) }}</button>
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="rafraichir">Relire</button>
              <a v-if="f.cle === 'presences-acces'" href="#/administration/acces-systemes" class="ln-btn-secondary">Ouvrir « Accès des systèmes »</a>
            </div>

            <BlockState v-if="detail.state.value !== 'ready'" class="mt-4" :state="detail.state.value === 'denied' ? 'error' : detail.state.value" :rows="3" :row-height="48" title="Le détail ne se lit pas"
                        :message="detail.error.value?.message || 'La lecture a échoué.'" @retry="detail.load({ cle: f.cle })" />
            <template v-else>
              <h4 v-if="lignes.length || f.relance !== 'operation'" class="mt-5 text-[15px] font-semibold text-ln-gray-900">{{ f.en_place == null ? 'Échecs ouverts' : 'En attente' }}</h4>
              <p v-if="!lignes.length && f.relance !== 'operation'" class="mt-1 text-body-sm text-ln-gray-600">Aucun.</p>
              <ul v-if="lignes.length" class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
                <li v-for="l in lignes" :key="l.reference" class="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div class="min-w-0 flex-1 basis-[260px]">
                    <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ l.objet }}</b> · {{ l.sujet }}</p>
                    <p class="break-words text-body-sm text-ln-gray-700">{{ l.message || 'Sans motif écrit.' }}</p>
                    <p class="text-caption text-ln-gray-600">{{ l.prevu ? 'Prévu le ' + jour(l.prevu) : moment(l.quand) }}{{ l.tentatives > 0 ? ' · relancé ' + l.tentatives + ' fois' : '' }}</p>
                  </div>
                  <button v-if="f.relance === 'lignes' && l.relancable && !f.empechement" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Relancer : ' + l.objet + ', ' + l.sujet" @click="relancer(f.cle, l.reference)">Relancer</button>
                </li>
              </ul>
              <p v-if="reste > 0" class="mt-1 text-caption text-ln-gray-600">{{ reste }} autre(s) échec(s), plus anciens, ne sont pas montrés.</p>

              <template v-if="detail.data.value.passages.length">
                <h4 class="mt-5 text-[15px] font-semibold text-ln-gray-900">Dernières relances</h4>
                <ul class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
                  <li v-for="p in detail.data.value.passages" :key="p.name" class="px-4 py-3 text-body-sm">
                    <StatusPill :status="tonPassage(p)" :label="p.statut" /> <span class="text-ln-gray-900">{{ p.origine }}</span> <span class="text-ln-gray-600">· {{ moment(p.debut) }} · {{ p.acteur }}</span>
                    <span v-if="p.message" class="block break-words text-ln-gray-700">{{ p.message }}</span>
                  </li>
                </ul>
              </template>
            </template>
          </div>
        </li>
      </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 1 (DEC-397) : la page qui surveille les intégrations. La clé `grant_role` (System Manager) est la garde des trois
 *  points d'entrée. Un échec de la relance n'est pas une erreur de la page : le serveur l'écrit, l'écran le relit. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner, StatusPill } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { bilan, compte, etat, familles, gesteDuFlux, issue, jour, moment, tonPassage } from './supervision.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { getSupervision, getSupervisionFlux, relancerFlux } from '../../api/supervision.js';

const { state, data, error, load } = useResource(getSupervision, { isEmpty: () => false });
const detail = useResource(getSupervisionFlux, { isEmpty: () => false, localDenial: true });
const { busy, jouer } = useActe();
const ouvert = ref('');
const message = ref(null);
const refus = ref('');
const dit = computed(() => bilan(data.value.flux));
const lignes = computed(() => detail.data.value?.erreurs || []);
const reste = computed(() => { const f = detail.data.value; return f && f.relance !== 'operation' ? f.echecs_ouverts + f.en_retard - f.erreurs.length : 0; });

function ouvrir(cle) {
  message.value = null; refus.value = '';
  ouvert.value = ouvert.value === cle ? '' : cle;
  if (ouvert.value) detail.load({ cle });
}
function rafraichir() { message.value = null; refus.value = ''; relire(); }
const relire = () => Promise.all([load(), detail.load({ cle: ouvert.value })]);

async function relancer(cle, reference) {
  message.value = null; refus.value = '';
  try {
    await jouer(async () => { message.value = issue(await relancerFlux({ cle, reference })); }, relire);
  } catch (e) { refus.value = e.message || 'Refusé.'; }
}
onMounted(load);
</script>

<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start gap-4">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Codes des filières</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Codes des filières</h1>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Les codes du campus font foi. Ils sont comparés chaque jour à ceux de l’admission et du site public ; un écart vous est signalé, jamais corrigé tout seul.</p>
      </div>
      <button v-if="can('run:reconciliation')" type="button" class="ln-btn-primary ml-auto" :disabled="busy" @click="comparer">{{ busy ? 'Comparaison…' : 'Comparer maintenant' }}</button>
    </header>

    <div role="status" aria-live="polite">
      <StateBanner v-if="dit" :variant="dit.ok ? 'success' : 'warning'" :lead="dit.ok ? 'Comparé.' : 'À voir.'" :text="dit.text" />
      <StateBanner v-if="refus" variant="error" lead="Comparaison refusée." :text="refus" />
    </div>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="64"
                title="Les rapports ne se lisent pas" :message="error?.message || 'La lecture a échoué.'" @retry="relire" />
    <div v-else class="flex flex-col gap-4">
      <section v-for="s in sources" :key="s.key" class="overflow-hidden rounded-md-ln border border-ln-gray-200" :aria-labelledby="'codes-' + s.key">
        <header class="flex flex-wrap items-center gap-3 px-4 py-3">
          <h2 :id="'codes-' + s.key" class="text-[15px] font-semibold text-ln-gray-900">{{ s.titre }}</h2>
          <StatusPill :status="etat(s.rapport).ton" :label="etat(s.rapport).texte" />
          <p v-if="s.rapport" class="ml-auto text-caption text-ln-gray-600">{{ momentLu(s.rapport.run_at) }} · {{ s.rapport.name }}</p>
        </header>
        <p class="px-4 pb-3 text-body-sm text-ln-gray-700">{{ phrase(s) }}</p>
        <table v-if="s.rapport?.divergences.length" class="w-full border-collapse border-t border-ln-gray-200 text-body-sm">
          <thead><tr><th :class="headTh" class="!text-left">Code</th><th :class="headTh" class="!text-left">Écart</th></tr></thead>
          <tbody>
            <tr v-for="d in s.rapport.divergences" :key="d.divergence_type + d.program_code">
              <td :class="bodyTd" class="!text-left font-semibold text-ln-gray-900">{{ d.program_code }}</td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ sens(d, s) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <p class="text-caption text-ln-gray-600">Un code se corrige là où il est faux : au <router-link :to="{ name: 'catalogue' }" class="font-semibold text-ln-blue-700 underline">catalogue des filières</router-link>, ou chez l’autre source.</p>
    </div>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 19 (T4-58) : l'alerte de DEC-207 nomme un rapport que seul le Desk ouvrait. `run:reconciliation` est la
 *  garde du geste (`RUN_ROLES`) ; la lecture est plus large au serveur, la page s'en tient à ceux que l'alerte prévient. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { DERNIERS, etat, issue, momentLu, parSource, phrase, sens } from './codes.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { getReconciliationReports, runReconciliation } from '../../api/socle.js';

const { can } = useSession();
const { state, data, error, load } = useResource(getReconciliationReports, { isEmpty: () => false });
const { busy, jouer } = useActe();
const dit = ref(null);
const refus = ref('');
const sources = computed(() => parSource(data.value));
const relire = () => load(DERNIERS);
async function comparer() {
  dit.value = null; refus.value = '';
  try { await jouer(async () => { dit.value = issue(await runReconciliation()); }, relire); } catch (e) { refus.value = e.message || 'Refusé.'; }
}
onMounted(relire);
</script>

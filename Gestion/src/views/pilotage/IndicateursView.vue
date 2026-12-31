<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Pilotage · <b class="font-semibold text-ln-gray-900">Indicateurs</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Indicateurs</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500">Les chiffres de l’école, et ce que chacun compte.</p>
    </header>

    <div v-if="categories.length > 1" class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Famille d’indicateurs">
      <button v-for="c in categories" :key="c" type="button" class="h-11 rounded-sm-ln border px-4 text-body-sm font-semibold"
              :class="c === famille ? 'border-ln-blue-900 bg-ln-blue-900 text-white' : 'border-ln-gray-300 text-ln-gray-700'" :aria-pressed="c === famille" :disabled="busy" @click="choisir(c)">{{ c }}</button>
    </div>

    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'Les indicateurs ne se lisent pas' : 'Aucun indicateur'"
                :message="etat === 'error' ? lecture.error.value?.message : 'Aucun indicateur n’est défini pour vous.'" :rows="5" :row-height="72" :skeleton-widths="[260, 320, 90]" @retry="relire" />

    <template v-else>
      <div class="mb-3 flex flex-wrap items-center gap-3">
        <p class="mr-auto text-body-sm text-ln-gray-700" role="status">{{ fraicheur(items) }}</p>
        <button type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy" @click="actualiser">{{ busy ? 'Calcul…' : 'Actualiser' }}</button>
      </div>
      <StateBanner v-if="dit" class="mb-3" :variant="dit.ok ? 'success' : 'error'" :lead="dit.ok ? 'Recalculés.' : 'Non recalculés.'" :text="dit.text" />

      <BlockState v-if="muette(items)" state="empty" :title="famille + ' : rien à compter'" :message="muette(items)" />
      <ul v-else class="divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200">
        <li v-for="i in items" :key="i.name" class="p-5">
          <div class="flex flex-wrap items-start gap-x-6 gap-y-1">
            <div class="min-w-[220px] flex-1">
              <h2 class="text-[15px] font-semibold text-ln-gray-900">{{ nomDe(i) }}</h2>
              <p v-if="i.display.reading" class="mt-0.5 text-body-sm text-ln-gray-600">{{ i.display.reading }}</p>
            </div>
            <p class="tabular text-[24px] font-semibold leading-8" :class="i.display.state === 'value' ? 'text-ln-gray-900' : 'text-ln-gray-500'">
              {{ valeur(i.last_value, i.display) }}<span v-if="i.display.state !== 'value'" class="sr-only">pas de chiffre</span></p>
          </div>

          <dl v-if="i.display.breakdown.length" class="mt-3 grid max-w-[640px] grid-cols-[minmax(96px,200px)_1fr_auto] items-center gap-x-3 gap-y-1.5 text-body-sm">
            <template v-for="l in ventilation(i)" :key="l.label">
              <dt class="truncate text-ln-gray-700" :title="l.label">{{ l.label }}</dt>
              <dd class="h-2 rounded-r-[4px] bg-ln-gray-100" aria-hidden="true"><span class="block h-2 rounded-r-[4px] bg-ln-blue-700" :style="{ width: l.part + '%' }"></span></dd>
              <dd class="tabular text-right text-ln-gray-900">{{ l.dit }}</dd>
            </template>
          </dl>

          <button v-if="i.per_term && i.display.state !== 'unavailable'" type="button" class="mt-2 min-h-[44px] text-body-sm font-semibold text-ln-blue-700 underline-offset-2 hover:underline"
                  :aria-expanded="ouvert === i.name" @click="deplier(i)">{{ ouvert === i.name ? 'Refermer' : 'Semestre par semestre' }}</button>
          <div v-if="ouvert === i.name" class="max-w-[760px]">
            <p v-if="suite.state === 'loading'" class="py-2 text-body-sm text-ln-gray-600" role="status">Calcul des semestres…</p>
            <StateBanner v-else-if="suite.state === 'error'" variant="error" lead="Les semestres ne se lisent pas." :text="suite.message" />
            <template v-else>
              <table v-if="suite.lignes.length" class="w-full text-body-sm">
                <thead><tr class="text-left text-caption text-ln-gray-600"><th class="py-1.5 pr-3 font-semibold">Semestre</th><th class="w-[36%] py-1.5 pr-3 font-semibold"><span class="sr-only">Comparaison</span></th><th class="py-1.5 pr-3 text-right font-semibold">Valeur</th><th class="py-1.5 font-semibold">Ce qui est compté</th></tr></thead>
                <tbody>
                  <tr v-for="l in suite.lignes" :key="l.cle" class="border-t border-ln-gray-100 align-top">
                    <td class="py-2 pr-3 text-ln-gray-900">{{ l.label }}<span class="block text-caption text-ln-gray-600">{{ l.annee }}</span></td>
                    <td class="py-3 pr-3" aria-hidden="true"><span class="block h-2 rounded-r-[4px] bg-ln-gray-100"><span class="block h-2 rounded-r-[4px] bg-ln-blue-700" :style="{ width: l.part + '%' }"></span></span></td>
                    <td class="tabular whitespace-nowrap py-2 pr-3 text-right font-semibold text-ln-gray-900">{{ l.dit }}</td>
                    <td class="py-2 text-ln-gray-600">{{ l.lecture }}</td>
                  </tr>
                </tbody>
              </table>
              <p v-if="suite.sans" class="mt-2 text-caption text-ln-gray-600">{{ suite.lignes.length ? (suite.sans === 1 ? 'Un autre semestre n’a pas encore de donnée.' : suite.sans + ' autres semestres n’ont pas encore de donnée.') : 'Aucun semestre n’a encore de donnée.' }}</p>
            </template>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 10 (D21) — les indicateurs calculés la nuit, que seul le Desk montrait. Le serveur dit ce que chacun peut lire. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { getKpiTrend, listKpis, refreshKpis } from '../../api/pilotage.js';
import { familleParDefaut, fraicheur, historique, muette, nomDe, semestresALire, valeur, ventilation } from './indicateurs.js';

const { terms } = useAcademicContext();
const lecture = useResource(listKpis, { isEmpty: (d) => !d?.items?.length });
const { busy, jouer } = useActe();
const choisie = ref('');
const ouvert = ref('');
const suite = ref({ state: 'loading' });
const dit = ref(null);

const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const categories = computed(() => lecture.data.value?.categories || []);
const famille = computed(() => (categories.value.includes(choisie.value) ? choisie.value : familleParDefaut(lecture.data.value?.items || [], categories.value)));
const items = computed(() => (lecture.data.value?.items || []).filter((i) => i.category === famille.value));
const relire = () => lecture.load();

function choisir(c) { choisie.value = c; ouvert.value = ''; dit.value = null; }
async function actualiser() {
  dit.value = null;
  try {
    const out = await jouer(() => refreshKpis({ category: famille.value }), relire);
    ouvert.value = '';
    if (out) dit.value = out.errors ? { ok: false, text: out.errors + (out.errors > 1 ? ' calculs ont échoué' : ' calcul a échoué') + ' ; les autres sont à jour.' } : { ok: true, text: 'Les chiffres sont ceux de maintenant.' };
  } catch (e) { dit.value = { ok: false, text: e.message || 'Réessayez.' }; }
}
async function deplier(i) {
  if (ouvert.value === i.name) { ouvert.value = ''; return; }
  ouvert.value = i.name;
  suite.value = { state: 'loading' };
  let lu;
  try {
    const periods = semestresALire(terms.value);
    lu = { state: 'ready', ...historique(periods.length ? await getKpiTrend({ indicator_id: i.name, periods }) : null, terms.value) };
  } catch (e) { lu = { state: 'error', message: e.message || 'Réessayez.' }; }
  if (ouvert.value === i.name) suite.value = lu;
}
onMounted(relire);
</script>

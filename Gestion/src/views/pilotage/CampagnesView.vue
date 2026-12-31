<template>
  <div>
    <header class="mb-4 flex flex-wrap items-end gap-3">
      <div class="mr-auto">
        <p class="mb-2 text-caption text-ln-gray-500">Qualité · <b class="font-semibold text-ln-gray-900">Campagnes d’évaluation</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Campagnes d’évaluation</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Une campagne naît quand un module atteint sa deuxième séance tenue, puis l’avant-dernière. Elle s’ouvre et se clôt à ses dates.</p>
      </div>
      <button v-if="lu.can_sync" type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy" @click="rattraper">{{ busy ? 'Rattrapage…' : 'Rattraper les campagnes manquantes' }}</button>
    </header>

    <div v-if="lu.can_read_summary" class="mb-4 inline-flex rounded-sm-ln border border-ln-gray-300" role="group" aria-label="À afficher">
      <button v-for="o in ONGLETS" :key="o.cle" type="button" class="h-11 px-4 text-body-sm font-semibold" :class="onglet === o.cle ? 'bg-ln-blue-900 text-white' : 'text-ln-gray-700'"
              :aria-pressed="onglet === o.cle" @click="onglet = o.cle">{{ o.label }}</button>
    </div>
    <StateBanner v-if="dit" class="mb-3" :variant="dit.ok ? 'success' : 'error'" :lead="dit.ok ? 'Fait.' : 'Refusé.'" :text="dit.text" />

    <CampagnesSynthese v-if="onglet === 'synthese'" />
    <template v-else>
      <StateBanner v-if="lecture.data.value && !lu.questionnaire_ready" class="mb-3" variant="warning" lead="Aucun questionnaire ne sert."
                   text="Aucune campagne ne naîtra tant que la page « Questionnaires d’évaluation » n’en met pas un en service." />
      <div v-if="filtrable" class="mb-4 flex flex-wrap items-end gap-3">
        <div v-for="f in FILTRES" :key="f.cle">
          <label :for="'campagnes-' + f.cle" class="block text-caption font-semibold text-ln-gray-700">{{ f.label }}</label>
          <select :id="'campagnes-' + f.cle" v-model="filtres[f.cle]" class="mt-1 h-11 min-w-[190px] rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900" @change="filtrer">
            <option value="">{{ f.tous }}</option>
            <option v-for="v in lu[f.source]" :key="v" :value="v">{{ v }}</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
        <WorkQueue title="Campagnes" :items="file" :selected-id="choisi" :state="etat" :state-title="etat === 'error' ? 'Les campagnes ne se lisent pas' : filtre ? 'Aucune campagne avec ces filtres' : 'Aucune campagne'"
                   :state-message="etat === 'error' ? lecture.error.value?.message : filtre ? 'Retirez un filtre pour voir les autres.' : 'La première naîtra du planning, quand des séances seront dites tenues.'"
                   @select="ouvrir" @retry="relire" />
        <div ref="panneau" class="scroll-mt-24">
          <CampagnePanneau v-if="choisi" :key="choisi" :fiche="fiche" :state="etatFiche" :message="messageFiche" :can-sync="lu.can_sync" @retry="lireFiche" @relue="relue" />
          <p v-else-if="etat === 'ready'" class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center text-body-sm text-ln-gray-600">Choisissez une campagne pour voir qui a répondu et ce qui en ressort.</p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 10 (D23) — les campagnes d'évaluation des enseignements : le suivi, les blocages, les résultats. Le serveur dit qui lit quoi. */
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import { StateBanner, WorkQueue } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { getCampaign, listCampaigns, runFullSync } from '../../api/pilotage.js';
import { enLigne, rattrapage } from './campagnes.js';
import CampagnePanneau from './CampagnePanneau.vue';
import CampagnesSynthese from './CampagnesSynthese.vue';

const ONGLETS = [{ cle: 'campagnes', label: 'Campagnes' }, { cle: 'synthese', label: 'Synthèse de l’année' }];
const FILTRES = [{ cle: 'status', label: 'État', source: 'statuses', tous: 'Tous les états' }, { cle: 'academic_term', label: 'Semestre', source: 'terms', tous: 'Tous les semestres' }];
const lecture = useResource(listCampaigns, { isEmpty: (d) => !d?.campaigns?.length });
const { busy, jouer } = useActe();
const onglet = ref('campagnes');
const filtres = reactive({ status: '', academic_term: '' });
const choisi = ref(null);
const fiche = ref(null);
const etatFiche = ref('loading');
const messageFiche = ref('');
const dit = ref(null);
const panneau = ref(null);

const VIDE = { campaigns: [], terms: [], statuses: [], can_read_summary: false, can_sync: false, questionnaire_ready: true };
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const lu = computed(() => lecture.data.value || VIDE);
const filtre = computed(() => !!(filtres.status || filtres.academic_term));
const filtrable = computed(() => filtre.value || lu.value.campaigns.length > 0);
const file = computed(() => lu.value.campaigns.map(enLigne));

const relire = () => lecture.load({ status: filtres.status || undefined, academic_term: filtres.academic_term || undefined });
async function filtrer() {
  await relire();
  if (!lu.value.campaigns.some((c) => c.name === choisi.value)) choisi.value = null;
}
async function lireFiche() {
  const nom = choisi.value;
  etatFiche.value = 'loading';
  try {
    const rendu = await getCampaign({ name: nom });
    if (choisi.value !== nom) return;
    fiche.value = rendu; etatFiche.value = 'ready';
  } catch (e) {
    if (choisi.value !== nom) return;
    messageFiche.value = e.message || 'Réessayez.'; etatFiche.value = 'error';
  }
}
async function ouvrir(nom) {
  choisi.value = nom; fiche.value = null; dit.value = null;
  await Promise.all([lireFiche(), nextTick(() => panneau.value?.scrollIntoView?.({ block: 'nearest' }))]);
}
/** L'acte rend la fiche telle que le serveur l'a gardée ; la liste se relit pour suivre. */
async function relue(rendu) {
  if (rendu.name === choisi.value) fiche.value = rendu;
  await relire();
}
async function rattraper() {
  dit.value = null;
  try {
    await jouer(async () => {
      const out = await runFullSync();
      dit.value = rattrapage(out);
    }, relire);
  } catch (e) { dit.value = { ok: false, text: e.message || 'Le rattrapage a échoué.' }; }
}
onMounted(relire);
</script>

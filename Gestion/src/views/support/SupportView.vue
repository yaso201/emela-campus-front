<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Étudiants · <b class="font-semibold text-ln-gray-900">Support</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Demandes de support</h1>
      <p class="mt-1 text-body-sm text-ln-gray-600">{{ sousTitre }}</p>
    </header>

    <div ref="annonce" class="scroll-mt-24" role="status" aria-live="polite"><StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" /></div>

    <div class="mb-3 inline-flex max-w-full flex-wrap overflow-hidden rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Demandes montrées">
      <button v-for="o in VUES" :key="o.k" type="button" :aria-pressed="vue === o.k" :disabled="busy" class="h-[32px] px-3 text-caption font-semibold"
              :class="vue === o.k ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'" @click="montrer(o.k)">{{ o.l }}<span v-if="lu.counts" class="tabular ml-1.5 opacity-70">{{ lu.counts[o.k] }}</span></button>
    </div>
    <p v-if="lignes.length && lignes.length === lu.limit" class="mb-3 text-caption text-ln-gray-600">Les {{ lu.limit }} premières seulement.</p>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_minmax(0,1fr)]">
      <WorkQueue title="Demandes" :items="enFile(lignes, (lu.services || []).length > 1)" :selected-id="choisie" :total="lignes.length" :state="etat"
                 :state-title="etat === 'error' ? 'Les demandes ne se lisent pas' : 'Aucune demande'"
                 :state-message="etat === 'error' ? liste.error.value?.message || 'La lecture a échoué.' : VIDE[vue]" @select="choisir" @retry="relire" />

      <section v-if="choisie" ref="panneau" class="scroll-mt-24">
        <BlockState v-if="etatFiche !== 'ready'" :state="etatFiche" :rows="5" title="La demande ne se lit pas" :message="fiche.error.value?.message || 'La lecture a échoué.'"
                    @retry="fiche.load({ name: choisie })" />
        <ObjectPanel v-else :title="d.subject" :subtitle="[d.name, d.service_label, d.category].filter(Boolean).join(' · ')" state="ready">
          <StateBanner v-if="d.first_service_label" lead="Transmise." :text="'Reçue d’abord par « ' + d.first_service_label + ' », passée ici le ' + quand(d.transferred_at) + '. ' + (d.resolution_note || '')" />
          <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ d.requester_name }}</b><span v-if="profil(d.requester_role)" class="text-ln-gray-600"> · {{ profil(d.requester_role) }}</span></p>
          <p v-if="d.priority === 'Urgente'" class="mb-1 text-caption font-semibold text-ln-error">Urgente, selon le demandeur</p>
          <p class="text-caption" :class="d.overdue ? 'font-semibold text-ln-error' : 'text-ln-gray-600'">Reçue le {{ quand(d.created) }}<template v-if="delai(d)"> · {{ delai(d) }}</template></p>
          <p v-if="d.taken_by_name" class="mt-0.5 text-caption text-ln-gray-600">Prise en charge par {{ d.taken_by_name }}, le {{ quand(d.taken_at) }}</p>
          <p class="mt-3 whitespace-pre-line break-words rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-900">{{ d.message }}</p>
          <a v-if="d.attachment" :href="d.attachment" target="_blank" rel="noopener noreferrer" class="mt-2 inline-block text-body-sm font-semibold text-ln-blue-700 underline">Ouvrir la pièce jointe</a>

          <template v-if="d.response">
            <h4 class="mt-5 text-[14px] font-semibold text-ln-gray-900">Réponse</h4>
            <p class="text-caption text-ln-gray-600">{{ d.responded_by_name }}, le {{ quand(d.responded_at) }}</p>
            <p class="mt-2 whitespace-pre-line break-words text-body-sm text-ln-gray-900">{{ d.response }}</p>
            <p v-if="d.satisfaction_rating" class="mt-2 text-caption text-ln-gray-600">Note du demandeur : {{ d.satisfaction_rating }} sur 5</p>
          </template>

          <form v-if="acte" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="envoyer">
            <template v-if="acte === 'transfer'">
              <label for="support-service" class="block text-caption font-semibold text-ln-gray-700">Service qui doit répondre</label>
              <select id="support-service" ref="champ" v-model="service" :disabled="busy" class="mt-1 h-10 w-full max-w-md rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900">
                <option value="" disabled>Choisissez un service</option>
                <option v-for="s in d.transfer_targets" :key="s.code" :value="s.code">{{ s.label }}</option>
              </select>
            </template>
            <label for="support-texte" class="block text-caption font-semibold text-ln-gray-700" :class="acte === 'transfer' ? 'mt-3' : ''">{{ acte === 'transfer' ? 'Pourquoi elle lui revient' : 'Votre réponse' }}</label>
            <textarea id="support-texte" ref="saisie" v-model="texte" rows="5" :maxlength="acte === 'transfer' ? 500 : 2000" :disabled="busy" aria-describedby="support-effet"
                      class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
            <p id="support-effet" class="mt-1 text-caption text-ln-gray-600">{{ acte === 'transfer' ? 'Le demandeur apprend que sa demande a changé de service. Il ne lit pas ce mot.' : 'Le demandeur la lit dans son espace et en est averti.' }}</p>
            <StateBanner v-if="refus" class="mt-3" variant="error" :lead="lead" :text="refus" />
            <div class="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="vider">Annuler</button>
              <button type="submit" class="ln-btn-primary" :disabled="busy || !texte.trim() || (acte === 'transfer' && !service)">{{ busy ? 'Envoi…' : acte === 'transfer' ? 'Transmettre' : 'Envoyer la réponse' }}</button>
            </div>
          </form>
          <StateBanner v-else-if="refus" class="mt-3" variant="error" :lead="lead" :text="refus" />
          <template #actions>
            <ActionBar v-if="!acte && boutons.length" :actions="boutons" @act="agir" />
            <p v-else-if="!acte" class="border-t border-ln-gray-200 px-4 py-3 text-caption text-ln-gray-600">{{ ATTENTE[d.status] }}</p>
          </template>
        </ObjectPanel>
      </section>
      <section v-else-if="etat === 'ready'" class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez une demande</h4>
        <p v-if="vue === 'a_traiter'" class="mt-1.5 text-body-sm text-ln-gray-600">La plus ancienne vient en premier.</p>
      </section>
    </div>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 6 (DEC-394, Q-39-19) — la file du support. Le serveur ne rend que les demandes des services du lecteur, et les actes permis. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ActionBar, ObjectPanel, StateBanner, WorkQueue } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { answerSupportRequest, getSupportItem, listSupportQueue, takeSupportRequest, transferSupportRequest } from '../../api/support.js';
import { ATTENTE, VIDE, VUES, delai, enFile, etatDit, profil, quand } from './support.js';

const liste = useResource(listSupportQueue, { isEmpty: (r) => !r?.items?.length });
const fiche = useResource(getSupportItem, { isEmpty: (r) => !r, localDenial: true });
const { busy, jouer } = useActe();
const vue = ref('a_traiter');
const choisie = ref('');
const acte = ref('');
const texte = ref('');
const service = ref('');
const refus = ref('');
const lead = ref('Refusé.');
const fait = ref('');
const panneau = ref(null);
const annonce = ref(null);
const champ = ref(null);
const saisie = ref(null);

const lu = computed(() => liste.data.value || {});
const etat = computed(() => (liste.state.value === 'denied' ? 'loading' : liste.state.value));
const lignes = computed(() => (liste.state.value === 'ready' ? lu.value.items : []));
const d = computed(() => fiche.data.value || {});
const etatFiche = computed(() => (fiche.state.value === 'ready' && d.value.name !== choisie.value ? 'loading' : { denied: 'error', empty: 'error' }[fiche.state.value] || fiche.state.value));
const sousTitre = computed(() => (lu.value.services?.length ? 'Vous répondez pour : ' + lu.value.services.map((s) => s.label).join(', ') + '.' : 'Ce que les étudiants et le personnel demandent à vos services.'));
const LIBELLES = { take: 'Prendre en charge', answer: 'Répondre…', transfer: 'Transmettre…' };
const boutons = computed(() => (d.value.available_acts || []).map((k) => ({ key: k, label: LIBELLES[k], kind: k === 'answer' ? 'primary' : 'secondary', disabled: busy.value }))
  .sort((a, b) => (b.kind === 'primary') - (a.kind === 'primary')));

const relire = () => liste.load({ view: vue.value });
function vider() { acte.value = ''; texte.value = ''; service.value = ''; refus.value = ''; }
/** Un texte commencé ne se perd pas d'un clic à côté : l'écran le garde, et dit quoi en faire. */
function retenu() {
  if (!acte.value || !texte.value.trim()) return false;
  lead.value = 'Votre texte n’est pas parti.'; refus.value = 'Envoyez-le, ou annulez, avant de quitter cette demande.';
  return true;
}
async function montrer(k) { if (k === vue.value || retenu()) return; vue.value = k; choisie.value = ''; fait.value = ''; vider(); await relire(); }
async function choisir(nom) {
  if (busy.value || nom === choisie.value || retenu()) return;
  choisie.value = nom; fait.value = ''; vider();
  await fiche.load({ name: nom });
  await nextTick();
  panneau.value?.scrollIntoView?.({ block: 'nearest' });
}
function agir(k) {
  refus.value = ''; fait.value = '';
  if (k !== 'take') { acte.value = k; texte.value = ''; service.value = ''; return nextTick(() => (champ.value || saisie.value)?.focus?.()); }
  return partir(() => takeSupportRequest({ name: choisie.value }), 'Vous avez pris la demande en charge.');
}
const envoyer = () => (acte.value === 'transfer'
  ? partir(() => transferSupportRequest({ name: choisie.value, service: service.value, note: texte.value.trim() }),
    'La demande est à « ' + d.value.transfer_targets.find((s) => s.code === service.value)?.label + ' ».', true)
  : partir(() => answerSupportRequest({ name: choisie.value, response: texte.value.trim() }), 'Votre réponse est partie à ' + d.value.requester_name + '.'));
const reprendre = () => Promise.all([relire(), choisie.value ? fiche.load({ name: choisie.value }) : null]);
/** Une demande transmise quitte mes services, sauf si je réponds aussi pour l'autre : la file relue le dit. */
async function partir(fn, phrase, quitte = false) {
  refus.value = '';
  try {
    await jouer(async () => { await fn(); fait.value = phrase; vider(); if (quitte) choisie.value = ''; },
      reprendre);
    await nextTick();
    annonce.value?.scrollIntoView?.({ block: 'nearest' });
  } catch (e) {
    lead.value = 'Refusé.'; refus.value = e.message || 'Rien n’a été enregistré.';
    // Un collègue a pu agir entre-temps : la fiche et la file se relisent, le texte écrit reste.
    await reprendre().catch(() => {});
  }
}
// « À traiter » mène droit à la demande : `?numero=SREQ-…`.
const demandee = useRoute().query.numero;
onMounted(async () => { await relire(); if (demandee) await choisir(String(demandee)); });
</script>

<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5"><div>
      <p class="mb-2 text-caption text-ln-gray-500">Présences · <b class="font-semibold text-ln-gray-900">Justificatifs</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Justificatifs d’absence</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500" role="status">{{ sousTitre(filtre, lisible ? lignes.length : null) }}</p>
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="effacer(); echeances = true">Appliquer les délais passés…</button>
        <!-- Chercher un étudiant demande `read:people` : l'assistante de scolarité part d'une absence constatée. -->
        <button v-if="can('read:people')" type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrirDepot(null)">+ Absence prévue…</button>
      </div>
    </header>

    <div ref="message" role="status" aria-live="polite" class="scroll-mt-28">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
      <StateBanner v-if="reste" variant="warning" lead="À reprendre." :text="reste" />
    </div>

    <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Choisir la liste">
      <button v-for="f in FILTRES" :key="f.key" type="button" :aria-pressed="filtre === f.key" :disabled="busy"
              class="rounded-sm-ln border px-3 py-2 text-body-sm font-semibold"
              :class="filtre === f.key ? 'border-ln-blue-800 bg-ln-blue-800 text-white' : 'border-ln-gray-300 bg-white text-ln-gray-700 hover:border-ln-blue-600'"
              @click="filtre = f.key">{{ f.label }}<template v-if="compte(f.key) !== null"> ({{ compte(f.key) }})</template></button>
    </div>

    <DecisionAbsence v-if="choisie" :key="choisie.name" :demande="choisie" :error="formError" :busy="busy" @cancel="choisie = null" @submit="decider" />
    <DepotAbsence v-if="depot" :absence="depot.absence" :error="formError" :busy="busy" @cancel="depot = null" @submit="deposerPour" />
    <Confirmation v-if="brouillon" title="Annuler le brouillon" :text="'La demande de ' + brouillon.student_name + ' (' + brouillon.period_label + ') n’a pas encore été déposée. Une fois annulée, elle ne pourra plus l’être ; une autre pourra être faite.'"
                  confirm-label="Annuler le brouillon" :error="formError" :busy="busy" @cancel="brouillon = null" @confirm="annuler" />
    <Confirmation v-if="echeances" title="Appliquer les délais passés" :text="TEXTE_DELAIS" confirm-label="Appliquer"
                  :error="formError" :busy="busy" @cancel="echeances = false" @confirm="appliquer" />

    <DenseTable :state="etat" :row-height="64" :state-title="etat === 'error' ? 'Les demandes ne se lisent pas' : vide(filtre)[0]"
                :state-message="etat === 'error' ? (error?.message || 'La lecture a échoué.') : vide(filtre)[1]"
                :skeleton-widths="[200, 260, 240, 110, 130]" @retry="relire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Étudiant</th>
          <th :class="headTh" class="!text-left">Absence</th>
          <th :class="headTh" class="!text-left">{{ filtre === 'pending' ? 'Échéance' : 'Motif et pièce' }}</th>
          <th v-if="filtre !== 'pending'" :class="headTh" class="!text-left">État</th>
          <th :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="d in lignes" :key="d.name">
          <td :class="bodyTd" class="!h-16 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ d.student_name || d.student }}</b>
            <span class="block text-caption text-ln-gray-600">{{ quiEst(d) }}</span>
          </td>
          <template v-if="filtre === 'pending'">
            <td :class="bodyTd" class="!h-16 !text-left">{{ jourLu(d.date) }}</td>
            <td :class="bodyTd" class="!h-16 !text-left">{{ echeance(d) }}</td>
            <td :class="bodyTd" class="!h-16 !text-right">
              <button v-if="!d.expired" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Déposer… un justificatif, ' + absenceLue(d)" @click="ouvrirDepot(d)">Déposer…</button>
            </td>
          </template>
          <template v-else>
            <td :class="bodyTd" class="!h-16 !text-left">{{ d.period_label }}<span class="block text-caption text-ln-gray-600">{{ d.type_label }}</span></td>
            <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left">
              <span class="line-clamp-2 max-w-[320px]">{{ d.reason }}</span>
              <span class="block text-caption text-ln-gray-600">{{ piece(d) ? 'pièce : ' + piece(d).file_name : 'sans pièce' }}</span>
            </td>
            <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left"><StatusPill v-bind="pastille(d)" /><span v-if="d.decision_line" class="mt-1 block max-w-[280px] whitespace-normal text-caption text-ln-gray-600">{{ d.decision_line }}</span></td>
            <td :class="bodyTd" class="!h-16 !text-right">
              <button v-if="d.can_review" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Décider… la demande de ' + d.student_name + ', ' + d.period_label" @click="effacer(); choisie = d">Décider…</button>
              <button v-else-if="d.status === 'Brouillon'" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Annuler… le brouillon de ' + d.student_name + ', ' + d.period_label" @click="effacer(); brouillon = d">Annuler…</button>
            </td>
          </template>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 15 (T4-13) : la scolarité instruit les absences en Gestion. Une seule clé, `decide:absences`, la garde de
 *  `absence_justification` ; l'étudiant dépose dans son espace. Les droits, les délais et les effets viennent du serveur. */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import Confirmation from './Confirmation.vue';
import DecisionAbsence from './DecisionAbsence.vue';
import DepotAbsence from './DepotAbsence.vue';
import { FILTRES, absenceLue, compteDe, deposer, echeance, parametres, pastille, piece, quiEst, sousTitre, vide } from './justificatif.js';
import { jourLu } from './presence.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { uploadFile } from '../../api/client.js';
import { applyAbsenceDeadlines, cancelJustification, createJustification, listAbsenceRequests, reviewJustification, submitJustification } from '../../api/socle.js';

const TEXTE_DELAIS = 'Les absences dont le délai est passé, sans demande en cours, deviennent « non justifiées ». Le serveur le fait chaque nuit ; ce geste le fait maintenant, pour tous les étudiants.';
const { can } = useSession();
const { state, data, dataParams, error, load } = useResource(listAbsenceRequests, { isEmpty: (d) => !d });
const { busy, jouer } = useActe();
const filtre = ref('to_decide');
const choisie = ref(null);
const depot = ref(null);          // { absence } : une absence constatée, ou null pour une absence prévue
const echeances = ref(false);
const formError = ref('');
const brouillon = ref(null);     // la demande commencée qu'on annule
const fait = ref('');
const reste = ref('');
const message = ref(null);

const lisible = computed(() => state.value === 'ready' && dataParams.value?.status === parametres(filtre.value).status);
const lignes = computed(() => (filtre.value === 'pending' ? data.value?.pending_absences : data.value?.justifications) || []);
const etat = computed(() => (state.value === 'denied' ? 'loading' : state.value !== 'ready' ? state.value : !lisible.value ? 'loading' : lignes.value.length ? 'ready' : 'empty'));
const compte = (cle) => compteDe(data.value, cle);
const relire = () => load(parametres(filtre.value));
function effacer() { formError.value = ''; fait.value = ''; reste.value = ''; }

/** Un acte de la page : son refus se lit dans la fenêtre ouverte. */
async function acte(fn) {
  formError.value = '';
  try { await jouer(fn, relire); } catch (e) { formError.value = e.message || 'Refusé.'; }
}
function ouvrirDepot(absence) { effacer(); depot.value = { absence }; }
const deposerPour = (form) => acte(async () => {
  const nom = await deposer({ uploadFile, createJustification, submitJustification, cancelJustification }, form, depot.value.absence);
  fait.value = 'La demande ' + nom + ' est déposée au nom de ' + (depot.value.absence || form.student).student_name + ' : elle reste à décider.';
  depot.value = null;
});
const decider = ({ decision, reason }) => acte(async () => {
  const out = await reviewJustification({ name: choisie.value.name, decision, decision_reason: reason });
  // Une acceptation dont des présences restent à requalifier n'est pas « faite » : la phrase du serveur les nomme.
  if (out.seances_non_requalifiees?.length) reste.value = out.message; else fait.value = out.message;
  choisie.value = null;
});
const annuler = () => acte(async () => { fait.value = (await cancelJustification(brouillon.value.name)).message; brouillon.value = null; });
const appliquer = () => acte(async () => {
  const n = (await applyAbsenceDeadlines()).processed;
  fait.value = n ? n + (n > 1 ? ' absences sont devenues' : ' absence est devenue') + ' « non justifiée' + (n > 1 ? 's' : '') + ' ».' : 'Aucune absence n’a passé son délai.';
  echeances.value = false;
});
watch(filtre, () => { effacer(); relire(); });
watch([fait, reste], async ([f, r]) => { if (f || r) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
onMounted(relire);
</script>

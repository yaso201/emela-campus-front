<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5"><div>
      <p class="mb-2 text-caption text-ln-gray-500">Présences · <b class="font-semibold text-ln-gray-900">Seuils d’absence</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Seuils d’absence</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500" role="status">{{ sousTitre(filtre, lisible ? lignes.length : null) }}</p>
      </div>
      <!-- Chercher un étudiant demande `read:people` : sans lui, l'assiduité s'ouvre depuis une revue. -->
      <button v-if="can('read:people')" type="button" class="ln-btn-secondary" :disabled="busy" @click="effacer(); assiduite = { student: null }">Assiduité d’un étudiant…</button>
    </header>

    <div ref="message" role="status" aria-live="polite" class="scroll-mt-28">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    </div>

    <section v-if="data" class="mb-4 rounded-sm-ln border border-ln-gray-200 bg-white p-4 text-body-sm text-ln-gray-700">
      <ul class="grid gap-x-6 gap-y-1 md:grid-cols-2">
        <li v-for="r in data.rules" :key="r.key"><b class="font-semibold text-ln-gray-900">{{ r.threshold }}</b> {{ r.text }}</li>
      </ul>
      <p class="mt-2 text-caption text-ln-gray-600">{{ data.schedule_note }}</p>
    </section>

    <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Choisir la liste">
      <button v-for="f in FILTRES" :key="f.key" type="button" :aria-pressed="filtre === f.key" :disabled="busy"
              class="rounded-sm-ln border px-3 py-2 text-body-sm font-semibold"
              :class="filtre === f.key ? 'border-ln-blue-800 bg-ln-blue-800 text-white' : 'border-ln-gray-300 bg-white text-ln-gray-700 hover:border-ln-blue-600'"
              @click="filtre = f.key">{{ f.label }}</button>
    </div>

    <DecisionSeuil v-if="choisie" :key="choisie.name" :revue="choisie" :choix="data?.decision_choices || []" :error="formError" :busy="busy" @cancel="choisie = null" @submit="decider" />
    <AssiduiteEtudiant v-if="assiduite" :student="assiduite.student" :term="semestre" :rules="data?.rules || []" @cancel="assiduite = null" @change="relire" />

    <DenseTable :state="etat" :row-height="64" :state-title="etat === 'error' ? 'Les revues ne se lisent pas' : filtre === 'Open' ? 'Aucune revue à décider' : 'Aucune revue décidée'"
                :state-message="etat === 'error' ? (error?.message || 'La lecture a échoué.') : 'Une revue naît quand les congés d’un étudiant atteignent le seuil.'"
                :skeleton-widths="[220, 200, 220, 160]" @retry="relire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Étudiant</th>
          <th :class="headTh" class="!text-left">Congés</th>
          <th :class="headTh" class="!text-left">État</th>
          <th :class="headTh"><span class="sr-only">Actions</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="r in lignes" :key="r.name">
          <td :class="bodyTd" class="!h-16 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ r.student_name || r.student }}</b>
            <span class="block text-caption text-ln-gray-600">{{ quiEst(r) }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-left">{{ conges(r) }}<span class="block text-caption text-ln-gray-600">du {{ jourCourt(r.start_date) }} au {{ jourCourt(r.end_date) }}</span></td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left">
            <StatusPill :status="r.status === 'Open' ? 'a_decider' : 'valide'" :label="r.status_label" />
            <span class="mt-1 block max-w-[210px] whitespace-normal text-caption text-ln-gray-600">{{ r.status === 'Open' ? r.opened_label : r.decision_reason }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-right">
            <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Assiduité… de ' + r.student_name" @click="effacer(); assiduite = { student: { student: r.student, student_name: r.student_name || r.student } }">Assiduité…</button>
            <button v-if="r.can_decide" type="button" class="ln-btn-secondary ml-2" :disabled="busy" :aria-label="'Décider… la revue de ' + r.student_name" @click="effacer(); choisie = r">Décider…</button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 16 (T4-18, T4-19) : les revues de seuil et l'assiduité d'un étudiant, en Gestion. Une seule clé,
 *  `decide:absences` : la garde des revues (REVIEW_DECISION_ROLES) nomme les mêmes rôles que celle des justificatifs. */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import AssiduiteEtudiant from './AssiduiteEtudiant.vue';
import DecisionSeuil from './DecisionSeuil.vue';
import { FILTRES, PLAFOND, conges, jourCourt, quiEst, sousTitre } from './seuil.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { uploadFile } from '../../api/client.js';
import { decideThresholdReview, listThresholdReviews } from '../../api/socle.js';

const { can } = useSession();
const { terms, params } = useAcademicContext();
const { state, data, dataParams, error, load } = useResource(listThresholdReviews, { isEmpty: (d) => !d });
const { busy, jouer } = useActe();
const filtre = ref('Open');
const choisie = ref(null);
const assiduite = ref(null);      // { student } : une personne connue, ou null pour la chercher
const formError = ref('');
const fait = ref('');
const message = ref(null);
let envoyee = null;               // la pièce déjà montée : un second essai ne la renvoie pas

const semestre = computed(() => (terms.value || []).find((t) => t.id === params.value.term) || null);
const lisible = computed(() => state.value === 'ready' && dataParams.value?.status === filtre.value);
const lignes = computed(() => data.value?.reviews || []);
const etat = computed(() => (state.value === 'denied' ? 'loading' : state.value !== 'ready' ? state.value : !lisible.value ? 'loading' : lignes.value.length ? 'ready' : 'empty'));
const relire = () => load({ status: filtre.value, limit: PLAFOND });
function effacer() { formError.value = ''; fait.value = ''; }

async function decider({ suite, motif, fichier }) {
  formError.value = '';
  try {
    await jouer(async () => {
      if (fichier && envoyee?.fichier !== fichier) envoyee = { fichier, url: (await uploadFile(fichier)).file_url };
      const out = await decideThresholdReview({ review: choisie.value.name, decision_action: suite, decision_reason: motif, council_minutes_url: fichier ? envoyee.url : null });
      fait.value = out.message;
      choisie.value = null;
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
watch(filtre, () => { effacer(); relire(); });
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
onMounted(relire);
</script>

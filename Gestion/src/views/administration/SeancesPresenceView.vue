<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5"><div>
      <p class="mb-2 text-caption text-ln-gray-500">Présences · <b class="font-semibold text-ln-gray-900">Séances</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Séances de présence</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500" role="status">{{ sousTitre(state === 'ready' ? data : null) }}</p>
      </div>
      <button v-if="can('create:attendance')" type="button" class="ln-btn-primary" :disabled="busy || !dates.date_from || !dates.date_to" @click="proposer">+ Créer depuis le planning…</button>
    </header>

    <div ref="message" role="status" aria-live="polite" class="scroll-mt-28">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    </div>
    <StateBanner v-if="actError" variant="error" lead="L’acte a échoué." :text="actError" />

    <div class="mb-3 flex flex-wrap items-end gap-4">
      <div v-for="c in BORNES" :key="c.key">
        <label :for="'presence-' + c.key" class="text-body-sm font-semibold text-ln-gray-900">{{ c.label }}</label>
        <input :id="'presence-' + c.key" v-model="dates[c.key]" type="date" :disabled="busy"
               class="mt-1 block h-11 rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
      </div>
      <p class="max-w-xl pb-1 text-caption leading-normal text-ln-gray-600">Le remplaçant tient l’appel de la séance. Le planning garde le titulaire : on l’y change à part.</p>
    </div>

    <CharpenteForm v-if="choix" :key="choix.session.name" name="remplacement" :title="'Remplacer — ' + (choix.session.course_name || 'séance')"
                   :subtitle="seanceLue(choix.session)" :fields="champs" confirm-label="Désigner le remplaçant"
                   refusal-lead="Désignation refusée." :error="formError" :busy="busy" @cancel="choix = null" @submit="designer" />
    <DepuisLePlanning v-if="planning" :rendu="planning" :error="formError" :busy="busy" @cancel="planning = null" @submit="creer" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="64" :state-title="state === 'error' ? 'Les séances ne se lisent pas' : 'Aucune séance de présence à ces dates'"
                :state-message="state === 'error' ? (error?.message || 'La lecture a échoué.') : can('create:attendance') ? 'Le planning n’en crée pas : créez-les à partir de ses séances.' : 'Le planning n’en crée pas : elles se créent ici, par les études (Education Manager).'"
                :skeleton-widths="[170, 260, 220, 90, 130]" @retry="relire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Quand</th>
          <th :class="headTh" class="!text-left">Séance</th>
          <th :class="headTh" class="!text-left">Enseignant</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="can('assign:replacement')" :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="s in items" :key="s.name">
          <td :class="bodyTd" class="!h-16 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ jourLu(s.session_date, { weekday: 'short', day: 'numeric', month: 'long' }) }}</b>
            <span class="block text-caption text-ln-gray-600">{{ s.start }} – {{ s.end }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-left">
            {{ s.course_name || 'Module non renseigné' }}
            <span class="block text-caption text-ln-gray-600">{{ [s.student_group || 'groupe non renseigné', s.room && 'salle ' + s.room].filter(Boolean).join(' · ') }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-left">
            {{ s.instructor_name || 'Aucun titulaire' }}
            <span v-if="s.replacement" class="block text-caption text-ln-gray-700">remplacé par <b class="font-semibold">{{ s.replacement_name }}</b>{{ s.replacement_reason ? ' · ' + s.replacement_reason : '' }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-left"><StatusPill v-bind="pastille(s.status)" /></td>
          <td v-if="can('assign:replacement')" :class="bodyTd" class="!h-16 !text-right">
            <button v-if="s.replaceable" type="button" class="ln-btn-secondary" :disabled="busy"
                    :aria-label="(s.replacement ? 'Changer… le remplaçant, ' : 'Remplacer… le titulaire, ') + seanceLue(s)" @click="ouvrir(s)">{{ s.replacement ? 'Changer…' : 'Remplacer…' }}</button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lots 13 et 14 : les séances où se fait l'appel, leurs remplaçants, leur création (`create:attendance`). Lecture et acte sous `assign:replacement`,
 *  la garde de `assign_replacement_teacher` (Education Manager, assistante de scolarité, Program Manager dans sa portée). */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import DepuisLePlanning from './DepuisLePlanning.vue';
import { champsRemplacement, jourISO, jourLu, pastille, phraseCreation, phraseRemplacement, seanceLue, sousTitre } from './presence.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { assignReplacementTeacher, createAttendanceSessions, listAttendanceSessions, listPlannedSessions, listReplacementCandidates } from '../../api/socle.js';

const BORNES = [{ key: 'date_from', label: 'Du' }, { key: 'date_to', label: 'Au' }];
const { can } = useSession();
const { state, data, error, load } = useResource(listAttendanceSessions);
const { busy, jouer } = useActe();
const dates = reactive({ date_from: jourISO(), date_to: jourISO(new Date(), 6) });
const choix = ref(null);          // { session, items } : la séance RELUE au serveur, et qui peut la prendre
const planning = ref(null);       // ce que le planning propose à créer, aux dates de l'écran
const formError = ref('');
const actError = ref('');
const fait = ref('');
const message = ref(null);

const items = computed(() => data.value?.items || []);
const champs = computed(() => champsRemplacement(choix.value));
const relire = () => load({ ...dates });
function effacer() { formError.value = ''; actError.value = ''; fait.value = ''; }

async function ouvrir(s) {
  effacer();
  try { await jouer(async () => { choix.value = await listReplacementCandidates(s.name); }); } catch (e) { actError.value = e.message || 'La liste des enseignants ne se lit pas.'; }
}
async function proposer() {
  effacer();
  try { await jouer(async () => { planning.value = await listPlannedSessions({ ...dates }); }); } catch (e) { actError.value = e.message || 'Le planning ne se lit pas.'; }
}
async function creer(noms) {
  formError.value = '';
  try {
    await jouer(async () => {
      const rendu = await createAttendanceSessions(noms);
      planning.value = null;
      fait.value = phraseCreation(rendu.items);
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
async function designer(saisie) {
  formError.value = '';
  const { name } = choix.value.session;
  try {
    await jouer(async () => {
      await assignReplacementTeacher({ session: name, instructor: saisie.replacement, reason: saisie.reason });
      choix.value = null;
    }, async () => {
      await relire();
      // Une relecture en échec garde l'ancienne liste : elle nommerait le remplaçant d'avant.
      const lue = state.value === 'ready' && items.value.find((x) => x.name === name);
      fait.value = lue?.replacement ? phraseRemplacement(lue) : 'Le remplaçant est désigné.';
    });
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
// « Du » passe après « Au » : la semaine suit, au lieu d'une fenêtre à l'envers que le serveur refuserait.
watch(() => dates.date_from, (du) => { if (du && du > dates.date_to) dates.date_to = jourISO(new Date(du + 'T00:00:00'), 6); });
watch(dates, () => { effacer(); if (dates.date_from && dates.date_to) relire(); });
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
onMounted(relire);
</script>

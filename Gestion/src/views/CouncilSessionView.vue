<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">
        Conseil pédagogique · <b class="font-semibold text-ln-gray-900">{{ data.date ? 'Séance du ' + dateLabel : 'Séance du conseil' }}</b>
      </p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">{{ data.date ? 'Séance du ' + dateLabel : 'Séance du conseil' }}</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      <!-- S2 — MANDAT-41 : un semestre peut porter plusieurs séances ; seule la plus récente s'ouvrait. -->
      <label v-if="seances.length > 1" class="mt-3 flex items-center gap-2 text-caption text-ln-gray-600">
        Séance
        <select :value="data.name" class="h-9 rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-caption" :disabled="busy"
                @change="ouvrirSeance($event.target.value)">
          <option v-for="s in seances" :key="s.name" :value="s.name">{{ frDate(s.session_date) }} · {{ s.status }}</option>
        </select>
      </label>
    </header>
    <div role="status" aria-live="polite">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    </div>

    <!-- ⚠️ LE SEUL DISPOSITIF DU SYSTÈME QUI INTERVIENT PENDANT QU'ON PEUT ENCORE
         AGIR — tout le reste constate. L'écran reste un procès-verbal. -->
    <StateBanner variant="error" lead="Le conseil ne prononce aucune décision.">
      Ni progression, ni redoublement, ni exclusion : il constate, il alerte, il préconise. Les
      décisions appartiennent au jury de fin d'année, à qui <b class="font-semibold">toutes</b> les
      préconisations de cette séance seront transmises —
      <router-link :to="{ name: 'council-preconisations' }" class="font-semibold">par affichage permanent</router-link>,
      non par un envoi qui les figerait.
    </StateBanner>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Lecture impossible' : sansSemestre ? 'Aucun semestre choisi' : 'Aucune séance'"
                :message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : sansSemestre ? 'Choisissez le semestre dans le bandeau du contexte : une séance du conseil appartient à un semestre.' : 'Aucune séance n’est préparée pour ce semestre. La préparation se fait depuis la liste des candidats.'"
                :rows="5" :row-height="56" :skeleton-widths="[180, 240, 120]"
                @retry="reload" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <div>
        <!-- MANDAT-12 (S-17) : l'ordre du jour est CELUI DU SERVEUR ; il n'y a pas d'heure d'examen
             (aucun champ ne la porte) : la séance se tient en une fois, à la clôture (Q5 de la PC1). -->
        <WorkQueue title="Ordre du jour" :items="agendaItems" :selected-id="selectedId"
                   :total="data.agenda.length" state="ready" @select="select" />
        <p class="mt-3 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
          Une <b class="font-semibold text-ln-gray-900">absence non justifiée</b> à la convocation est
          portée au jury de fin d'année — c'est le seul effet automatique de la séance. La convocation
          est notifiée dans l'espace de l'étudiant : il la voit et peut justifier son absence.
        </p>
      </div>

      <div class="flex flex-col gap-4">
        <!-- L'état de la séance et l'acte qui la fait avancer : convoquer (EM), tenir (DE). -->
        <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="flex flex-wrap items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div class="mr-auto">
              <h3 class="text-[14px] font-semibold text-ln-gray-900">{{ STEP[data.status].title }}</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">{{ STEP[data.status].text }}</p>
            </div>
            <StatusPill :status="STEP[data.status].tone" :label="data.status" />
          </header>

          <div v-if="data.status === 'Brouillon'" class="px-4 py-3">
            <template v-if="data.can_convoke">
              <!-- MANDAT-14 (D-FRONT-CONFIRMATION-CONSEIL-01) : convoquer engage — une confirmation redit le compte. -->
              <button v-if="confirming !== 'convoke'" type="button" class="ln-btn-primary" :disabled="busy || !seanceDuContexte"
                      @click="confirming = 'convoke'">
                {{ data.agenda.length >= 2 ? 'Convoquer les ' + data.agenda.length + ' étudiants…' : 'Convoquer l’étudiant…' }}
              </button>
              <div v-else class="rounded-md-ln border border-ln-gray-300 bg-white p-3" role="alertdialog" aria-label="Convoquer">
                <p class="text-body-sm text-ln-gray-900">
                  <b class="font-semibold">{{ nb(data.agenda.length, 'étudiant', 'étudiants') }}</b>
                  {{ data.agenda.length >= 2 ? 'recevront' : 'recevra' }} la convocation au conseil du {{ dateLabel }}.
                  La convocation part aux intéressés ; elle ne se reprend pas.
                </p>
                <div class="mt-2 flex justify-end gap-2">
                  <button type="button" class="ln-btn-secondary" @click="confirming = ''">Annuler</button>
                  <button type="button" class="ln-btn-primary" :disabled="busy || !seanceDuContexte" @click="convoke">Convoquer</button>
                </div>
              </div>
            </template>
            <p v-else class="text-caption text-ln-gray-500">{{ data.convoke_blocked_reason }}</p>
          </div>

          <div v-else-if="data.status === 'Convoquée'" class="px-4 py-3">
            <template v-if="data.can_close">
              <p class="mb-2 text-caption leading-relaxed text-ln-gray-600">
                Tenir la séance constate, pour chaque convoqué, sa présence — et pour un absent, si son absence
                est <b class="font-semibold">non justifiée</b> (portée au jury). Une observation peut accompagner chaque ligne.
              </p>
              <!-- D-FRONT-LARGEURS-ETROITES-01 : en étroit, le tableau défile dans son cadre au lieu d'écraser ses colonnes. -->
              <div class="overflow-x-auto">
              <table class="w-full min-w-[560px] table-fixed border-collapse text-body-sm">
                <thead>
                  <tr>
                    <th :class="headTh" class="!text-left">Étudiant</th>
                    <th :class="headTh" class="!text-left">Présence constatée</th>
                    <th :class="headTh" class="!text-left">Observation</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="a in data.agenda" :key="a.student">
                    <td :class="bodyTd" class="!text-left">{{ a.student_name }}</td>
                    <td :class="bodyTd" class="!text-left">
                      <select v-model="attendance[a.student].presence" :aria-label="'Présence de ' + a.student_name"
                              class="h-9 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-caption">
                        <option value="" disabled>—</option>
                        <option value="present">Présent</option>
                        <option value="absent_justifie">Absent, justifié</option>
                        <option value="absent_non_justifie">Absent, non justifié</option>
                      </select>
                    </td>
                    <td :class="bodyTd" class="!text-left">
                      <input v-model="attendance[a.student].notes" type="text" :aria-label="'Observation sur ' + a.student_name"
                             class="h-9 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-caption" placeholder="Facultatif" />
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-3">
                <p class="mr-auto text-caption text-ln-gray-500">
                  {{ unset ? nb(unset, 'présence', 'présences') + ' à constater avant de tenir la séance.' : 'Une séance tenue ne se modifie plus : elle est la source que lit le jury.' }}
                </p>
                <button v-if="confirming !== 'hold'" type="button" class="ln-btn-primary"
                        :disabled="!!unset || busy || !seanceDuContexte" @click="confirming = 'hold'">Tenir la séance…</button>
              </div>
              <!-- MANDAT-14 (D-FRONT-CONFIRMATION-CONSEIL-01) : tenir la séance fige les présences que lit le jury — la
                   confirmation redit les comptes constatés, sans motif. -->
              <div v-if="confirming === 'hold'" class="mt-3 rounded-md-ln border border-ln-gray-300 bg-white p-3"
                   role="alertdialog" aria-label="Tenir la séance">
                <p class="text-body-sm text-ln-gray-900">
                  {{ nb(counts.present, 'présent', 'présents') }},
                  {{ nb(counts.justified, 'absent justifié', 'absents justifiés') }},
                  <b class="font-semibold">{{ nb(counts.unjustified, 'absent non justifié', 'absents non justifiés') }}</b>
                  {{ counts.unjustified >= 2 ? 'portés' : counts.unjustified === 1 ? 'porté' : '' }}{{ counts.unjustified ? ' au jury' : '' }}.
                  Une séance tenue ne se modifie plus.
                </p>
                <div class="mt-2 flex justify-end gap-2">
                  <button type="button" class="ln-btn-secondary" @click="confirming = ''">Annuler</button>
                  <button type="button" class="ln-btn-primary" :disabled="busy || !seanceDuContexte" @click="hold">Tenir la séance</button>
                </div>
              </div>
            </template>
            <p v-else class="text-caption leading-relaxed text-ln-gray-500">
              <b class="font-semibold text-ln-gray-700">Tenir la séance est indisponible :</b> {{ data.close_blocked_reason }}
            </p>
          </div>

          <div v-else class="px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
            Tenue le {{ frDate(data.held_on) }} par <b class="font-semibold text-ln-gray-900">{{ data.chair?.label }}</b>.
            {{ absentCount === 0 ? 'Aucune absence non justifiée portée au jury.'
              : nb(absentCount, 'absence non justifiée portée', 'absences non justifiées portées') + ' au jury.' }}
          </div>
        </section>

        <ObjectPanel v-if="subject" :title="subject.student_name" :subtitle="subject.student" :state="'ready'">
          <template #header-right>
            <StatusPill :status="PRESENCE[subject.presence || 'none'].tone" :label="PRESENCE[subject.presence || 'none'].label" />
          </template>
          <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
            Pourquoi il est convoqué
            <span class="normal-case tracking-normal text-ln-warning">— instantané figé à la préparation, non délibéré</span>
          </h4>
          <p class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-body-sm text-ln-gray-900">{{ subject.criteria_snapshot }}</p>
          <p class="mt-2 text-caption text-ln-gray-500">
            Les critères sont ceux du jour de la préparation (Art. 32.2) ; le calcul du jour de séance peut différer — l'instantané fait foi.
          </p>
          <p v-if="subject.notes" class="mt-3 text-body-sm text-ln-gray-900"><b class="font-semibold">Observation :</b> {{ subject.notes }}</p>
          <h4 class="mb-2 mt-5 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Préconisations rendues pour cette séance</h4>
          <ul v-if="subject.preconisation_list.length" class="rounded-md-ln border border-ln-gray-200 px-4 py-2">
            <li v-for="p in subject.preconisation_list" :key="p.name" class="flex items-center gap-3 py-1.5 text-caption">
              <span class="font-mono text-[11px] text-ln-gray-500">{{ p.name }}</span>
              <span class="text-ln-gray-900">{{ p.kind }}</span>
              <StatusPill class="ml-auto" status="propose" :label="p.status" />
            </li>
          </ul>
          <p v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-4 py-3 text-caption text-ln-gray-500">
            Aucune préconisation pour cet étudiant. Examiner sans préconiser est un résultat valable — et c'est le cas majoritaire.
          </p>
          <div class="mt-3 flex flex-wrap items-center gap-3 text-caption">
            <button v-if="peutPreconiser" type="button" class="ln-btn-secondary" :disabled="busy || !seanceDuContexte"
                    @click="addError = ''; fait = ''; addOpen = true">Ajouter une préconisation…</button>
            <router-link :to="{ name: 'council-preconisations' }" class="font-semibold text-ln-blue-600">Suivre les préconisations de l'année</router-link>
          </div>
        </ObjectPanel>
      </div>
    </div>

    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" class="mt-4" />

    <PreconisationForm v-if="addOpen && subject" :sujet="subject" :seance="dateLabel" :error="addError" :busy="busy"
                       @cancel="addOpen = false" @submit="preconiser" />
  </div>
</template>

<script setup>
/**
 * Grappe 8 · écran N9 du lot 7 — la séance, sur le contrat S-17 (MANDAT-12, maquette M5 validée PC1B).
 *
 * Ce que l'écran ne fait plus : afficher une heure d'ouverture, une heure d'examen, une filière ou un
 * président que rien ne porte (Q4 de la PC1 — ils sont déclarés `unavailable` par le serveur, jamais
 * inventés) ; offrir « Enregistrer et passer au suivant » ou « Examiner sans préconisation », qui
 * n'avaient aucun verbe serveur (Q5 — la séance se TIENT en une fois, présences de tout l'ordre du jour).
 * Ce qu'il fait : convoquer (EM, Q6 — l'acte révélé), tenir (DE), et dire pourquoi un acte est
 * indisponible avec la phrase du SERVEUR (`close_blocked_reason`, `convoke_blocked_reason`) — y compris
 * avant la date de la séance (C7 de la PC1B).
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ObjectPanel, StateBanner, StatusPill, WorkQueue, headTh, bodyTd } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { useSession } from '../composables/useSession.js';
import PreconisationForm from './council/PreconisationForm.vue';
import { getCouncilSession, convokeCouncilSession, closeCouncilSession, addCouncilPreconisation } from '../api/council.js';

const { can } = useSession();
const { params } = useAcademicContext();
const res = useResource(getCouncilSession, { isEmpty: (d) => !d?.agenda?.length });
// MANDAT-33 (relecture G4 du lot D, constat 2) : sans semestre, aucune lecture ne part — l'écran le dit, au lieu d'un
// squelette sans fin (annoncé « Chargement en cours » pour toujours).
const sansSemestre = computed(() => !params.value?.term);
const state = computed(() => (sansSemestre.value ? 'empty' : res.state.value));
const selectedId = ref(null);
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture de la séance.
const { jouer } = useActe(busy);
const contexteCourant = () => ({ academic_year: params.value.academic_year, term: params.value.term });
/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : la séance montrée est-elle celle de l'année et du semestre du contexte ?
 * Relecture G4 du lot D (constat haut) : les paramètres envoyés ne suffisent pas — une séance se relit par son NOM
 * (`get_cps_session`), quel que soit le semestre envoyé ; « Réessayer » sous un semestre neuf relisait la séance
 * d'avant, et la garde la disait du contexte. La séance lue porte son semestre (`academic_term`) : il doit être celui
 * du contexte.
 */
const seanceDuContexte = computed(() => memeContexte(res.dataParams.value, contexteCourant())
  && !!res.data.value && res.data.value.academic_term === params.value.term);
const actError = ref('');
const attendance = reactive({});

const data = computed(() => res.data.value || { agenda: [], status: 'Brouillon' });
const subject = computed(() => data.value.subject || null);

const STEP = {
  Brouillon: { title: 'Séance en préparation', text: 'L’ordre du jour s’ajuste tant que la séance n’est pas convoquée.', tone: 'brouillon' },
  Convoquée: { title: 'Séance convoquée', text: 'Les étudiants ont été notifiés ; la date ne se modifie plus.', tone: 'propose' },
  Tenue: { title: 'Séance tenue', text: 'Un fait : le jury lit cette source.', tone: 'valide' },
};
const PRESENCE = {
  present: { label: 'Présent', tone: 'valide' },
  absent_justifie: { label: 'Absent, justifié', tone: 'brouillon' },
  absent_non_justifie: { label: 'Absent, non justifié', tone: 'suspendue' },
  none: { label: 'Présence non constatée', tone: 'brouillon' },
};

/** P16 (MANDAT-14) : une date ISO (2026-09-10) à la française (« 10 sept. 2026 », « 1er ») — affichage seul. */
function frDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return iso || '…';
  return new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`)
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/^1 /, '1er ');
}
/** P16 : un nombre et son nom, accordés (« 1 étudiant », « 3 étudiants ») — jamais « étudiant(s) ». */
const nb = (n, un, plusieurs) => `${n} ${Number(n) >= 2 ? plusieurs : un}`;
const dateLabel = computed(() => frDate(data.value.date));
const agendaItems = computed(() => data.value.agenda.map((a) => ({
  id: a.student,
  title: a.student_name,
  subtitle: (a.convoked_on ? 'Convoqué le ' + frDate(a.convoked_on) : 'Non convoqué') + ' · ' + PRESENCE[a.presence || 'none'].label
    + (a.preconisations ? ' · ' + nb(a.preconisations, 'préconisation', 'préconisations') : ''),
  status: PRESENCE[a.presence || 'none'].tone,
  statusLabel: PRESENCE[a.presence || 'none'].label,
})));
// MANDAT-14 (D-FRONT-CONFIRMATION-CONSEIL-01) : la confirmation ouverte (« convoke », « hold ») et les comptes qu'elle redit.
const confirming = ref('');
const counts = computed(() => {
  const rows = data.value.agenda.map((a) => attendance[a.student]?.presence);
  return { present: rows.filter((p) => p === 'present').length,
    justified: rows.filter((p) => p === 'absent_justifie').length,
    unjustified: rows.filter((p) => p === 'absent_non_justifie').length };
});
const subtitle = computed(() => {
  if (state.value !== 'ready') return state.value === 'loading' ? 'Chargement de la séance' : state.value === 'error' ? 'Lecture impossible' : '';
  const d = data.value;
  return [
    d.convoked ? nb(d.convoked, 'étudiant convoqué', 'étudiants convoqués') : nb(d.agenda.length, 'étudiant', 'étudiants') + ' à convoquer',
    d.status === 'Tenue' ? nb(d.examined_count, 'examiné', 'examinés') : null,
    d.chair ? 'tenue par ' + d.chair.label : 'présidée par le directeur des études qui tient la séance',
  ].filter(Boolean).join(' · ');
});
const unset = computed(() => data.value.agenda.filter((a) => !attendance[a.student]?.presence).length);
const absentCount = computed(() => data.value.agenda.filter((a) => a.presence === 'absent_non_justifie').length);

// Revue de code MANDAT-12 (bas 10) : les présences saisies appartiennent à UNE séance — un changement de séance (autre
// semestre, autre nom) les efface, sinon une présence constatée en S1 se reporterait sur le même étudiant en S2.
const attendanceFor = ref(null);
watch(() => [data.value.name, data.value.agenda], ([name, rows]) => {
  if (name !== attendanceFor.value) { for (const k of Object.keys(attendance)) delete attendance[k]; attendanceFor.value = name; }
  for (const a of rows) if (!attendance[a.student]) attendance[a.student] = { presence: a.presence || '', notes: '' };
}, { immediate: true });

// MANDAT-33 (relecture G4 du lot D) : un sujet ne se choisit que dans la séance du contexte — sinon, son nom
// relirait la séance d'un autre semestre sous celui-ci.
function select(student) {
  if (!seanceDuContexte.value) { loadForContext(); return; }
  selectedId.value = student;
  res.load({ ...params.value, name: data.value.name, student });
}
/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : la relecture d'un acte vise le contexte d'APRÈS l'acte. Avant : un acte
 * en vol, puis un changement de semestre ; la relecture de l'acte relisait la séance d'avant par son nom, la lecture du
 * nouveau semestre était jetée comme périmée, et la séance d'avant restait sous le nouveau contexte, avec « Tenir la
 * séance ». Si le contexte a changé pendant l'acte, c'est la séance du nouveau semestre qui est lue.
 */
async function act(fn) {
  actError.value = '';
  if (!seanceDuContexte.value) return;
  const avant = contexteCourant();
  const seance = data.value.name;
  try {
    // Relecture G4 du lot D : la séance de l'acte n'est relue par son nom que si le contexte n'a pas bougé ET qu'elle
    // est encore la séance montrée ; sinon, la séance du semestre courant (un aller-retour de contexte pendant l'acte
    // laissait une autre séance à l'écran, relue par SON nom sous ce semestre).
    await jouer(async () => { await fn(); confirming.value = ''; },
      () => (memeContexte(avant, contexteCourant()) && data.value.name === seance ? reload() : loadForContext()));
  } catch (e) {
    // Relecture G4 du lot D (constat 3) : le refus d'un acte sur un autre semestre ne se dit pas sous celui-ci.
    if (memeContexte(avant, contexteCourant())) actError.value = e.message || 'Acte refusé.';
  }
}
/* S2 — MANDAT-41 : la préconisation rendue par la séance. L'écran renvoyait à la liste de l'année en la disant « rattachée à
   cette séance » ; rien ne l'y rattachait, et la rubrique restait vide. Elle se rend pendant la séance (le jour venu) ou
   après, jamais avant. */
const seances = computed(() => (seanceDuContexte.value && data.value.sessions) || []);
const addOpen = ref(false);
const addError = ref('');
const fait = ref('');
const peutPreconiser = computed(() => can('hold:council') && !!subject.value
  && (data.value.status === 'Tenue' || (data.value.status === 'Convoquée' && data.value.can_close)));
function ouvrirSeance(name) {
  selectedId.value = null; confirming.value = ''; actError.value = ''; fait.value = ''; addOpen.value = false;
  return res.load({ ...params.value, name });
}
async function preconiser(payload) {
  if (!seanceDuContexte.value) return;
  addError.value = '';
  const seance = data.value.name;
  const qui = subject.value.student_name;
  try {
    await jouer(async () => {
      await addCouncilPreconisation({ ...payload, academic_term: data.value.academic_term, source_session: seance });
      addOpen.value = false;
      if (data.value.name === seance) fait.value = qui + ' : préconisation « ' + payload.kind + ' » rattachée à cette séance.';
    }, () => (data.value.name === seance ? reload() : undefined));
  } catch (e) { addError.value = e.message || 'L’ajout a échoué.'; }
}
function convoke() {
  const name = data.value.name;
  act(() => convokeCouncilSession({ name }));
}
function hold() {
  const name = data.value.name;
  const presences = data.value.agenda.map((a) => ({
    student: a.student,
    present: attendance[a.student].presence === 'present' ? 1 : 0,
    unjustified_absence: attendance[a.student].presence === 'absent_non_justifie' ? 1 : 0,
    notes: attendance[a.student].notes || undefined,
  }));
  act(() => closeCouncilSession({ name, attendance: presences }));
}
// MANDAT-33 (relecture G4 du lot D, constat haut) : la relecture (« Réessayer », après un acte) ne passe le nom de la
// séance montrée que si elle est celle du contexte ; sinon, la séance du semestre courant.
function reload() {
  if (!params.value.term) return undefined;
  if (!seanceDuContexte.value) return loadForContext();
  return res.load({ ...params.value, name: data.value.name || undefined, student: selectedId.value || undefined });
}
// Revue adversariale MANDAT-12 (M8) : un CHANGEMENT DE CONTEXTE relit la séance du nouveau semestre — sans le nom
// de la séance affichée (qui appartient à l'ancien), et sans sujet choisi. MANDAT-33 : jamais sans semestre ; le
// refus d'un acte sur l'autre semestre se ferme (relecture G4 du lot D, constat 3).
function loadForContext() {
  selectedId.value = null; confirming.value = ''; actError.value = ''; fait.value = ''; addOpen.value = false;
  if (!params.value.term) return undefined;
  return res.load({ ...params.value });
}
onMounted(() => { loadForContext(); });
watch(params, loadForContext);
</script>

<template>
  <div>
    <StructureTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Calendrier académique</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Calendrier académique</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-if="can('write:calendar')" type="button" class="ln-btn-primary" @click="open('year')">
          + Ouvrir une année
        </button>
      </div>
    </header>

    <!-- S2 — MANDAT-41, lot 16 : un férié s'ajoute au bas de la page ; ce que l'acte a fait vient sous les yeux. -->
    <div ref="annonces" class="scroll-mt-28" aria-live="polite">
      <StateBanner v-if="ecart" variant="warning" lead="À vérifier." :text="ecart" />
      <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />
      <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
    </div>

    <CharpenteForm v-if="form === 'year'" name="cal-year" title="Ouvrir une année académique"
                   subtitle="Le nom de l'année se déduit de ses dates (2027-2028). Une année ne chevauche jamais une autre (RUN-05)."
                   :fields="YEAR_FIELDS" confirm-label="Ouvrir l'année" :error="formError" :busy="busy"
                   footnote="Les semestres et les fériés s'ajoutent ensuite, dans l'année."
                   @cancel="close" @submit="ouvrirAnnee(withYearName($event))" />
    <CharpenteForm v-if="form === 'term'" name="cal-term" :title="'Ajouter un semestre — ' + (selected?.name || '')"
                   subtitle="Le numéro du semestre (S1, S2…) porte sa parité : impair au premier semestre, pair au second."
                   :fields="TERM_FIELDS" confirm-label="Ajouter le semestre" :error="formError" :busy="busy"
                   footnote="Un semestre sans numéro est refusé : sa parité ne se devine pas."
                   @cancel="close" @submit="submit(createAcademicTerm, { ...$event, year: selected.name })" />
    <CharpenteForm v-if="form === 'holiday'" name="cal-holiday" :title="'Ajouter un jour férié — ' + (selected?.name || '')"
                   :subtitle="'Un férié retire un jour ouvré : il décale les délais de droit qui se comptent en jours ouvrés. Dates de l’année : du ' + shortDate(selected?.year_start_date) + ' au ' + shortDate(selected?.year_end_date) + '.'"
                   :fields="HOLIDAY_FIELDS" confirm-label="Ajouter le férié" :error="formError" :busy="busy"
                   footnote="Les fêtes mobiles (Pâques, Tabaski…) se saisissent chaque année."
                   @cancel="close" @submit="submit(addHoliday, { ...$event, year: selected.name }, seancesDuFerie)" />

    <!-- S1 — MANDAT-40 (B-5) : les dates d'une année, d'un semestre. Le nom désigne l'objet partout : il se lit. -->
    <CharpenteForm v-if="editing" :key="editing.key" :name="editing.key" :title="editing.title" :subtitle="editing.subtitle"
                   :fields="editing.fields" confirm-label="Enregistrer" refusal-lead="Modification refusée." modification
                   :error="formError" :busy="busy" :footnote="editing.footnote"
                   @cancel="editing = null" @submit="submitEdit" />

    <div v-if="removing" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <ReasonStep class="w-full max-w-lg" name="cal-remove-holiday"
                  :title="'Retirer le férié du ' + longDate(removing.holiday_date)"
                  :subtitle="removing.description + ' — les délais déjà calculés ne bougent pas ; les suivants comptent ce jour comme ouvré.'"
                  reason-label="Motif du retrait" :reason-groups="REMOVE_REASONS"
                  detail-label="Précision" confirm-label="Retirer le férié" confirm-kind="danger" :busy="busy"
                  @cancel="removing = null" @submit="submitRemove" />
    </div>

    <div v-if="designating" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <ReasonStep class="w-full max-w-lg" name="cal-current-year"
                  :title="'Désigner ' + selected.name + ' comme année courante'"
                  subtitle="Tous les écrans s'ouvrent sur l'année courante, et les procédures qui en dépendent (gel, conseils, clôture) la lisent. L'année courante actuelle est conservée, elle n'est pas close."
                  reason-label="Motif" :reason-groups="CURRENT_REASONS" detail-label="Précision"
                  confirm-label="Désigner l'année courante" :busy="busy"
                  @cancel="designating = false" @submit="submitCurrent" />
    </div>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[320px_1fr]">
      <WorkQueue title="Années académiques" :items="queueItems" :selected-id="selectedId" :total="queueItems.length"
                 :state="state === 'denied' ? 'loading' : state" :state-title="state === 'error' ? 'Lecture impossible' : 'Aucune année académique'"
                 :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucune année n’est ouverte. Rien ne fonctionne sans année courante (RUN-06) : ouvrez la première année, puis désignez-la.'"
                 @select="selectedId = $event" @retry="load" />

      <section v-if="selected">
        <div class="mb-4 flex flex-wrap items-stretch gap-6 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
          <div v-for="b in totals" :key="b.label" class="flex flex-col gap-0.5">
            <span class="tabular text-[20px] font-bold leading-tight text-ln-gray-900">{{ b.value }}</span>
            <span class="text-caption text-ln-gray-500">{{ b.label }}</span>
          </div>
          <div class="ml-auto flex flex-col items-end justify-center gap-2">
            <StatusPill :status="yearStatus(selected).status" :label="yearStatus(selected).label" />
            <button v-if="can('write:calendar') && !selected.is_current && !selected.closed" type="button"
                    class="ln-btn-secondary" :disabled="busy" @click="designating = true">Désigner comme année courante…</button>
            <button v-if="writable" type="button" class="ln-btn-secondary" :disabled="busy" @click="editYear">Modifier les dates…</button>
          </div>
        </div>

        <StateBanner v-if="selected.closed" variant="info" lead="Année close."
                     text="Ses semestres et ses fériés se lisent ; ils ne se modifient plus. Une réouverture motivée se fait à l'écran de clôture." />

        <!-- Semestres -->
        <div class="mb-2 mt-2 flex items-center gap-3">
          <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Semestres et périodes</h4>
          <button v-if="writable" type="button" class="ln-btn-secondary ml-auto" @click="open('term')">+ Ajouter un semestre</button>
        </div>
        <!-- Revue de design : plus de hauteur bornée — l'année porte jusqu'à 18 semestres (S1 et semestres de
             parcours), et la barre de défilement masquée par le système cachait les dix derniers. -->
        <DenseTable :state="selected.terms.length ? 'ready' : 'empty'" :row-height="40" max-height="none"
                    state-title="Aucun semestre" state-message="Cette année n'a pas encore de semestre. Les inscriptions, les groupes et les épreuves s'y rattachent.">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Semestre</th>
              <th :class="headTh" class="!text-left">Parité</th>
              <th :class="headTh">Début</th>
              <th :class="headTh">Fin</th>
              <th :class="headTh">Jours ouvrés</th>
              <th v-if="writable" :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="t in selected.terms" :key="t.name">
              <td :class="bodyTd" class="!text-left font-semibold">{{ t.term_name }}</td>
              <td :class="bodyTd" class="!text-left">
                <StatusPill v-if="t.parity" status="valide" :label="t.parity === 'impair' ? 'Impair' : 'Pair'" />
                <StatusPill v-else status="incomplete" label="Parité absente"
                            hint="Le nom ne porte pas de numéro S1, S2… : les règles qui dépendent de la parité ne s'appliquent pas à cette période." />
              </td>
              <td :class="bodyTd">{{ shortDate(t.term_start_date) }}</td>
              <td :class="bodyTd">{{ shortDate(t.term_end_date) }}</td>
              <td :class="bodyTd">{{ t.working_days ?? 'non calculé' }}</td>
              <td v-if="writable" :class="bodyTd">
                <button type="button" :disabled="busy" :aria-label="'Modifier les dates de ' + t.term_name"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="editTerm(t)">Modifier…</button>
              </td>
            </tr>
          </template>
          <template #legend>
            <span>Jours ouvrés, fériés déduits ; « non calculé » : aucun calendrier de jours fériés ne couvre ces dates.</span>
          </template>
        </DenseTable>

        <!-- Fériés -->
        <div class="mb-2 mt-6 flex flex-wrap items-center gap-3">
          <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Jours fériés de l'année</h4>
          <StatusPill v-if="inForce" status="valide" label="En vigueur pour les délais" />
          <StatusPill v-else-if="!selected.closed" status="propose" label="Préparés — pas encore en vigueur" />
          <button v-if="writable" type="button" class="ln-btn-secondary ml-auto" @click="open('holiday')">+ Ajouter un férié</button>
        </div>
        <p v-if="!inForce && !selected.closed" class="mb-2 text-caption leading-relaxed text-ln-gray-500">
          <template v-if="cal?.holiday_list_in_force">
            Les délais en jours ouvrés lisent aujourd'hui la liste <b class="font-semibold">{{ cal.holiday_list_in_force }}</b>.
            Ceux de cette année seront lus dès qu'elle commencera.
          </template>
          <template v-else>
            Aucun calendrier de jours fériés ne couvre aujourd'hui : les délais en jours ouvrés sont refusés tant qu'il manque.
          </template>
        </p>
        <!-- Revue MANDAT-10 (constat 1) : sans liste propre, ce sont les fériés de la liste du site qui font foi pour
             l'année. Le premier ajout ou retrait crée la liste de l'année, qui les reprend tous. -->
        <p v-if="inheritedFromSite" class="mb-2 text-caption leading-relaxed text-ln-gray-500">
          Ces fériés viennent de la liste du site. Ajouter ou retirer un férié crée la liste propre de l'année, qui les reprend ;
          la liste du site n'est pas modifiée.
        </p>
        <DenseTable :state="selected.holidays.length ? 'ready' : 'empty'" :row-height="40" max-height="360px"
                    state-title="Aucun jour férié"
                    :state-message="selected.closed ? 'Les fériés de cette année close ne sont pas conservés à part.' : 'Aucun férié n’est saisi : les délais en jours ouvrables de cette année (démission, mise en demeure, appel) sont refusés tant qu’il en manque.'">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Date</th>
              <th :class="headTh" class="!text-left">Fête</th>
              <!-- Revue de design : la colonne d'action n'existe que pour qui peut retirer (une colonne vide
                   décalait le tableau pour les lecteurs). -->
              <th v-if="writable" :class="headTh"></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="h in selected.holidays" :key="h.holiday_date">
              <td :class="bodyTd" class="!text-left">{{ longDate(h.holiday_date) }}</td>
              <td :class="bodyTd" class="!text-left">{{ h.description }}</td>
              <td v-if="writable" :class="bodyTd">
                <button type="button" :disabled="busy"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="removing = h">Retirer…</button>
              </td>
            </tr>
          </template>
        </DenseTable>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Étape 1 de la boucle · le CALENDRIER ACADÉMIQUE (MANDAT-10, E3', maquette).
 *
 * Une année, ses semestres (et leur parité), ses jours fériés — et laquelle est l'année COURANTE. Trois faits
 * qu'aucun autre écran ne pose, et dont tous dépendent : sans année courante rien ne s'ouvre (RUN-06), sans fériés
 * les délais en jours ouvrés sont faux (RUN-01), un semestre sans numéro n'a pas de parité (DC-CH-2).
 *
 * Droits : lecture `read:structure` (tout le staff) ; écriture `write:calendar` (Gestionnaire académique). Règle 3 :
 * un lecteur sans le droit ne voit AUCUN bouton d'acte — ni grisé, ni « bientôt ».
 *
 * Choix laissés à la MOA (note de maquette) : (a) les fériés portés par l'année ; (b) l'année courante désignée
 * ici ou par la seule clôture ; (d) le numéro `S<n>` imposé au nom du semestre.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { WorkQueue, DenseTable, StatusPill, StateBanner, ReasonStep, headTh, bodyTd } from '../components/index.js';
import CharpenteForm from './structure/CharpenteForm.vue';
import StructureTabs from './structure/StructureTabs.vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useSession } from '../composables/useSession.js';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  getAcademicCalendar, createAcademicYear, createAcademicTerm, addHoliday, removeHoliday, setCurrentAcademicYear,
} from '../api/charpente.js';
import { updateAcademicYear, updateAcademicTerm } from '../api/structure.js';
import { constat } from './structure/saisie.js';
import { motifEnClair } from './motif.js';

const { can } = useSession();
const contexte = useAcademicContext();
const res = useResource(getAcademicCalendar, { isEmpty: (d) => !d?.years?.length });

/** Le nom d'une année se lit dans ses dates (2027-2028) : le serveur l'exige, l'écran ne le fait pas saisir. */
function withYearName(v) {
  return { ...v, academic_year_name: v.year_start_date.slice(0, 4) + '-' + v.year_end_date.slice(0, 4) };
}
const state = res.state;
const cal = computed(() => res.data.value || null);
const years = computed(() => cal.value?.years || []);
const selectedId = ref(null);
const selected = computed(() => years.value.find((y) => y.name === selectedId.value) || null);

const form = ref('');
const formError = ref('');
const actError = ref('');
const done = ref('');
const busy = ref(false);
const removing = ref(null);
const designating = ref(false);

const writable = computed(() => can('write:calendar') && !!selected.value && !selected.value.closed);
// Revue MANDAT-10 (constat 4) : le serveur dit si les fériés de l'année font foi aujourd'hui (`holidays_in_force`) ;
// l'écran comparait `holiday_list` à la liste en vigueur, et `null === null` annonçait « en vigueur » une année sans
// liste un jour où aucun calendrier n'était posé. Repli sur l'ancienne comparaison, jamais vraie sur deux absences.
const inForce = computed(() => {
  const y = selected.value;
  if (!y) return false;
  if (typeof y.holidays_in_force === 'boolean') return y.holidays_in_force;
  return !!y.holiday_list && y.holiday_list === cal.value?.holiday_list_in_force;
});
const inheritedFromSite = computed(() => selected.value?.holiday_source === 'site');

function yearStatus(y) {
  if (y.closed) return { status: 'echue', label: 'Close' };
  if (y.is_current) return { status: 'valide', label: 'Année courante' };
  return { status: 'propose', label: 'Ouverte' };
}

const queueItems = computed(() => years.value.map((y) => ({
  id: y.name,
  title: y.name,
  subtitle: shortDate(y.year_start_date) + ' → ' + shortDate(y.year_end_date) + ' · ' + y.terms.length + ' semestre'
    + (y.terms.length > 1 ? 's' : '') + ' · ' + y.holidays.length + ' férié' + (y.holidays.length > 1 ? 's' : ''),
  status: yearStatus(y).status,
  statusLabel: yearStatus(y).label,
})));

const subtitle = computed(() => (state.value === 'empty' ? 'Aucune année ouverte' : state.value === 'error' ? 'Lecture impossible' : state.value !== 'ready' ? 'Chargement du calendrier'
  : years.value.length + (years.value.length > 1 ? ' années' : ' année') + ' · année courante ' + (cal.value?.current_academic_year || 'non désignée')));

const totals = computed(() => {
  const y = selected.value;
  if (!y) return [];
  return [
    { value: shortDate(y.year_start_date), label: 'Début' },
    { value: shortDate(y.year_end_date), label: 'Fin' },
    { value: y.terms.length, label: 'Semestres et périodes' },
    { value: y.holidays.length, label: 'Jours fériés' },
  ];
});

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
function shortDate(d) {
  if (!d) return 'non renseignée';
  const [y, m, j] = d.split('-').map(Number);
  return j + ' ' + MONTHS[m - 1] + ' ' + y;
}
function longDate(d) {
  if (!d) return 'non renseignée';
  return DAYS[new Date(d + 'T00:00:00').getDay()] + ' ' + shortDate(d);
}

/* Champs — au contrat proposé au serveur (api/charpente.js). */
const YEAR_FIELDS = [
  { key: 'year_start_date', label: 'Premier jour', type: 'date', required: true },
  { key: 'year_end_date', label: 'Dernier jour', type: 'date', required: true,
    live: (f) => (f.year_start_date && f.year_end_date && f.year_end_date <= f.year_start_date
      ? { text: 'La fin précède le début.', tone: 'error' }
      : f.year_start_date && f.year_end_date
        ? { text: 'Nom : ' + f.year_start_date.slice(0, 4) + '-' + f.year_end_date.slice(0, 4), tone: 'ok' } : null) },
];
const TERM_FIELDS = [
  { key: 'term_name', label: 'Nom du semestre', required: true, placeholder: 'S1, S2, LIS-S5-COM…',
    live: (f) => {
      if (!f.term_name) return null;
      // Revue MANDAT-10 (constat 6) : la MÊME règle que le serveur (`_SEMESTER_CODE_RE` : \bS(\d{1,2})\b, casse
      // ignorée) — « s1 » était refusé ici et accepté au serveur, « BTS1 » annoncé valide ici et refusé au serveur.
      const m = /\bS(\d{1,2})\b/i.exec(f.term_name);
      return m ? { text: 'Parité lue : ' + (Number(m[1]) % 2 ? 'impair' : 'pair') + ' (S' + m[1] + ').', tone: 'ok' }
        : { text: 'Aucun numéro S1, S2… dans le nom : la parité ne se devine pas.', tone: 'error' };
    } },
  { key: 'term_start_date', label: 'Premier jour', type: 'date', required: true },
  { key: 'term_end_date', label: 'Dernier jour', type: 'date', required: true },
];
// K1 : la date est bornée aux dates de l'année — dite à la saisie, refusée au serveur.
const HOLIDAY_FIELDS = computed(() => [
  { key: 'holiday_date', label: 'Date', type: 'date', required: true,
    live: (f) => {
      const y = selected.value;
      if (!f.holiday_date || !y) return null;
      return f.holiday_date < y.year_start_date || f.holiday_date > y.year_end_date
        ? { text: 'Hors de l’année ' + y.name + ' (du ' + shortDate(y.year_start_date) + ' au ' + shortDate(y.year_end_date) + ') : un férié s’ajoute à l’année qui le contient.', tone: 'error' }
        : null;
    } },
  { key: 'description', label: 'Fête', required: true, placeholder: 'Ex. Fête de l’Indépendance' },
]);
const REMOVE_REASONS = [{ key: 'r', label: 'Motif', options: [
  { value: 'erreur', label: 'Erreur de saisie' },
  { value: 'deplace', label: 'Fête déplacée par décret' },
  { value: 'autre', label: 'Autre — à préciser' },
] }];
const CURRENT_REASONS = [{ key: 'c', label: 'Motif', options: [
  { value: 'rentree', label: 'Rentrée de la nouvelle année' },
  { value: 'correction', label: 'Correction d’une désignation erronée' },
] }];

function open(which) { form.value = which; formError.value = ''; actError.value = ''; done.value = ''; ecart.value = ''; }
function close() { form.value = ''; }

/* ── S1 — MANDAT-40 (B-5) : modifier les dates d'une année, d'un semestre. ── */
const editing = ref(null);
// La relecture dément l'enregistrement, ou n'a pas abouti : l'acte, lui, n'a pas échoué.
const ecart = ref('');
const ordre = (debut, fin) => (f) => (f[debut] && f[fin] && f[fin] <= f[debut]
  ? { text: 'La fin précède le début.', tone: 'error' } : null);
function ouvrirModification(m) { open(''); editing.value = m; }
function editYear() {
  const y = selected.value;
  ouvrirModification({
    key: 'cal-year-edit', act: updateAcademicYear, name: y.name, objet: 'Année ' + y.name,
    relu: () => years.value.find((a) => a.name === y.name),
    title: 'Modifier les dates — ' + y.name,
    subtitle: 'Une année contient tous ses semestres et ne chevauche jamais une autre année (RUN-05).',
    footnote: 'Les jours ouvrés et les délais suivants se comptent sur les nouvelles dates.',
    fields: [
      { key: 'academic_year_name', label: 'Nom', fixed: true, initial: y.name,
        hint: 'Le nom ne se modifie pas : les inscriptions, les groupes et les notes désignent l’année par lui.' },
      { key: 'year_start_date', label: 'Premier jour', type: 'date', required: true, initial: y.year_start_date },
      { key: 'year_end_date', label: 'Dernier jour', type: 'date', required: true, initial: y.year_end_date,
        live: ordre('year_start_date', 'year_end_date') },
    ],
  });
}
function editTerm(t) {
  const y = selected.value;
  const annee = 'Dates de l’année : du ' + shortDate(y.year_start_date) + ' au ' + shortDate(y.year_end_date) + '.';
  ouvrirModification({
    key: 'cal-term-edit', act: updateAcademicTerm, name: t.name, objet: 'Semestre ' + t.term_name,
    relu: () => years.value.find((a) => a.name === y.name)?.terms.find((s) => s.name === t.name),
    title: 'Modifier les dates — ' + t.term_name + ', ' + y.name, subtitle: annee,
    footnote: 'Les séances déjà planifiées ne sont pas déplacées.',
    fields: [
      { key: 'term_name', label: 'Semestre', fixed: true, initial: t.term_name,
        hint: 'Le code ne se modifie pas : il porte la parité, et les unités et les inscriptions le désignent.' },
      { key: 'term_start_date', label: 'Premier jour', type: 'date', required: true, initial: t.term_start_date },
      { key: 'term_end_date', label: 'Dernier jour', type: 'date', required: true, initial: t.term_end_date,
        live: ordre('term_start_date', 'term_end_date') },
    ],
  });
}
async function submitEdit(values) {
  const m = editing.value;
  if (!m) return;
  formError.value = '';
  try {
    await jouer(async () => { await m.act({ name: m.name, values }); editing.value = null; }, async () => {
      await relire();
      const champs = m.fields.filter((f) => !f.fixed).map((f) => ({ key: f.key, label: f.label, dire: shortDate }));
      const c = constat(m.objet, champs, values, state.value === 'ready' ? m.relu() : null);
      if (c.ok) done.value = c.texte; else ecart.value = c.texte;
    });
  } catch (e) { formError.value = e.message || 'Modification refusée.'; }
}

// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture ; les fenêtres de
// motif le reçoivent (`:busy`) — avant, un double clic sur « Retirer le férié » ou « Désigner » rejouait l'acte.
const { jouer } = useActe(busy);
const annonces = ref(null);
watch(() => done.value + ecart.value + actError.value, async (dit) => { if (dit) { await nextTick(); annonces.value?.scrollIntoView?.({ block: 'nearest' }); } });

/** S2 — MANDAT-41, lot 16 : le férié ne déplace rien ; les séances déjà posées ce jour-là se disent. */
function seancesDuFerie(rendu, { holiday_date: jour }) {
  const n = rendu?.sessions_that_day || 0;
  if (n) ecart.value = (n > 1 ? n + ' séances restent posées' : 'Une séance reste posée') + ' le ' + longDate(jour) + '. Déplacez-' + (n > 1 ? 'les ou annulez-les' : 'la ou annulez-la') + ' au planning si le cours n’a pas lieu.';
}
async function submit(act, payload, suite) {
  formError.value = '';
  ecart.value = '';
  try {
    await jouer(async () => {
      const rendu = await act(payload);
      form.value = '';
      done.value = 'La modification est enregistrée.';
      suite?.(rendu, payload);
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
/** Lot 31 : l'écran restait sur l'ancienne année, et « Ajouter un semestre » la visait. */
async function ouvrirAnnee(annee) {
  await submit(createAcademicYear, annee);
  if (formError.value) return;
  selectedId.value = annee.academic_year_name;
  await nextTick();
  done.value = 'L’année ' + annee.academic_year_name + ' est ouverte. Ajoutez ses semestres et ses fériés.';
}
async function submitRemove({ reason, detail }) {
  actError.value = '';
  const year = selected.value.name;
  const holidayDate = removing.value.holiday_date;
  try {
    await jouer(async () => {
      await removeHoliday({ year, holiday_date: holidayDate, reason: motifEnClair(REMOVE_REASONS, reason, detail) });
      removing.value = null;
      done.value = 'Le férié est retiré.';
    }, load);
  } catch (e) { actError.value = e.message || 'Retrait refusé.'; removing.value = null; }
}
async function submitCurrent({ reason, detail }) {
  actError.value = '';
  const year = selected.value.name;
  try {
    await jouer(async () => {
      await setCurrentAcademicYear({ year, reason: motifEnClair(CURRENT_REASONS, reason, detail) });
      designating.value = false;
      done.value = year + ' est l’année courante.';
    }, relire);
  } catch (e) { actError.value = e.message || 'Désignation refusée.'; designating.value = false; }
}

async function load() {
  await res.load({});
  if (!selected.value) selectedId.value = (years.value.find((y) => y.is_current) || years.value[0])?.name || null;
}
/** Après un acte : le calendrier, puis le bandeau, sans attendre ce dernier pour dire ce que l'acte a fait. */
async function relire() { await load(); contexte.relire(); }
watch(selectedId, () => { done.value = ''; ecart.value = ''; actError.value = ''; editing.value = null; });
onMounted(load);
</script>

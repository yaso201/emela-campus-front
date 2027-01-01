<template>
  <div>
    <StructureTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Catalogue des filières</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Catalogue des filières</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <!-- Revue de design : la bascule n'apparaît que s'il y a des programmes de catalogue à montrer. -->
        <label v-if="all.some((p) => p.custom_catalogue_only)" class="inline-flex items-center gap-2 text-body-sm text-ln-gray-700">
          <input v-model="showCatalogue" type="checkbox" class="h-4 w-4" />
          Programmes de catalogue
        </label>
        <button v-if="can('write:charpente')" type="button" class="ln-btn-primary" @click="open('program')">
          + Créer une filière
        </button>
      </div>
    </header>

    <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />
    <StateBanner v-if="ecart" variant="warning" lead="À vérifier." :text="ecart" />
    <StateBanner v-if="formError && !form && !editing" variant="error" lead="L'acte a échoué." :text="formError" />

    <CharpenteForm v-if="form === 'program'" name="cat-program" title="Créer une filière"
                   subtitle="Une filière porte ses niveaux et ses parcours ; ses unités se composent ensuite dans l'éditeur de maquette."
                   :fields="PROGRAM_FIELDS" confirm-label="Créer la filière" :error="formError" :busy="busy"
                   footnote="Une filière utilisée ne se supprime pas : elle se désactive."
                   @cancel="close" @submit="submit(createProgram, $event)" />
    <CharpenteForm v-if="form === 'edit'" name="cat-edit" :title="'Modifier — ' + (program?.program_name || '')"
                   :fields="editFields" confirm-label="Enregistrer" refusal-lead="Modification refusée." :error="formError" :busy="busy"
                   footnote="Le sigle et le type sont figés dès qu'une unité ou un étudiant s'y rattache."
                   @cancel="close" @submit="submit(updateProgram, { name: program.name, values: $event })" />
    <CharpenteForm v-if="form === 'level'" name="cat-level" :title="'Ajouter un niveau — ' + (program?.program_name || '')"
                   :fields="LEVEL_FIELDS" confirm-label="Ajouter le niveau" :error="formError" :busy="busy"
                   footnote="Le nombre de semestres borne la maquette du niveau."
                   @cancel="close" @submit="submit(createAcademicLevel, { ...$event, program: program.name })" />
    <CharpenteForm v-if="form === 'parcours'" name="cat-parcours" :title="'Créer un parcours — ' + (program?.program_name || '')"
                   :fields="PARCOURS_FIELDS" confirm-label="Créer le parcours" :error="formError" :busy="busy"
                   footnote="Le parcours naît en Brouillon ; ses unités se composent dans l'éditeur de maquette, puis il suit le cycle de validation."
                   @cancel="close" @submit="submitParcours($event)" />
    <!-- S1 — MANDAT-40, lot 2 (B-6, B-7) : modifier un niveau, un parcours ; créer, modifier une MHC. -->
    <CharpenteForm v-if="editing" :key="editing.key" :name="editing.key" :title="editing.title" :fields="editing.fields"
                   :confirm-label="editing.confirm" :refusal-lead="editing.refusal" :modification="editing.modification"
                   :footnote="editing.footnote" :error="formError" :busy="busy"
                   @cancel="editing = null" @submit="submitEdit" />

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[352px_minmax(0,1fr)]">
      <WorkQueue title="Filières" :items="queueItems" :selected-id="selectedId" :total="queueItems.length"
                 :state="listState === 'denied' ? 'loading' : listState" :state-title="listState === 'error' ? 'Lecture impossible' : 'Aucune filière'"
                 :state-message="listState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Le catalogue est vide. Une filière se crée ici ; ses niveaux et ses parcours s’y ajoutent ensuite.'"
                 @select="selectedId = $event" @retry="loadList" />

      <section v-if="program" class="min-w-0">
        <StateBanner v-if="program.custom_catalogue_only" variant="info" lead="Programme de catalogue."
                     :text="catalogueSentence" />
        <StateBanner v-else-if="!program.custom_is_active" variant="warning" lead="Filière inactive."
                     text="Elle n'apparaît plus dans les sélecteurs des autres écrans ; son historique reste lisible." />

        <div class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="flex flex-wrap items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div>
              <h3 class="text-[14px] font-semibold text-ln-gray-900">{{ program.program_name }}</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">{{ [program.custom_filiere_acronym, program.custom_program_type || 'type non renseigné'].filter(Boolean).join(' · ') }}</p>
            </div>
            <button v-if="editable" type="button" class="ln-btn-secondary ml-auto" @click="open('edit')">Modifier…</button>
            <!-- MANDAT-12 (M4, D-FILIERE-DESACTIVATION-MOTIF-01) : désactiver passe par un motif, tracé sur
                 la filière ; réactiver reste un geste direct (le serveur n'en exige pas). -->
            <button v-if="editable" type="button" class="ln-btn-secondary" :disabled="busy"
                    @click="program.custom_is_active ? (deactivateOpen = true) : toggleActive()">
              {{ program.custom_is_active ? 'Désactiver la filière…' : 'Réactiver la filière' }}
            </button>
          </header>
          <dl class="grid grid-cols-2 gap-x-6 gap-y-3 px-4 py-3 text-body-sm md:grid-cols-4">
            <div v-for="f in identity" :key="f.label">
              <dt class="text-caption text-ln-gray-500">{{ f.label }}</dt>
              <dd class="font-semibold text-ln-gray-900">{{ f.value }}</dd>
            </div>
          </dl>
        </div>

        <div class="mb-2 flex items-center gap-3">
          <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Niveaux</h4>
          <!-- K3 (décision e) : le niveau appartient à la MAQUETTE — Responsable de formation (sa filière) et
               Education Manager ; le Gestionnaire académique ne le voit pas (règle 3). -->
          <button v-if="maquetteWritable" type="button" class="ln-btn-secondary ml-auto" @click="open('level')">+ Ajouter un niveau</button>
        </div>
        <DenseTable :state="detailRows('levels')" :row-height="40" max-height="280px"
                    :state-title="detailRows('levels') === 'error' ? 'Lecture impossible' : 'Aucun niveau'"
                    :state-message="detailRows('levels') === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : (maquetteWritable
                      ? 'Sans niveau, la filière n’accueille ni inscription ni maquette.'
                      : 'Sans niveau, la filière n’accueille ni inscription ni maquette. Ses niveaux sont ajoutés par son responsable de formation ou par le responsable de la scolarité.')">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Code</th>
              <th :class="headTh" class="!text-left">Niveau</th>
              <th :class="headTh">Ordre</th>
              <th :class="headTh">Semestres</th>
              <th :class="headTh">Durée max.</th>
              <th v-if="maquetteWritable" :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="l in levels" :key="l.name">
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px]">{{ l.level_code }}</td>
              <td :class="bodyTd" class="!text-left">{{ l.level_name }}</td>
              <td :class="bodyTd">{{ l.level_order }}</td>
              <td :class="bodyTd">{{ l.max_semesters }}</td>
              <td :class="bodyTd">{{ l.max_duration_years }} ans</td>
              <td v-if="maquetteWritable" :class="bodyTd">
                <button type="button" :disabled="busy" :aria-label="'Modifier ' + l.level_code + ''"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="editLevel(l)">Modifier…</button>
              </td>
            </tr>
          </template>
        </DenseTable>

        <div class="mb-2 mt-6 flex items-center gap-3">
          <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Parcours</h4>
          <router-link :to="{ name: 'structure' }" class="text-caption font-semibold text-ln-blue-600">Composer dans l'éditeur de maquette</router-link>
          <button v-if="maquetteWritable" type="button" class="ln-btn-secondary ml-auto"
                  @click="openParcours">+ Créer un parcours</button>
        </div>
        <DenseTable :state="detailRows('parcours')" :row-height="40" max-height="280px"
                    :state-title="detailRows('parcours') === 'error' ? 'Lecture impossible' : 'Aucun parcours'"
                    :state-message="detailRows('parcours') === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Un parcours (majeure, mineure, option) regroupe des unités au choix ; la filière peut s’en passer.'">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Code</th>
              <th :class="headTh" class="!text-left">Parcours</th>
              <th :class="headTh" class="!text-left">Nature</th>
              <th :class="headTh">Choix</th>
              <th :class="headTh">ECTS</th>
              <th :class="headTh" class="!text-left">État</th>
              <th v-if="maquetteWritable" :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="p in parcours" :key="p.name">
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px]">{{ p.parcours_code }}</td>
              <td :class="bodyTd" class="!text-left">{{ p.parcours_name }}</td>
              <td :class="bodyTd" class="!text-left">{{ p.parcours_type }}</td>
              <td :class="bodyTd">{{ p.choice_count }}</td>
              <td :class="bodyTd">{{ credits(p.total_ects) }}</td>
              <td :class="bodyTd" class="!text-left">
                <StatusPill :status="STATUS[p.validation_status] || 'brouillon'" :label="p.validation_status" />
              </td>
              <td v-if="maquetteWritable" :class="bodyTd">
                <button type="button" :disabled="busy" :aria-label="'Modifier ' + p.parcours_code + ''"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="editParcours(p)">Modifier…</button>
              </td>
            </tr>
          </template>
        </DenseTable>

        <!-- S1 — MANDAT-40 (B-7) : les matières hors crédit de la filière. -->
        <div class="mb-2 mt-6 flex items-center gap-3">
          <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Matières hors crédit (MHC)</h4>
          <button v-if="maquetteWritable" type="button" class="ln-btn-secondary ml-auto" :disabled="busy || !levels.length"
                  @click="editMhc(null)">+ Créer une MHC</button>
        </div>
        <DenseTable :state="detailRows('mhc_modules')" :row-height="48" max-height="280px"
                    :state-title="detailRows('mhc_modules') === 'error' ? 'Lecture impossible' : 'Aucune matière hors crédit'"
                    :state-message="detailRows('mhc_modules') === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : (levels.length ? 'Une MHC (langue, certification, présence) ne donne pas de crédit ; obligatoire, elle bloque la validation du semestre.'
                      : 'Une MHC se rattache à un niveau : ajoutez d’abord un niveau à la filière.')">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Code</th>
              <th :class="headTh" class="!text-left">Matière</th>
              <th :class="headTh" class="!text-left">Nature et validation</th>
              <th :class="headTh" class="!text-left">État</th>
              <th v-if="maquetteWritable" :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="m in mhc" :key="m.name">
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px]">{{ m.mhc_code }}</td>
              <td :class="bodyTd" class="!text-left">{{ m.mhc_name }}
                <span class="block text-caption text-ln-gray-500">{{ nomDuNiveau(m.academic_level) }} · {{ m.academic_term }}</span>
              </td>
              <td :class="bodyTd" class="!text-left">{{ m.mhc_type }}{{ m.blocks_semester ? ', bloquante' : '' }}
                <span class="block text-caption text-ln-gray-500">{{ m.validation_method }}</span>
              </td>
              <td :class="bodyTd" class="!text-left">
                <StatusPill :status="STATUS[m.validation_status] || 'brouillon'" :label="m.validation_status || 'Brouillon'" />
              </td>
              <td v-if="maquetteWritable" :class="bodyTd">
                <button type="button" :disabled="busy" :aria-label="'Modifier ' + m.mhc_code + ''"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="editMhc(m)">Modifier…</button>
              </td>
            </tr>
          </template>
        </DenseTable>

        <StagesPanel v-if="!program.custom_catalogue_only" :filiere="program.name" :nom="program.program_name" />
      </section>
    </div>

    <div v-if="deactivateOpen && program" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <ReasonStep class="w-full max-w-xl" name="program-deactivate"
                  :title="'Désactiver ' + program.program_name"
                  subtitle="La filière cesse d'être proposée aux nouvelles inscriptions. Ses étudiants, ses niveaux et sa maquette restent ; rien n'est supprimé."
                  reason-label="Motif"
                  :reason-groups="deactivateReasons"
                  detail-label="Précision"
                  :detail-required-for="['autre']"
                  detail-hint="Le motif est tracé sur la filière et reste lisible. La précision n'est exigée que pour « Autre »."
                  confirm-label="Désactiver la filière"
                  confirm-kind="danger"
                  footnote="La réactivation est un geste direct : elle ne demande pas de motif." :busy="busy"
                  @cancel="deactivateOpen = false" @submit="submitDeactivate" />
    </div>
  </div>
</template>

<script setup>
/**
 * Étape 2 de la boucle · le CATALOGUE DES FILIÈRES (MANDAT-10, E3', maquette).
 *
 * Les filières, leurs niveaux et leurs parcours : ce que l'éditeur de maquette PRÉSUPPOSE (Lot 2 : « Licence 2 ·
 * Semestre 1 » existe avant qu'on y ajoute une unité). Sans cet écran, une filière ou un niveau ne naît qu'au Desk.
 *
 * Droits : lecture `read:structure` ; filières et niveaux `write:charpente` (Gestionnaire académique) ; parcours
 * `write:structure` (responsable de formation, Education Manager) — le parcours appartient à la maquette.
 * Les programmes de CATALOGUE (Bachelor, double diplôme : `custom_catalogue_only`) sont masqués par défaut et en
 * lecture seule (Q1-bis c, choix de la MOA).
 */
import { computed, onMounted, ref, watch } from 'vue';
import { WorkQueue, DenseTable, StatusPill, StateBanner, ReasonStep, headTh, bodyTd } from '../components/index.js';
import CharpenteForm from './structure/CharpenteForm.vue';
import StructureTabs from './structure/StructureTabs.vue';
import StagesPanel from './structure/StagesPanel.vue';
import { useSession } from '../composables/useSession.js';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  listProgramCatalogue, getProgramDetail, createProgram, updateProgram, setProgramActive,
  createAcademicLevel, createParcours, getAcademicCalendar,
} from '../api/charpente.js';
import { getStructureTree, updateAcademicLevel, updateParcours, createMhc, updateMhc } from '../api/structure.js';
import { constat } from './structure/saisie.js';
import { credits } from './notes/credits.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';

const { can, scope } = useSession();
const { params } = useAcademicContext();
const listRes = useResource(listProgramCatalogue, { isEmpty: (d) => !d?.length });
const detailRes = useResource(getProgramDetail, { isEmpty: (d) => !d });
const listState = listRes.state;
const showCatalogue = ref(false);
const selectedId = ref(null);
const form = ref('');
const formError = ref('');
const done = ref('');
const busy = ref(false);

const all = computed(() => listRes.data.value || []);
const programs = computed(() => all.value.filter((p) => showCatalogue.value || !p.custom_catalogue_only));
const program = computed(() => all.value.find((p) => p.name === selectedId.value) || null);
const detail = computed(() => detailRes.data.value || null);
const levels = computed(() => detail.value?.levels || []);
const parcours = computed(() => detail.value?.parcours || []);
const editable = computed(() => can('write:charpente') && !!program.value && !program.value.custom_catalogue_only);

/**
 * La portée du lecteur, telle que la session la rend (`scope.programs` : la liste des filières liées, ou null pour
 * une visibilité globale). Un bouton d'acte hors de la portée serait un bouton mort : il n'est pas rendu.
 */
function inScope(programName) {
  const s = scope.value || {};
  if (Array.isArray(s.programs)) return s.programs.includes(programName);
  if (s.program) return s.program === programName;          // forme du simulacre
  return true;
}
/** Niveaux et parcours relèvent de la maquette (K3, décision e) : RF dans sa filière, EM. */
const maquetteWritable = computed(() => can('write:structure') && !!program.value
  && !program.value.custom_catalogue_only && inScope(program.value.name));

const STATUS = { Brouillon: 'brouillon', 'Proposé': 'propose', 'Validé': 'valide' };

function programStatus(p) {
  if (p.custom_catalogue_only) return { status: 'propose', label: 'Catalogue seul' };
  if (!p.custom_is_active) return { status: 'echue', label: 'Inactive' };
  return { status: 'valide', label: 'Active' };
}
const queueItems = computed(() => programs.value.map((p) => ({
  id: p.name,
  title: p.program_name,
  // Revue MANDAT-10 (constat 2) : `list_programs` ne compte pas les niveaux — la liste affichait « undefined
  // niveau » en branché. Le nombre de niveaux se lit à la fiche (`get_program`).
  subtitle: [p.custom_filiere_acronym, p.custom_program_type, p.custom_nb_annees ? p.custom_nb_annees + ' ans' : null]
    .filter(Boolean).join(' · '),
  status: programStatus(p).status,
  statusLabel: programStatus(p).label,
})));

const subtitle = computed(() => {
  if (listState.value !== 'ready') return listState.value === 'loading' ? 'Chargement du catalogue' : listState.value === 'error' ? 'Lecture impossible' : '';
  const n = all.value.filter((p) => !p.custom_catalogue_only).length;
  const c = all.value.length - n;
  return n + (n > 1 ? ' filières' : ' filière')
    + (c ? ' · ' + c + (c > 1 ? ' programmes de catalogue' : ' programme de catalogue') + (showCatalogue.value ? '' : (c > 1 ? ' masqués' : ' masqué')) : '');
});

const identity = computed(() => {
  const p = program.value;
  if (!p) return [];
  return [
    { label: 'Sigle', value: p.custom_filiere_acronym || 'non renseigné' },
    { label: 'Durée', value: p.custom_nb_annees ? p.custom_nb_annees + ' ans' : 'non renseignée' },
    { label: 'Crédits requis', value: p.custom_total_ects_required ? p.custom_total_ects_required + ' ECTS' : 'non renseignés' },
    // Le nom du responsable vient de la FICHE (`get_program`) ; la liste ne porte que l'identifiant.
    { label: 'Responsable', value: detail.value?.responsable_name || p.custom_responsable_programme || 'non désigné' },
    { label: 'Unités rattachées', value: detail.value?.counters?.ues ?? '…' },
    { label: 'Étudiants inscrits', value: detail.value?.counters?.students ?? '…' },
  ];
});
// La composition d'un double diplôme vient de la FICHE (`get_program`) : la liste ne la porte pas.
const catalogueSentence = computed(() => (detail.value?.custom_dd_enabled
  ? 'Double diplôme : il assemble ' + detail.value.custom_dd_component_1 + ' et ' + detail.value.custom_dd_component_2
    + '. Il se lit ici ; il se modifie avec ses deux composantes.'
  : 'Programme présenté au catalogue d’admission, porté par un partenaire. Il se lit ici ; aucune maquette n’y est rattachée.'));

function detailRows(key) {
  if (detailRes.state.value !== 'ready') return detailRes.state.value === 'denied' ? 'loading' : detailRes.state.value;
  return (detail.value?.[key] || []).length ? 'ready' : 'empty';
}

/* Champs — au contrat proposé au serveur. */
const TYPES = ['Licence', 'Cycle Préparatoire', 'Master', 'Bachelor', 'Double-Diplomation'];
const PROGRAM_FIELDS = [
  { key: 'program_name', label: 'Intitulé', required: true, placeholder: 'Ex. Licence Informatique et Systèmes' },
  // La règle est celle du serveur (contrôleur Program) : trois majuscules, rien d'autre — dite à la saisie.
  { key: 'custom_filiere_acronym', label: 'Sigle', required: true, placeholder: 'Ex. LIS',
    live: (f) => (f.custom_filiere_acronym && !/^[A-Z]{3}$/.test(f.custom_filiere_acronym)
      ? { text: 'Trois lettres majuscules exactement (ex. LIS) : le sigle préfixe les codes d’unité.', tone: 'error' } : null) },
  { key: 'custom_program_type', label: 'Type', type: 'select', required: true, options: TYPES.slice(0, 3) },
  { key: 'custom_nb_annees', label: 'Durée (années)', type: 'number', min: 1, required: true },
  { key: 'custom_total_ects_required', label: 'Crédits requis (ECTS)', type: 'number', min: 0 },
];
const editFields = computed(() => [
  { key: 'program_name', label: 'Intitulé', required: true, initial: program.value?.program_name },
  { key: 'custom_nb_annees', label: 'Durée (années)', type: 'number', min: 1, initial: program.value?.custom_nb_annees },
  { key: 'custom_total_ects_required', label: 'Crédits requis (ECTS)', type: 'number', min: 0,
    initial: program.value?.custom_total_ects_required },
]);

/* ── MANDAT-12 (M4) — la désactivation porte son motif (D-FILIERE-DESACTIVATION-MOTIF-01). ── */
const deactivateOpen = ref(false);
const DEACTIVATE_LABELS = {
  fermeture: 'Fermeture décidée de la filière',
  suspension: 'Suspension temporaire du recrutement',
  erreur: 'Filière créée par erreur',
  autre: 'Autre',
};
const deactivateReasons = [{
  key: 'main',
  options: Object.entries(DEACTIVATE_LABELS).map(([value, label]) => ({
    value, label: value === 'autre' ? 'Autre — à préciser' : label })),
}];
/** Le motif tracé est la PHRASE du motif (jamais sa clé), suivie de la précision si elle est donnée. */
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture de la liste — avant,
// « Réactiver » restait cliquable sur l'ancien état de la filière pendant qu'elle se relisait.
const { jouer } = useActe(busy);
async function submitDeactivate({ reason, detail }) {
  formError.value = '';
  const name = program.value.name;
  try {
    // MANDAT-33 (T2, Q-33-4) : le motif part enfin au serveur (l'adaptateur le jetait ; le serveur l'exige).
    // Relecture G4 (D7) : la fenêtre reste ouverte pendant l'envoi (« Envoi… » se voit), comme sur la maquette et le
    // planning ; elle se ferme sur le succès, ou sur le refus, dit sur la page.
    await jouer(async () => {
      await setProgramActive({ program: name, is_active: 0,
        reason: [DEACTIVATE_LABELS[reason], detail].filter(Boolean).join(' — ') });
      deactivateOpen.value = false;
      done.value = 'La filière est désactivée ; le motif est tracé sur la filière.';
    }, loadList);
  } catch (e) { deactivateOpen.value = false; done.value = ''; formError.value = e.message || 'Refusé.'; }
}

/** Activer ou désactiver : un acte à part (`set_program_active`), pas un champ du formulaire. */
async function toggleActive() {
  formError.value = '';
  const name = program.value.name;
  const actif = !!program.value.custom_is_active;
  try {
    await jouer(async () => {
      await setProgramActive({ program: name, is_active: actif ? 0 : 1 });
      done.value = actif ? 'La filière est désactivée.' : 'La filière est réactivée.';
    }, loadList);
  } catch (e) { done.value = ''; formError.value = e.message || 'Refusé.'; }
}
const LEVEL_FIELDS = [
  { key: 'level_code', label: 'Code', required: true, placeholder: 'Ex. LIS-L1' },
  { key: 'level_name', label: 'Intitulé', required: true, placeholder: 'Ex. Licence 1' },
  { key: 'level_order', label: 'Ordre', type: 'number', min: 1, required: true },
  { key: 'max_semesters', label: 'Semestres', type: 'number', min: 1, required: true, initial: 2 },
  { key: 'max_duration_years', label: 'Durée maximale (années)', type: 'number', min: 1, required: true, initial: 2 },
];
/**
 * Un parcours naît AVEC ses unités : le contrôleur refuse un nombre de choix supérieur au nombre d'unités, donc un
 * parcours vide. Les unités proposées sont celles de la filière pour l'année du contexte (arbre de structure).
 */
const ueOptions = ref([]);
const PARCOURS_FIELDS = computed(() => [
  { key: 'parcours_code', label: 'Code', placeholder: 'Ex. LIS-M1' },
  { key: 'parcours_name', label: 'Intitulé', required: true },
  { key: 'parcours_type', label: 'Nature', type: 'select', required: true, options: ['Majeure', 'Mineure', 'Option'] },
  { key: 'ues', label: 'Unités du parcours', type: 'multiselect', required: true, options: ueOptions.value,
    hint: ueOptions.value.length ? 'Plusieurs choix possibles (Ctrl ou Cmd).' : 'Aucune unité pour cette filière sur l’année du contexte : composez d’abord la maquette.' },
  { key: 'choice_count', label: 'Unités à choisir', type: 'number', min: 1, required: true, initial: 1,
    live: (f) => (Number(f.choice_count) > (f.ues || []).length
      ? { text: 'Le nombre de choix ne peut pas dépasser le nombre d’unités du parcours.', tone: 'error' } : null) },
]);
async function openParcours() { await chargerUes(); open('parcours'); }
async function chargerUes() {
  ueOptions.value = [];
  try {
    const tree = await getStructureTree({ program: program.value.name, academic_year: params.value.academic_year });
    ueOptions.value = (tree?.nodes || []).filter((n) => n.level === 2).map((n) => ({ value: n.id, label: n.label }));
  } catch { /* la liste vide le dit */ }
}
function submitParcours(values) {
  return submit(createParcours, { ...values, ues: (values.ues || []).map((course_ue) => ({ course_ue })), program: program.value.name });
}

/* ── S1 — MANDAT-40, lot 2 (B-6, B-7) : modifier un niveau, un parcours ; créer, modifier une MHC. ── */
const mhc = computed(() => detail.value?.mhc_modules || []);
const nomDuNiveau = (n) => levels.value.find((l) => l.name === n)?.level_name || n;
const editing = ref(null);
// La relecture dément l'enregistrement, ou n'a pas abouti : l'acte, lui, n'a pas échoué.
const ecart = ref('');
/** Les champs d'une création, remplis des valeurs LUES ; le code se montre sans s'éditer. */
const remplir = (fields, objet, code, hint) => fields.map((f) => (f.key === code
  ? { ...f, fixed: true, required: false, initial: objet[code], hint } : { ...f, initial: objet[f.key] ?? undefined }));
function ouvrirModification(m) {
  open('');
  editing.value = { confirm: 'Enregistrer', refusal: 'Modification refusée.', modification: true, envoyer: (v) => v,
    lire: (o) => o, filiere: program.value.name, ...m };
}
function editLevel(l) {
  ouvrirModification({
    key: 'cat-level-edit', act: updateAcademicLevel, name: l.name, modified: l.modified, objet: 'Niveau ' + l.level_code, liste: 'levels',
    title: 'Modifier le niveau ' + l.level_code, footnote: 'Le nombre de semestres borne la maquette du niveau.',
    fields: remplir(LEVEL_FIELDS, l, 'level_code',
      'Le code ne se modifie pas : les inscriptions, les unités et les groupes désignent le niveau par lui.'),
  });
}
/** Les semestres des années non closes, celle du contexte en tête, et celui que l'objet porte déjà. */
async function semestres(actuel) {
  const annees = ((await getAcademicCalendar())?.years || []).filter((y) => !y.closed);
  const ici = params.value.academic_year;
  const noms = [...annees.filter((y) => y.name === ici), ...annees.filter((y) => y.name !== ici)]
    .flatMap((y) => (y.terms || []).map((t) => ({ value: t.name, label: y.name + ' · ' + t.term_name })));
  return actuel && !noms.some((t) => t.value === actuel) ? [{ value: actuel, label: actuel }, ...noms] : noms;
}
/** Ce qu'un formulaire doit lire avant de s'ouvrir : illisible, l'écran le dit et la fenêtre ne s'ouvre pas. Un autre
 * geste entre-temps (une fenêtre ouverte, une autre filière) : la préparation est abandonnée, elle ne ferme rien. */
let ouverture = 0;
async function preparer(lectures) {
  open('');
  const demande = ouverture;
  try {
    const lu = await Promise.all(lectures());
    return demande === ouverture ? lu : null;
  } catch (e) {
    if (demande === ouverture) formError.value = 'Le calendrier académique n’a pas pu être lu : réessayez. ' + (e.message || '');
    return null;
  }
}
async function editParcours(p) {
  const lu = await preparer(() => [semestres(p.academic_term), chargerUes()]);
  if (!lu) return;
  const [termes] = lu;
  const portees = p.ues || [];
  // Une unité du parcours reste proposée même hors de l'année du contexte : absente de la liste, elle en sortirait sans un mot.
  ueOptions.value = [...portees.filter((u) => !ueOptions.value.some((o) => o.value === u.course_ue))
    .map((u) => ({ value: u.course_ue, label: u.course_ue + ' ' + (u.ue_name || '') })), ...ueOptions.value];
  ouvrirModification({
    key: 'cat-parcours-edit', act: updateParcours, name: p.name, modified: p.modified, objet: 'Parcours ' + p.parcours_code, liste: 'parcours',
    title: 'Modifier le parcours ' + p.parcours_code,
    footnote: 'Un parcours proposé ou validé repasse en Brouillon dès que son contenu change.',
    fields: [
      ...remplir(PARCOURS_FIELDS.value, { ...p, ues: portees.map((u) => u.course_ue) }, 'parcours_code',
        'Le code ne se modifie pas : les choix des étudiants désignent le parcours par lui.'),
      { key: 'academic_term', label: 'Semestre', type: 'select', options: termes, initial: p.academic_term || undefined,
        hint: 'Sans semestre, le parcours ne paraît pas dans la maquette de l’année.' },
    ],
    // Une unité gardée part avec SA ligne (obligatoire, ordre, note) : seule la liste se choisit ici.
    envoyer: (v) => ({ ...v, ues: v.ues.map((course_ue) => {
      const ligne = portees.find((u) => u.course_ue === course_ue);
      return ligne ? { course_ue, is_required: ligne.is_required, sequence: ligne.sequence, notes: ligne.notes } : { course_ue };
    }) }),
    lire: (o) => ({ ...o, ues: (o.ues || []).map((u) => u.course_ue ?? u).sort().join(', ') }),
  });
}
const METHODES = ['Examen', 'Certification', 'Présence', 'Autre'];
async function editMhc(m) {
  const filiere = program.value.name;
  const lu = await preparer(() => [semestres(m?.academic_term)]);
  if (!lu) return;
  const [termes] = lu;
  const champs = [
    { key: 'mhc_code', label: 'Code', required: true, placeholder: 'Ex. MHC-LIS-S1-O01',
      live: (f) => (f.mhc_code && !/^MHC-[A-Z]{2,4}-S[0-9]+-[OF][0-9]{2}$/i.test(f.mhc_code.trim())
        ? { text: 'Forme attendue : MHC-<sigle>-S<semestre>-O01 (obligatoire) ou F01 (facultative).', tone: 'error' } : null) },
    { key: 'mhc_name', label: 'Intitulé', required: true, placeholder: 'Ex. Anglais — certification' },
    { key: 'academic_level', label: 'Niveau', type: 'select', required: true,
      options: levels.value.map((l) => ({ value: l.name, label: l.level_name })) },
    { key: 'academic_term', label: 'Semestre', type: 'select', required: true, options: termes,
      hint: termes.length ? '' : 'Aucun semestre dans une année ouverte : le calendrier académique les porte.' },
    { key: 'mhc_type', label: 'Nature', type: 'select', required: true, options: ['Obligatoire', 'Facultatif'],
      live: (f) => (f.mhc_type === 'Obligatoire' && !f.blocks_semester
        ? { text: 'Une MHC obligatoire bloque le semestre : cochez la case ci-dessous.', tone: 'error' } : null) },
    { key: 'blocks_semester', label: 'Bloque la validation du semestre', type: 'check',
      hint: 'Non validée, elle empêche de valider le semestre.' },
    { key: 'validation_method', label: 'Mode de validation', type: 'select', required: true, options: METHODES },
    { key: 'validation_comment', label: 'Précision sur la validation', placeholder: 'Ex. TOEIC, 785 points' },
  ];
  ouvrirModification(m ? {
    key: 'cat-mhc-edit', act: updateMhc, name: m.name, modified: m.modified, objet: 'MHC ' + m.mhc_code, liste: 'mhc_modules',
    title: 'Modifier la MHC ' + m.mhc_code,
    footnote: 'Proposée ou validée, elle repasse en Brouillon. Suivie par un étudiant, elle ne change plus de niveau ni de semestre.',
    fields: remplir(champs, { ...m, blocks_semester: !!m.blocks_semester }, 'mhc_code',
      'Le code ne se modifie pas : les inscriptions des étudiants désignent la MHC par lui.'),
  } : {
    key: 'cat-mhc', act: createMhc, objet: 'MHC', liste: 'mhc_modules', title: 'Créer une MHC — ' + program.value.program_name,
    confirm: 'Créer la MHC', refusal: 'Création refusée.', modification: false, fields: champs,
    footnote: 'Elle naît en Brouillon, puis suit le cycle de validation de la maquette.',
    envoyer: (v) => ({ ...v, mhc_code: v.mhc_code.toUpperCase(), program: filiere }),
  });
}
async function submitEdit(saisie) {
  const m = editing.value;
  if (!m) return;
  formError.value = '';
  const values = m.envoyer(saisie);
  let nom = m.name;
  try {
    await jouer(async () => {
      const out = await m.act({ name: m.name, values, modified: m.modified });
      nom = out?.name || nom;
      editing.value = null;
    }, async () => {
      if (selectedId.value !== m.filiere) return;
      await detailRes.load({ program: m.filiere });
      const objet = m.name ? m.objet : m.objet + ' ' + nom;
      const lu = detailRes.state.value === 'ready' && detail.value?.name === m.filiere
        ? (detail.value[m.liste] || []).find((x) => x.name === nom) : null;
      const champs = m.fields.filter((f) => !f.fixed).map((f) => ({ key: f.key, label: f.label,
        dire: f.type === 'check' ? (v) => (v ? 'oui' : 'non')
          : (v) => String(v).split(f.type === 'multiselect' ? ', ' : '\n')
            .map((x) => (f.options || []).find((o) => String(o.value ?? o) === x)?.label ?? x).join(', ') }));
      const c = constat(objet, champs, m.lire(values), lu && m.lire(lu));
      if (c.ok) done.value = c.texte; else ecart.value = c.texte;
    });
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}

function open(which) { ouverture += 1; form.value = which; formError.value = ''; done.value = ''; ecart.value = ''; editing.value = null; }
function close() { form.value = ''; }
async function submit(act, payload) {
  formError.value = '';
  try {
    await jouer(async () => {
      await act(payload);
      form.value = '';
      done.value = 'La modification est enregistrée.';
    }, () => Promise.all([loadList(), selectedId.value ? detailRes.load({ program: selectedId.value }) : null]));
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}

async function loadList() {
  await listRes.load({});
  if (!program.value) selectedId.value = programs.value[0]?.name || null;
}
watch(selectedId, (id) => { ouverture += 1; done.value = ''; ecart.value = ''; editing.value = null; if (id) detailRes.load({ program: id }); });
watch(showCatalogue, () => { if (!programs.value.some((p) => p.name === selectedId.value)) selectedId.value = programs.value[0]?.name || null; });
onMounted(loadList);
</script>

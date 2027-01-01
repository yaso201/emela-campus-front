<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Répartition · <b class="font-semibold text-ln-gray-900">Ma filière</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Répartition de service — {{ plan.program_label || '…' }}</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProgramPicker />
        <router-link :to="{ name: 'service-signals' }" class="ln-btn-secondary">Signaux</router-link>
        <router-link :to="{ name: 'service-progress' }" class="ln-btn-secondary">Prévu / réalisé</router-link>
        <!-- La reconduction est l'un des neuf ajustements : le bouton n'est
             rendu que si le serveur l'annonce possible. Il ne se grise pas,
             il n'existe pas. -->
        <!-- MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : les actes visent le plan MONTRÉ ; ils n'existent (reprise) ou
             ne s'offrent (ajout, proposition) que si ce plan est celui de l'année et de la filière du contexte. -->
        <button v-if="can('write:service') && plan.can_carry_over && planDuContexte" type="button" class="ln-btn-secondary" :disabled="busy" @click="carry">
          Reprendre {{ plan.previous_year_label }}…
        </button>
        <button v-if="can('write:service')" type="button" class="ln-btn-secondary" :disabled="busy || !planDuContexte" @click="addLine">+ Ajouter une ligne</button>
        <button v-if="can('write:service')" type="button" class="ln-btn-primary" :disabled="!draftCount || busy || !planDuContexte" @click="propose">
          Proposer à la validation<span v-if="draftCount"> · {{ draftCount }} lignes</span>
        </button>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />
    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
    <!-- Relecture G4, A2 et A4 : une région d'annonce toujours montée — insérée avec son texte, elle se taisait. -->
    <p class="sr-only" role="status">{{ lectureLigne && !formOpen ? 'Lecture de la ligne…' : '' }}</p>

    <!-- Rapport de masse (proposition, reconduction) — ligne à ligne, échec motivé. -->
    <div v-if="report" class="mb-4">
      <BatchReport :title="reportTitle" :report="report"
                   ok-label="passées" ko-label="en échec" failures-first
                   :retryable="false"
                   footnote="Une ligne sans enseignant se rejoue une fois le titulaire posé — corriger la ligne, puis reproposer." />
      <button type="button" class="ln-btn-secondary mt-2" @click="report = null">Fermer le rapport</button>
    </div>

    <!-- MANDAT-33 (C3, C4) : une lecture neuve de la ligne (« Relire », « Ouvrir la ligne existante ») fait repartir
         le formulaire, qui reste monté, des valeurs lues, et le dit (relecture G4, A1 et D2). -->
    <ServiceLineForm v-if="formOpen" :line="editLine" :options="formOptions"
                     :busy="busy" :error="formError" :relecture="!!lectureLigne" :note="noteLecture"
                     @cancel="closeForm" @submit="submitLine"
                     @relire="ouvrirLigne(formError && formError.relireId, 'Version enregistrée relue : refaites votre modification.')"
                     @ouvrir="(id) => ouvrirLigne(id, 'La ligne existante est ouverte : modifiez-la plutôt que d’en ajouter une seconde.')" />

    <!-- S2 — MANDAT-41, lot 36 : la reprise annuelle copie le groupe de l'année d'avant ; le planning cherche la ligne par le
         groupe de la séance, et ne la trouve pas. -->
    <StateBanner v-if="groupesDAvant.length" variant="warning"
                 :lead="groupesDAvant.length > 1 ? groupesDAvant.length + ' lignes portent un groupe d’une autre année.' : '1 ligne porte un groupe d’une autre année.'">
      Le planning de {{ plan.year_label }} ne proposera pas leur enseignant. Tant qu'une ligne est en brouillon, ouvrez-la avec
      « Modifier » et choisissez un groupe de {{ plan.year_label }}, ou la promotion entière.
    </StateBanner>

    <StateBanner variant="info" lead="Un module se partage.">
      Le cours magistral à l'un, les travaux dirigés à l'autre : plusieurs lignes par module sont la
      règle. Une heure vaut une heure — aucune conversion. La couverture se lit
      <b class="font-semibold">en heures contre le volume de la maquette</b>, jamais en nombre de lignes.
    </StateBanner>

    <!-- C4 (PC1B) : `minmax(0,1fr)` — un `1fr` nu grandissait jusqu'à la table (w-max) et portait la page à
         2 017 px ; la table défile désormais DANS son cadre. -->
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_356px]">
      <section>
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <button v-for="f in filters" :key="f.key" type="button"
                  class="inline-flex h-[30px] items-center gap-1.5 rounded-sm-ln border px-3 text-caption font-medium"
                  :class="f.key === filter ? 'border-ln-blue-900 bg-ln-blue-900 font-semibold text-white' : 'border-ln-gray-300 text-ln-gray-700'"
                  @click="filter = f.key">
            {{ f.label }} <span class="tabular opacity-70">{{ f.count }}</span>
          </button>
          <p class="ml-auto text-caption text-ln-gray-500">{{ stateNote }}</p>
        </div>

        <!-- MANDAT-12 (M7) · C4 : la confirmation de suppression, HORS du tableau — dans une cellule de la table
             (large, défilante), sa phrase était coupée par le cadre. -->
        <div v-if="deleteLine" class="mb-3 rounded-md-ln border border-ln-gray-300 bg-ln-warning-bg p-4" role="alertdialog">
          <p class="text-body-sm font-semibold text-[var(--ln-warning-ink)]">
            Supprimer la ligne {{ String(deleteLine.activity || '').toUpperCase() }} · {{ deleteLine.code }} — {{ deleteLine.teacher_name || 'à attribuer' }}
            · {{ deleteLine.group || 'Promotion' }} · {{ deleteLine.hours }} h ?
          </p>
          <p class="mt-1 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            Elle est en brouillon : elle n'a jamais été proposée, rien n'en dépend. Une ligne proposée ou validée ne se supprime pas.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="ln-btn-secondary" @click="deleteTarget = null">Annuler</button>
            <button type="button" class="ln-btn-danger" :disabled="busy" @click="removeLine(deleteTarget)">Supprimer la ligne</button>
          </div>
        </div>

        <DenseTable :state="planState === 'denied' ? 'loading' : planState" :row-height="36"
                    :expected-count="plan.count" expected-label="lignes"
                    :skeleton-widths="[216, 150, 118, 74, 150, 44]" max-height="720px"
                    :state-title="planState === 'error' ? 'Lecture impossible' : 'Aucune ligne de service'"
                    :state-message="planState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : aucunModulePret ? 'Aucun module n’est prêt à être réparti. Il faut ses heures par type, saisies par la scolarité dans Structure, puis son plan de groupes.' : 'La répartition de cette filière n’a pas commencé. Chaque ligne nomme un module, un type d’activité, un groupe et un volume.'"
                    @retry="loadAll">
          <template #empty-action>
            <button v-if="can('write:service') && plan.can_carry_over && planDuContexte" type="button" class="ln-btn-secondary"
                    :disabled="busy" @click="carry">
              Reprendre les lignes de {{ plan.previous_year_label }}
            </button>
            <!-- S2 — MANDAT-42, lot 29 (A-42-64) : l'écran vide mène au préalable. -->
            <router-link v-if="aucunModulePret" :to="{ name: 'group-plans' }" class="ln-btn-secondary">Ouvrir les plans de groupes</router-link>
          </template>

          <template #head>
            <tr>
              <th :class="stuckTh" class="!px-3 !py-2 !text-micro !font-semibold !uppercase !tracking-wide !text-ln-gray-500">Module · activité</th>
              <th :class="headTh" class="!text-left">Enseignant</th>
              <th :class="headTh">Groupe</th>
              <th :class="headTh">Heures</th>
              <th :class="headTh">Engagé (toutes filières)</th>
              <th :class="headTh"></th>
            </tr>
          </template>

          <template #body>
            <template v-for="ue in visibleGroups" :key="ue.id">
              <tr>
                <td :class="stuckTd" class="!h-[30px] !bg-ln-blue-50 !px-3 !text-[11.5px] !font-bold !uppercase !tracking-wide !text-ln-blue-900">
                  {{ ue.code }}
                </td>
                <td colspan="5" class="h-[30px] border-b border-ln-blue-200 bg-ln-blue-50 px-3 text-[11.5px] font-bold uppercase tracking-wide text-ln-blue-900">
                  {{ ue.label }}<template v-if="ue.ects"> · {{ credits(ue.ects) }} ECTS</template>
                  <span v-if="ue.shared" class="normal-case tracking-normal text-ln-blue-700">— mutualisée avec {{ ue.shared }} filières</span>
                </td>
              </tr>

              <template v-for="mod in ue.modules" :key="mod.id">
                <tr v-for="line in mod.lines" :key="line.id"
                    :class="line.over_norm ? 'bg-ln-warning-bg' : 'hover:bg-ln-gray-50'">
                  <td :class="stuckTd" class="!px-3">
                    <ActivityTag :kind="line.activity" />
                    <span class="ml-1.5 font-mono text-[11.5px] text-ln-gray-500">{{ mod.code }}</span>
                    <span class="ml-1">{{ mod.label }}</span>
                  </td>
                  <td :class="bodyTd" class="!text-left">
                    <span v-if="line.teacher">{{ line.teacher_name }}</span>
                    <!-- F3-PROV : la ligne sans enseignant EST un brouillon réel
                         (enregistrée — l'enseignant est exigé à la PROPOSITION,
                         plus à la création). L'état inventé du front a disparu. -->
                    <span v-else class="text-ln-warning">à attribuer</span>
                  </td>
                  <td :class="bodyTd">{{ line.group || 'Promotion' }}
                    <span v-if="line.group_year" class="block text-caption text-ln-warning">groupe de {{ line.group_year }}</span></td>
                  <td :class="bodyTd">{{ line.hours }} h</td>
                  <td :class="bodyTd">
                    <template v-if="line.teacher">
                      <b v-if="line.over_norm" class="font-semibold">{{ line.engaged }} h</b>
                      <span v-else>{{ line.engaged }} h</span>
                      <StatusPill v-if="line.over_norm" status="suspendue" label="norme" class="ml-1" />
                    </template>
                    <span v-else class="text-ln-gray-400">—</span>
                  </td>
                  <td :class="bodyTd">
                    <!-- Le serveur ne connaît qu'un `upsert` : « Modifier » rouvre le
                         formulaire de ligne pré-rempli. L'édition n'est offerte que sur
                         un Brouillon (une ligne proposée/validée ne se modifie plus ici). -->
                    <span v-if="can('write:service') && line.status === 'brouillon'" class="inline-flex gap-1.5">
                      <button type="button"
                              class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                              aria-label="Modifier la ligne" :disabled="busy || !!lectureLigne"
                              @click="ouvrirLigne(line.id)">Modifier</button>
                      <!-- Relecture G4, D4 : l'avancement se dit au bouton cliqué, pas en haut de page. -->
                      <span v-if="lectureLigne === line.id && !formOpen" aria-hidden="true"
                            class="self-center text-caption text-ln-gray-600">Lecture…</span>
                      <!-- MANDAT-12 (M7) : une ligne Brouillon erronée sort par la suppression — la seule. -->
                      <button type="button"
                              class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                              aria-label="Supprimer la ligne" :disabled="busy" @click="deleteTarget = line.id">Supprimer…</button>
                    </span>
                  </td>
                </tr>

                <!-- S2 — MANDAT-41, lot 36 : le motif du renvoi. Il s'écrivait à l'envoi et ne se lisait nulle part : le
                     responsable retrouvait ses lignes en brouillon sans savoir quoi reprendre. -->
                <tr v-for="motif in renvois(mod)" :key="mod.id + motif" class="bg-ln-warning-bg">
                  <td :class="stuckTd" class="!h-auto !bg-ln-warning-bg"></td>
                  <td colspan="5" class="whitespace-normal border-b border-ln-gray-100 px-3 py-2 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
                    <b class="font-semibold">Renvoyé par la direction des études :</b> {{ motif }}
                  </td>
                </tr>

                <tr v-if="mod.over_norm_note" class="bg-ln-warning-bg">
                  <td :class="stuckTd" class="!h-auto !bg-ln-warning-bg"></td>
                  <!-- C4 (PC1B) : la note passe à la ligne — sur une ligne, elle portait la page à 2 017 px. -->
                  <td colspan="5" class="whitespace-normal border-b border-ln-gray-100 px-3 pb-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
                    {{ mod.over_norm_note }}
                  </td>
                </tr>

                <!-- Un type d'activité prévu à la maquette dont les heures ne sont
                     pas toutes réparties. La phrase distingue le manque total du
                     manque partiel : « aucune heure répartie » sur un module où 18 h
                     le sont déjà est faux, et c'est le genre de faux qui fait
                     rouvrir une répartition déjà faite. -->
                <tr v-for="gap in mod.uncovered" :key="mod.id + '-' + gap.activity" class="text-ln-gray-500">
                  <td :class="stuckTd" class="!px-3 italic">
                    <ActivityTag :kind="gap.activity" muted />
                    <span class="ml-1.5 font-mono text-[11.5px] not-italic">{{ mod.code }}</span>
                    <span class="ml-1">{{ mod.label }}</span>
                  </td>
                  <td colspan="4" class="h-9 border-b border-ln-gray-100 px-3 text-left italic">
                    <template v-if="gap.assigned">{{ gap.assigned }} h réparties sur {{ gap.expected }} h prévues — il manque {{ gap.expected - gap.assigned }} h.</template>
                    <template v-else>{{ gap.expected }} h prévues à la maquette, aucune heure répartie.</template>
                    <button v-if="can('write:service')" type="button" class="ml-1 font-semibold not-italic text-ln-blue-600 disabled:cursor-not-allowed disabled:text-ln-gray-400"
                            :disabled="busy" @click="addLine()">Attribuer</button>
                  </td>
                  <td :class="bodyTd"></td>
                </tr>
              </template>
            </template>
          </template>

          <template #legend>
            <span>Un type d'activité à <b class="font-semibold text-ln-gray-900">zéro heure de maquette n'est pas un manque</b> : il n'est simplement pas prévu, et n'apparaît pas ici.</span>
            <span><b class="font-semibold text-ln-gray-900">Engagé</b> — validé + proposé, toutes filières confondues. Norme annuelle {{ plan.norm_hours || 400 }} h.</span>
          </template>
        </DenseTable>
      </section>

      <aside class="flex flex-col gap-4">
        <CoveragePanel :state="coverageState === 'denied' ? 'loading' : coverageState"
                       :modules="coverage.modules || []" @retry="loadCoverage" />

        <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <h3 class="text-[14px] font-semibold text-ln-gray-900">Charge des enseignants servis</h3>
            <p class="mt-0.5 text-caption text-ln-gray-500">Engagé toutes filières · norme {{ plan.norm_hours || 400 }} h</p>
          </header>
          <div class="px-4 py-3">
            <div v-for="t in teachers" :key="t.id" class="mb-3 last:mb-0">
              <p class="mb-1 flex items-baseline gap-2 text-caption">
                <router-link :to="{ name: 'service-charge', params: { teacher: t.id } }"
                             class="min-w-0 truncate text-ln-gray-700">{{ t.name }}</router-link>
                <span class="tabular ml-auto flex-shrink-0" :class="t.engaged > (plan.norm_hours || 400) ? 'text-ln-warning' : 'text-ln-gray-500'">
                  <b class="font-semibold">{{ t.engaged }} h</b> / {{ plan.norm_hours || 400 }}
                </span>
              </p>
              <div class="h-1.5 overflow-hidden rounded-full bg-ln-gray-100">
                <span class="block h-full rounded-full"
                      :class="t.engaged > (plan.norm_hours || 400) ? 'bg-ln-warning' : 'bg-ln-blue-800'"
                      :style="{ width: Math.min(100, Math.round((t.engaged / (plan.norm_hours || 400)) * 100)) + '%' }"></span>
              </div>
            </div>
            <p class="mt-3 text-caption leading-relaxed text-ln-gray-500">
              Ces totaux comptent toutes les filières. Le détail hors de la vôtre ne vous est pas
              communiqué. Le nom de chaque enseignant ouvre <b class="font-semibold">son</b> bilan de charge —
              un bilan porte sur une personne, et le lien doit dire laquelle.
            </p>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 3 · Répartition — écran N1 du lot 6 corrigé.
 *
 * L'axe de l'écran est « un module se partage » : les lignes sont GROUPÉES par
 * unité puis par module, et le manque se lit comme une ligne absente, pas comme
 * un chiffre qui ne tombe pas juste.
 *
 * ⚠️ CORRECTION DU LOT 6 : la couverture se calcule sur les HEURES contre le
 * volume de maquette, jamais sur le nombre de lignes. Deux lignes de 9 h pour
 * 18 h de maquette sont un PARTAGE légitime. Le front ne calcule rien : il
 * reçoit `covered_hours` / `expected_hours` et affiche. Un zéro de maquette
 * n'est pas un manque et n'apparaît pas.
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  DenseTable, StatusPill, StateBanner, BatchReport, stuckTh, stuckTd, headTh, bodyTd,
} from '../components/index.js';
import ActivityTag from './repartition/ActivityTag.vue';
import CoveragePanel from './repartition/CoveragePanel.vue';
import ServiceLineForm from './repartition/ServiceLineForm.vue';
import ProgramPicker from './planning/ProgramPicker.vue';
import { credits } from './notes/credits.js';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useProgramScope } from '../composables/useProgramScope.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  getServicePlan, getServiceCoverage, getServiceLine, versionPerimee, ligneEnDouble,
  createServiceLine, updateServiceLine, proposeServicePlan, carryOverServicePlan, deleteServiceLine,
} from '../api/service.js';

const { can } = useSession();
const { params } = useAcademicContext();
/**
 * LA RÉSOLUTION DE FILIÈRE MANQUAIT (RF-G-01 AN-03 : un appel sans `program`
 * levait un 500). `useProgramScope` la porte comme aux écrans Groupes/Planning :
 * portée verrouillée du RF (libellé), sélecteur pour un rôle global.
 */
const { program, load: loadProgram } = useProgramScope();

const planRes = useResource(getServicePlan, { isEmpty: (d) => !d?.groups?.length });
const coverageRes = useResource(getServiceCoverage, { isEmpty: (d) => !d?.modules?.length });

const planState = planRes.state;
const coverageState = coverageRes.state;
const filter = ref('all');

const plan = computed(() => planRes.data.value || {});
const coverage = computed(() => coverageRes.data.value || {});
/** S2 — MANDAT-42, lot 29 (A-42-64) : un module entre dans la répartition quand ses heures et son plan de groupes existent. */
const aucunModulePret = computed(() => coverageRes.state.value === 'empty');
const groups = computed(() => plan.value.groups || []);
const teachers = computed(() => plan.value.teachers || []);

const allLines = computed(() =>
  groups.value.flatMap((ue) => (ue.modules || []).flatMap((m) => m.lines || [])));
const draftCount = computed(() => allLines.value.filter((l) => l.status === 'brouillon' && l.teacher).length);
const moduleCount = computed(() => groups.value.reduce((n, ue) => n + (ue.modules?.length || 0), 0));
const incompleteCount = computed(() =>
  groups.value.reduce((n, ue) => n + (ue.modules || []).filter((m) => m.uncovered?.length).length, 0));

/**
 * Les trois pastilles comptent LA MÊME CHOSE : des modules. Le premier jet
 * comptait des modules, des modules, puis des lignes — « 7 · 4 · 13 » côte à
 * côte, un ordre de grandeur d'écart, et un clic qui filtrait quand même des
 * modules. Sur un écran où trois totaux doivent s'accorder, un compteur qui
 * change d'unité en cours de rangée suffit à perdre la confiance.
 */
const draftModuleCount = computed(() =>
  groups.value.reduce((n, ue) =>
    n + (ue.modules || []).filter((m) => (m.lines || []).some((l) => l.status === 'brouillon')).length, 0));

const filters = computed(() => [
  { key: 'all', label: 'Tous les modules', count: moduleCount.value },
  { key: 'incomplete', label: 'Modules incomplets', count: incompleteCount.value },
  { key: 'draft', label: 'Modules en brouillon', count: draftModuleCount.value },
]);

const visibleGroups = computed(() => {
  if (filter.value === 'all') return groups.value;
  return groups.value
    .map((ue) => ({
      ...ue,
      modules: (ue.modules || []).filter((m) =>
        filter.value === 'incomplete'
          ? m.uncovered?.length
          : (m.lines || []).some((l) => l.status === 'brouillon')),
    }))
    .filter((ue) => ue.modules.length);
});

const subtitle = computed(() => {
  const p = plan.value;
  if (planState.value !== 'ready') return { empty: 'Aucun module à répartir', error: 'Lecture impossible' }[planState.value] || 'Chargement de la répartition';
  return [p.year_label, (p.module_count || 0) + (p.module_count > 1 ? ' modules' : ' module'), (p.count || 0) + (p.count > 1 ? ' lignes' : ' ligne'),
    p.covered_modules != null ? p.covered_modules + ' modules couverts sur ' + p.module_count : null,
    // F3-PROV : le total « posé sans titulaire » se DIT (données serveur)
    p.unassigned_draft_hours > 0
      ? p.unassigned_draft_hours + ' h posées sans titulaire' : null]
    .filter(Boolean).join(' · ');
});
const groupesDAvant = computed(() => allLines.value.filter((l) => l.group_year));
/** Les motifs de renvoi d'un module, chacun une fois : un renvoi pose le même motif sur toutes ses lignes. */
function renvois(mod) { return [...new Set((mod.lines || []).map((l) => l.return_reason).filter(Boolean))]; }
const stateNote = computed(() =>
  plan.value.state === 'brouillon'
    ? "Aucune ligne n'est encore proposée — tout est modifiable."
    : plan.value.state_note || '');

/* ── Actes BRANCHÉS (M2 g3) — create/update (formulaire), propose et carry
 * (rapports de masse). Le motif de chaque acte est le contrat serveur de
 * `service_allocation.py`. MANDAT-12 (M7) : `delete` est branché, sur un Brouillon seul. ── */
const pending = ref('');
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture du plan.
const { jouer } = useActe(busy);
/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : le plan montré est-il celui de l'année et de la filière du contexte ?
 * `data` n'est jamais vidé : après un changement de filière, ou une relecture en échec, l'écran garde le plan d'avant.
 * Ajouter, proposer, reprendre, modifier et supprimer visaient alors le contexte neuf avec les lignes de l'ancien.
 */
const planDuContexte = computed(() => memeContexte(planRes.dataParams.value, {
  academic_year: params.value.academic_year, program: program.value,
}));

/* MANDAT-12 (M7) — supprimer une ligne Brouillon (`delete_service_line`, on_trash : Brouillon seul).
 * La cible est l'IDENTIFIANT de la ligne : un objet passé par `ref()` devient un proxy, et
 * `mod.lines.includes(proxy)` ne le retrouvait jamais — la confirmation ne s'affichait pas. */
const deleteTarget = ref(null);
/** La ligne visée, avec le code de son module — ce que la confirmation nomme. */
const deleteLine = computed(() => {
  if (!deleteTarget.value) return null;
  for (const ue of groups.value) {
    for (const m of (ue.modules || [])) {
      const l = (m.lines || []).find((x) => x.id === deleteTarget.value);
      if (l) return { ...l, code: m.code };
    }
  }
  return null;
});
async function removeLine(lineId) {
  actError.value = '';
  if (!planDuContexte.value || !deleteLine.value) return;
  try {
    await jouer(async () => { await deleteServiceLine({ name: lineId }); deleteTarget.value = null; }, loadAll);
  } catch (e) { actError.value = e.message || 'Suppression refusée.'; }
}
const report = ref(null);
const reportTitle = ref('');
const formOpen = ref(false);
const editLine = ref(null);
// MANDAT-33 (C4) : le refus de l'enregistrement, dit DANS le formulaire ({ message, lead?, version, relireId,
// existante }). `relireId` : la ligne que « Relire » relit — celle du 409, ou celle dont la lecture a échoué.
const formError = ref(null);
// MANDAT-33 (relecture G4, D2) : ce que le formulaire dit après une lecture neuve (« Relire », « Ouvrir la ligne
// existante ») — ses champs repartent de la version enregistrée, la saisie d'avant est perdue : il le dit.
const noteLecture = ref('');
// MANDAT-33 (C3) : la ligne en lecture (son identifiant), pour « Modifier », « Relire », « Ouvrir la ligne existante ».
const lectureLigne = ref(null);
let lectureSeq = 0;
/** MANDAT-33 (relecture G4, constat 7) : un autre geste (ajouter, fermer, enregistrer) abandonne la lecture en cours —
 * revenue après lui, elle rouvrait le formulaire sur la ligne lue, par-dessus la saisie. */
function oublierLecture() { lectureSeq += 1; lectureLigne.value = null; }

// Options des listes du formulaire — LUES du plan (aucun identifiant inventé).
const formOptions = computed(() => {
  const courseSet = new Set();
  for (const ue of groups.value) for (const m of (ue.modules || [])) courseSet.add(m.code);
  // Lot 64 (E-43) : tout enseignant actif et tout groupe de la filière — avant, seuls ceux qu'une ligne portait déjà : la
  // répartition d'une filière neuve ne pouvait pas commencer. Ceux des lignes restent offerts (un enseignant parti, un groupe clos).
  const groupSet = new Set(plan.value.group_choices || []);
  for (const l of allLines.value) if (l.group) groupSet.add(l.group);
  const parId = new Map([...(plan.value.teacher_choices || []), ...teachers.value].map((t) => [t.id, t.name]));
  return {
    courses: [...courseSet],
    teachers: [...parId].map(([id, name]) => ({ id, name })),
    groups: [...groupSet],
  };
});

function notBuilt(what) {
  pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré.";
}
function addLine() {
  pending.value = ''; actError.value = '';
  if (!planDuContexte.value) return;
  oublierLecture();
  editLine.value = null; formError.value = null; noteLecture.value = ''; formOpen.value = true;
}
function closeForm() {
  oublierLecture();
  formOpen.value = false; editLine.value = null; formError.value = null; noteLecture.value = '';
}

/**
 * MANDAT-33 (C3, Q-33-2) : « Modifier » ouvre la ligne LUE par `list_service_lines` — avec sa version (`modified`),
 * que l'enregistrement renvoie. Avant, le formulaire partait du plan (`get_service_plan`, sans version) : une ligne
 * changée ailleurs entre-temps était écrasée sans un mot. Sert aussi « Relire » (après un 409) et « Ouvrir la ligne
 * existante » (après un 417). Une lecture dépassée (contexte changé, autre ligne ouverte) est ignorée.
 */
async function ouvrirLigne(id, note = '') {
  pending.value = ''; actError.value = '';
  if (!planDuContexte.value || !id) return;
  const seq = ++lectureSeq;
  lectureLigne.value = id;
  try {
    const ligne = await getServiceLine({ name: id, program: program.value, academic_year: params.value.academic_year });
    if (seq !== lectureSeq) return;
    if (!ligne || ligne.status !== 'brouillon') {
      closeForm();
      actError.value = !ligne
        ? "Cette ligne n'est plus dans la répartition : elle a été supprimée entre-temps. La liste est relue."
        : 'Cette ligne a été proposée entre-temps : elle ne se modifie plus ici. La liste est relue.';
      loadAll();
      return;
    }
    // Le formulaire reste monté (relecture G4, A1 : le remonter perdait le retour du focus) ; il repart de la ligne lue.
    editLine.value = ligne; formError.value = null; noteLecture.value = note; formOpen.value = true;
  } catch (e) {
    if (seq !== lectureSeq) return;
    const phrase = e.message || "La ligne n'a pas pu être lue.";
    // Relecture G4, constat 4 : « Relire » relit CETTE ligne (pas la ligne ouverte), sous une phrase de lecture.
    if (formOpen.value) formError.value = { message: phrase, lead: 'Lecture impossible.', version: true, relireId: id };
    else actError.value = phrase;
  } finally {
    if (seq === lectureSeq) lectureLigne.value = null;
  }
}

async function submitLine(values) {
  actError.value = ''; formError.value = null; noteLecture.value = '';
  oublierLecture();
  if (!planDuContexte.value) return;
  const ligne = editLine.value;
  const payload = { ...values, program: program.value, academic_year: params.value.academic_year };
  try {
    await jouer(async () => {
      if (ligne) await updateServiceLine({ name: ligne.id, modified: ligne.modified, ...payload });
      else await createServiceLine(payload);
      closeForm();
    }, loadAll);
  } catch (e) {
    // MANDAT-33 (contrat de MANDAT-35) : 409, la ligne a changé depuis sa lecture → « Relire » ; 417 sur une clé que
    // porte déjà une ligne du plan lu → « Ouvrir la ligne existante » (Q-33-8). La phrase est celle du serveur.
    const existante = e && e.status === 417 ? ligneEnDouble(groups.value, values, ligne && ligne.id) : null;
    // Relecture G4, constat 3 : la ligne existante ne s'ouvre que si elle se modifie encore (Brouillon) ; proposée
    // ou validée, la phrase le dit — l'ouvrir fermait le formulaire, et sa saisie, sur « proposée entre-temps ».
    const ouvrable = !!existante && existante.status === 'brouillon';
    const refus = {
      message: (e.message || 'Enregistrement refusé.') + (existante && !ouvrable
        ? ' La ligne existante est déjà proposée ou validée : elle ne se modifie plus ici.' : ''),
      version: !!ligne && versionPerimee(e),
      relireId: ligne ? ligne.id : null,
      existante: ouvrable ? { id: existante.id } : null,
    };
    if (formOpen.value) formError.value = refus;
    else actError.value = refus.message;
  }
}

async function propose() {
  actError.value = ''; pending.value = '';
  if (!planDuContexte.value) return;
  const envoi = { program: program.value, academic_year: params.value.academic_year };
  try {
    await jouer(async () => {
      report.value = await proposeServicePlan(envoi);
      reportTitle.value = 'Proposition à la validation';
    }, loadAll);
  } catch (e) {
    actError.value = e.message || 'Proposition refusée.';
  }
}

async function carry() {
  actError.value = ''; pending.value = '';
  // MANDAT-33 : la reprise vise le plan MONTRÉ — vérifié être celui du contexte — et l'année d'avant que CE plan annonce.
  if (!planDuContexte.value) return;
  const from = plan.value.previous_year_label;
  const envoi = { program: program.value, from_year: from, to_year: params.value.academic_year };
  try {
    await jouer(async () => {
      report.value = await carryOverServicePlan(envoi);
      reportTitle.value = 'Reconduction depuis ' + from;
    }, loadAll);
  } catch (e) {
    actError.value = e.message || 'Reconduction refusée.';
  }
}

function loadPlan() { return planRes.load({ ...params.value, program: program.value }); }
function loadCoverage() { return coverageRes.load({ ...params.value, program: program.value }); }
// MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : aucun appel sans année ni filière — l'observateur partait sans année
// (seul le montage gardait). Rend la relecture, que `jouer` attend.
function loadAll() {
  if (!params.value.academic_year || !program.value) return undefined;
  return Promise.all([loadPlan(), loadCoverage()]);
}

onMounted(async () => {
  await loadProgram();
  loadAll();   // pas d'appel sans contexte NI sans filière (§5, AN-03)
});
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : un changement de contexte ou de filière ferme ce qui visait l'autre
// plan — le formulaire, la confirmation de suppression, le rapport, une lecture de ligne en cours.
watch([params, program], () => {
  closeForm(); deleteTarget.value = null; report.value = null;
  loadAll();
});
</script>

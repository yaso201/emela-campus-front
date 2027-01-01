<template>
  <div>
    <StructureTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Maquette</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">{{ selectedUe?.label || 'Maquette' }}</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProgramPicker />
        <button type="button" class="ln-btn-secondary" @click="openHistory">Historique</button>
        <button v-if="can('write:structure')" type="button" class="ln-btn-primary" :disabled="!dirty || busy || !detailDuChoix" @click="save">Enregistrer</button>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />
    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
    <!-- S1 (D-BACK-REECRITURE-SANS-VERSION-AUTRES-01) : un collègue a modifié l'unité ; on la relit avant de recommencer. -->
    <p v-if="actError && uePerimee === selectedUeId" class="mb-4">
      <button type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy" @click="reprendreUe">Relire l'unité</button>
      <span class="ml-3 text-caption text-ln-gray-600">Votre saisie est remplacée par ce qui est enregistré.</span>
    </p>
    <StateBanner v-if="ecart" variant="warning" lead="À vérifier." :text="ecart" />
    <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />

    <UeForm v-if="createOpen" :program="program" :term-label="termLabel"
            :options="{ levels: tree.data.value?.levels || [] }" :error="createError" :busy="busy"
            @cancel="createOpen = false" @submit="submitUe" />

    <StateBanner v-if="maquetteState === 'valide'" variant="info"
                 :lead="validatedLead"
                 :text="lockSentence" />

    <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[352px_1fr]">
      <TreeEditor :nodes="nodes" :selected-id="selectedId" :add-actions="addActions"
                  :state="rienTrouve ? 'empty' : treeState === 'denied' ? 'loading' : treeState"
                  :state-title="rienTrouve ? 'Aucun résultat' : treeState === 'error' ? 'Lecture impossible' : 'Aucune structure pour cette année'"
                  :state-message="rienTrouve ? 'Aucune unité ni aucun module de cette année ne porte « ' + filtre.trim() + ' ».' : treeState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'La maquette de cette filière n’a pas encore été créée. Elle se crée unité par unité.'"
                  @filter="filtre = $event"
                  max-height="560px"
                  @select="select" @toggle="toggle" @add="add" @expand-all="expandAll" @retry="loadTree" />

      <ObjectPanel :title="selectedUe?.label" :subtitle="panelSubtitle"
                   :warning="editWarning"
                   :state="selectedUeId ? 'ready' : 'empty'"
                   state-title="Choisissez une unité"
                   state-message="Sélectionnez une unité dans l'arbre pour en voir l'identité, ses modules et ses filières partenaires. Un semestre ne porte ni volume ni module.">
        <template #header-right>
          <StatusPill v-if="selectedUe?.status" :status="selectedUe.status" />
        </template>

        <!-- Identité -->
        <section class="mb-6">
          <h4 class="mb-3 border-b border-ln-gray-200 pb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Identité</h4>
          <div class="flex min-h-[44px] flex-wrap items-center gap-3 border-b border-ln-gray-100 py-2">
            <label for="ue-code" class="w-[104px] flex-shrink-0 text-body-sm font-medium text-ln-gray-700">Code</label>
            <input id="ue-code" v-model="form.code" type="text" :readonly="usageLocked"
                   class="h-8 w-[196px] rounded-sm-ln border border-ln-gray-300 px-3 font-mono text-body-sm text-ln-gray-900 outline-none read-only:bg-ln-gray-50 read-only:text-ln-gray-500 focus:border-ln-blue-600" />
            <!-- Le verrou n'est ni un succès ni une alerte : l'encart voisin
                 porte déjà l'explication et son ton. Une pastille verte ici
                 dirait le contraire de l'ambre à trois centimètres. -->
            <StatusPill :status="usageLocked ? 'echue' : 'propose'"
                        :label="usageLocked ? 'Verrouillé' : 'Modifiable'" />
          </div>
          <div class="flex min-h-[44px] flex-wrap items-center gap-3 py-2">
            <label for="ue-label" class="w-[104px] flex-shrink-0 text-body-sm font-medium text-ln-gray-700">Intitulé</label>
            <input id="ue-label" v-model="form.label" type="text"
                   class="h-8 min-w-0 flex-1 rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
          </div>

          <!-- A6 : ce n'est pas la validation qui fige, c'est l'usage aval -->
          <div class="mt-3 flex gap-3 rounded-md-ln border p-3 text-caption leading-relaxed"
               :class="usageLocked ? 'border-[#F3D9A6] bg-ln-warning-bg text-[var(--ln-warning-ink)]' : 'border-ln-blue-200 bg-ln-blue-50 text-ln-gray-700'">
            <svg class="mt-0.5 h-4 w-4 flex-shrink-0" :class="usageLocked ? 'text-ln-warning' : 'text-ln-blue-700'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.2" /></svg>
            <p v-if="usageState === 'loading'">Vérification de l'usage aval de cette unité…</p>
            <p v-else-if="usageState === 'error'">
              L'usage aval n'a pas pu être lu. <b class="font-semibold">Le code est traité comme verrouillé</b> tant que
              la réponse manque : mieux vaut refuser une modification permise que d'en permettre une qui casse des notes.
              <button type="button" class="ml-1 font-semibold text-ln-blue-600 underline" @click="loadUsage">Réessayer</button>
            </p>
            <p v-else v-html="usageSentence"></p>
          </div>
        </section>

        <!-- Modules et volumes -->
        <section class="mb-6">
          <div class="mb-3 flex flex-wrap items-center gap-2 border-b border-ln-gray-200 pb-2">
            <h4 class="mr-auto text-micro font-bold uppercase tracking-wider text-ln-gray-500">Modules et volumes</h4>
            <!-- MANDAT-12 (M3) : composer (maquette, write:structure) et créer (charpente, write:modules) sont
                 deux actes, de deux acteurs : deux boutons, chacun rendu à qui le porte (règle 3). -->
            <button v-if="can('write:structure')" type="button" class="ln-btn-secondary !h-[30px]" :disabled="busy || !selectedUeId"
                    @click="openCatalogue">+ Composer un module</button>
            <button v-if="can('write:modules')" type="button" class="ln-btn-secondary !h-[30px]" :disabled="busy || !selectedUeId"
                    @click="openModule(null)">+ Créer un module</button>
          </div>
          <div v-if="catalogueOpen" class="mb-3 overflow-hidden rounded-md-ln border border-ln-gray-300 bg-white" role="dialog"
               aria-label="Composer un module">
            <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
              <div class="mr-auto">
                <h3 class="text-[14px] font-semibold text-ln-gray-900">Composer un module dans l'unité</h3>
                <p class="mt-0.5 text-caption text-ln-gray-500">
                  Les modules rattachés à cette unité. Un module déjà rattaché à une autre unité n'est pas proposé.
                </p>
              </div>
              <button type="button" class="ln-btn-secondary" @click="catalogueOpen = false">Fermer</button>
            </header>
            <!-- Audit de conception MANDAT-12 (haut 2) et revue de code (bas 9) : le catalogue a ses états — un
                 squelette pendant la lecture (jamais la liste de l'unité d'avant, dont les boutons auraient composé
                 un module d'ailleurs), le vide nommé, l'erreur et « Réessayer ». -->
            <BlockState v-if="catalogueState !== 'ready'" :state="catalogueState === 'denied' ? 'loading' : catalogueState"
                        :rows="3" class="m-4" :title="catalogueState === 'error' ? 'Lecture impossible' : 'Aucun module rattaché à cette unité'"
                        :message="catalogueState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Un module se compose dans l’unité qui le porte : créez-le d’abord (+ Créer un module), ou vérifiez son rattachement.'"
                        @retry="catalogueRes.load({ ue: selectedUeId })" />
            <ul v-else class="px-4 py-2">
              <li v-for="m in catalogue" :key="m.course" class="flex flex-wrap items-center gap-3 border-b border-ln-gray-100 py-2 text-caption last:border-0">
                <span class="font-mono text-[11.5px] text-ln-gray-500">{{ m.module_code }}</span>
                <span class="text-ln-gray-900">{{ m.course_name }}</span>
                <span class="text-ln-gray-500">· coefficient {{ credits(m.coefficient) }} · {{ m.module_nature }}</span>
                <StatusPill v-if="m.attached" class="ml-auto" status="valide" label="Composé" />
                <button v-else type="button" class="ln-btn-secondary !h-[28px] !px-3 ml-auto" :disabled="busy"
                        @click="attach(m)">Composer</button>
              </li>
            </ul>
          </div>
          <!-- C4 : la confirmation du retrait vit HORS du tableau, pour ne jamais l'élargir. -->
          <div v-if="detachTarget" class="mb-3 rounded-md-ln border border-ln-warning bg-ln-warning-bg p-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]"
               role="alertdialog">
            <b class="font-semibold">Retirer {{ detachTarget.code }} de l'unité ?</b> Le module reste rattaché, sans être
            composé : la maquette repasse en brouillon et se repropose à la validation.
            <span class="mt-2 flex gap-2">
              <button type="button" class="ln-btn-secondary !h-[28px]" @click="detachTarget = null">Annuler</button>
              <button type="button" class="ln-btn-danger !h-[28px]" :disabled="busy" @click="detach(detachTarget)">Retirer de l'unité</button>
            </span>
          </div>
          <DenseTable :state="detailState === 'denied' ? 'loading' : detailState" :row-height="44"
                      :skeleton-widths="[220, 56, 56, 56, 64]" max-height="none"
                      :state-title="detailState === 'error' ? 'Lecture impossible' : 'Aucun module'" :state-message="detailState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Cette unité n’a pas encore de module.'">
            <template #head>
              <tr>
                <th :class="headTh" class="!text-left">Module</th>
                <th v-for="c in ACTIVITIES" :key="c.key" :class="headTh">{{ c.label }}</th>
                <th :class="headTh">Total</th>
                <th v-if="can('write:modules') || can('write:structure')" :class="headTh"></th>
              </tr>
            </template>
            <template #body>
              <!-- Le module cliqué dans l'arbre est marqué ici : le clic conduit à
                   son unité, et il faut qu'il se voie — sinon il semble sans effet. -->
              <tr v-for="m in modules" :key="m.id"
                  :class="m.id === selectedModuleId ? 'bg-ln-blue-50 shadow-[inset_2px_0_0_var(--ln-blue-800)]' : ''">
                <td :class="bodyTd" class="!text-left">
                  <span class="font-mono text-[11.5px] text-ln-gray-500">{{ m.code }}</span> {{ m.label }}
                </td>
                <td v-for="c in ACTIVITIES" :key="c.key" :class="bodyTd">
                  <span :class="m.volumes[c.key] ? '' : 'text-ln-gray-400'">{{ m.volumes[c.key] || '—' }}</span>
                </td>
                <td :class="bodyTd" class="font-semibold">{{ moduleTotal(m) }}</td>
                <td v-if="can('write:modules') || can('write:structure')" :class="bodyTd">
                  <span class="inline-flex gap-1.5">
                    <button v-if="can('write:modules')" type="button"
                            class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                            :disabled="busy" @click="openModule(m)">Modifier…</button>
                    <!-- S2 — MANDAT-42, lot 32 : sans poids d'épreuve, aucune moyenne. -->
                    <button v-if="can('write:modules')" type="button" :aria-label="'Poids des épreuves, ' + m.label"
                            class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                            :disabled="busy" @click="poidsDe = m">Poids…</button>
                    <button v-if="can('write:structure')" type="button"
                            class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                            :disabled="busy" @click="detachTarget = m">Retirer…</button>
                  </span>
                </td>
              </tr>
            </template>
            <template #footbar>
              <div class="flex items-center gap-4 border-t border-ln-gray-300 bg-ln-gray-50 px-3 py-2 text-caption">
                <span class="font-semibold text-ln-gray-900">Total de l'unité</span>
                <span class="tabular ml-auto font-semibold text-ln-gray-900">{{ ueTotal }} h</span>
              </div>
            </template>
            <template #legend>
              <span>Un volume à <b class="font-semibold text-ln-gray-900">zéro n'est pas un manque</b> : le type d'activité n'est simplement pas prévu à la maquette. C'est cette allocation qui fait foi pour la couverture de la répartition.</span>
            </template>
          </DenseTable>
        </section>

        <!-- A6 : les responsables des filières partenaires sont nommés -->
        <section>
          <h4 class="mb-3 border-b border-ln-gray-200 pb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
            Mutualisation — filières partenaires
          </h4>
          <DenseTable :state="partnersState" :row-height="44" :skeleton-widths="[240, 240, 96]" max-height="none"
                      :state-title="partnersState === 'error' ? 'Lecture impossible' : 'Unité non mutualisée'"
                      :state-message="partnersState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Cette unité n’est servie que par cette filière. Une modification de volume n’engage personne d’autre.'">
            <template #head>
              <tr>
                <th :class="headTh" class="!text-left">Filière</th>
                <th :class="headTh" class="!text-left">Responsable de formation</th>
                <th :class="headTh">État</th>
              </tr>
            </template>
            <template #body>
              <tr v-for="p in partners" :key="p.id">
                <td :class="bodyTd" class="!text-left">{{ p.program }}</td>
                <td :class="bodyTd" class="!text-left">
                  <span v-for="r in p.responsables || []" :key="r.user" class="block">{{ r.full_name || r.user }}
                    <span class="ml-1 font-mono text-[11.5px] text-ln-gray-500">{{ r.user }}</span></span>
                  <span v-if="!p.responsables?.length" class="text-caption text-ln-gray-500">{{ sansResponsable(p) }}</span>
                </td>
                <td :class="bodyTd"><StatusPill :status="p.active ? 'valide' : 'brouillon'" :label="p.active ? 'Active' : 'Retirée'" /></td>
              </tr>
            </template>
            <template #legend>
              <span>Ces responsables sont nommés parce qu'une modification de volume ou de code les concerne directement. Une filière <b class="font-semibold text-ln-gray-900">retirée reste visible</b> — elle a produit des inscriptions dans le passé.</span>
            </template>
          </DenseTable>
        </section>

        <template #actions>
          <ActionBar :actions="actions" :attribution="attribution" :hint="actionHint" @act="act" />
        </template>
      </ObjectPanel>
    </div>

    <!-- MANDAT-33 (C2) : `:key` — chaque ouverture monte un formulaire neuf ; « Relire » le garde monté (A1). -->
    <ModuleForm v-if="moduleForm" :key="moduleFormKey" :ue-label="selectedUe?.label || ''" :initial="moduleForm.initial"
                :error="moduleError" :busy="busy" :perimee="modulePerime" :relecture="relectureModule" :relu="moduleRelu"
                @cancel="moduleForm = null" @submit="submitModule" @relire="relireModule" />
    <PoidsForm v-if="poidsDe" :key="poidsDe.id" :module="poidsDe" @fermer="poidsDe = null" @pose="poidsPoses" />

    <!-- Renvoi au brouillon : un acte à motif, jamais un champ en bas de page -->
    <div v-if="reasonOpen" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <ReasonStep class="w-full max-w-2xl" name="maquette-draft"
                  :title="'Renvoyer le semestre ' + termLabel + ' au brouillon'"
                  subtitle="Les unités proposées de ce semestre redeviennent modifiables ; les unités validées ne bougent pas. Les unités déjà servies en aval conservent leur verrou : un renvoi au brouillon ne déverrouille pas un code que des notes utilisent."
                  reason-label="Catégorie du motif"
                  :reason-groups="draftReasons"
                  detail-label="Précision"
                  detail-placeholder="Ce qui doit être revu avant une nouvelle proposition…"
                  detail-hint="Le motif reste attaché à la maquette et lisible par le responsable de formation."
                  confirm-label="Renvoyer au brouillon" :busy="busy"
                  footnote="La catégorie dit quoi reprendre."
                  @cancel="reasonOpen = false" @submit="submitDraft" />
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 2 · Structure — éditeur de maquette (lot 2 écran 1, amendé A6 du lot 8).
 *
 * Deux amendements portés ici :
 *  · le verrou du code suit l'USAGE AVAL, pas la validation. Une inscription
 *    suffit ; les deux comptes sont affichés pour dire d'où vient le verrou.
 *  · les responsables des filières partenaires sont NOMMÉS — la donnée existe,
 *    et une modification les concerne.
 *
 * L'usage aval est un appel distinct (get_ue_downstream_usage) : en attendre la
 * réponse pour rendre le champ serait un écran figé sur un détail. Le champ est
 * donc verrouillé PAR DÉFAUT et se libère à la réponse — l'inverse permettrait
 * une frappe qui casse des notes.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  TreeEditor, ObjectPanel, DenseTable, StatusPill, StateBanner, ActionBar, ReasonStep,
  headTh, bodyTd,
} from '../components/index.js';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useProgramScope } from '../composables/useProgramScope.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  getStructureTree, getUe, getUeDownstreamUsage, getModuleForm, etatDuSemestre, semestreComplet,
  getMaquetteValidationStatus, getUeSharedPrograms,
  createUe, updateUe, proposeMaquette, validateMaquette, returnMaquetteToDraft,
  listUeModuleCatalogue, createModule, updateModule, attachModuleToUe, detachModuleFromUe,
} from '../api/structure.js';
import { versionPerimee } from '../api/service.js';
import ProgramPicker from './planning/ProgramPicker.vue';
import BlockState from '../components/internal/BlockState.vue';
import ModuleForm from './structure/ModuleForm.vue';
import PoidsForm from './structure/PoidsForm.vue';
import UeForm from './structure/UeForm.vue';
import StructureTabs from './structure/StructureTabs.vue';
import { enClair } from './structure/dates.js';
import { credits } from './notes/credits.js';
import { filtrerArbre } from './structure/filtreArbre.js';
import { ACTIVITES, CAPACITES, constat, heuresPlates, resynchroniser } from './structure/saisie.js';
import { motifEnClair } from './motif.js';

const { can } = useSession();
const { params, term } = useAcademicContext();
const { program, load: loadProgram } = useProgramScope();
const termLabel = computed(() => term.value?.label || params.value.term || '');

// S1 — MANDAT-40, lot 12 : TA et Autres se montrent quand une unité en prévoit ; tus, ils manquaient au total.
const ACTIVITIES = computed(() => ACTIVITES.map((t) => ({ key: t.toLowerCase(), label: t }))
  .filter((c) => !['ta', 'autres'].includes(c.key) || modules.value.some((m) => Number(m.volumes?.[c.key]))));

const tree = useResource(getStructureTree, { isEmpty: (d) => !d?.nodes?.length });
const detail = useResource((p) => getUe(p.ue), { isEmpty: (d) => !d });
const usage = useResource((p) => getUeDownstreamUsage(p.ue), { isEmpty: () => false });
// S1 — MANDAT-40, lot 20 (T4-06, T4-07) : l'état des MHC et des parcours du semestre, et qui prévenir d'une unité partagée.
const etats = useResource(getMaquetteValidationStatus, { localDenial: true, isEmpty: () => false });
const partage = useResource((p) => getUeSharedPrograms(p.ue), { localDenial: true, isEmpty: () => false });

const selectedId = ref(null);
const collapsed = reactive({});
const form = reactive({ code: '', label: '' });
/** S1 — MANDAT-40 : l'unité lue et la dernière valeur lue de chaque champ (`resynchroniser`). */
const ueLue = { cle: null, code: '', label: '' };
const reasonOpen = ref(false);

/** Les états, exposés au patron comme refs de premier niveau. */
const treeState = tree.state;
const detailState = detail.state;
const usageState = usage.state;

/**
 * L'arbre arrive APLATI (level + parent) ; le composant 5 attend children pour
 * rendre le chevron. On le dérive ici plutôt que de le demander au serveur : la
 * paternité suffit à le savoir, et une liste aplatie reste plus simple à paginer.
 * Un nœud replié masque toute sa descendance, pas seulement ses enfants directs.
 */
const allNodes = computed(() => tree.data.value?.nodes || []);
const parentIds = computed(() => {
  const set = new Set();
  allNodes.value.forEach((n) => { if (n.parent) set.add(n.parent); });
  return set;
});
function hiddenByCollapse(node) {
  let p = node.parent;
  while (p) {
    if (collapsed[p]) return true;
    p = allNodes.value.find((n) => n.id === p)?.parent;
  }
  return false;
}
// S2 — MANDAT-42, lot 29 (A-42-65) : la case « Filtrer l'arbre… » n'était branchée à rien. Un résultat se montre même sous un nœud replié.
const filtre = ref('');
const rienTrouve = computed(() => tree.state.value === 'ready' && !!filtre.value.trim() && !nodes.value.length);
const nodes = computed(() =>
  filtrerArbre(allNodes.value, filtre.value)
    .filter((n) => filtre.value.trim() || !hiddenByCollapse(n))
    .map((n) => ({ ...n, children: parentIds.value.has(n.id), expanded: !collapsed[n.id] })));

const selected = computed(() => (tree.data.value?.nodes || []).find((n) => n.id === selectedId.value) || null);

/**
 * L'unité PORTEUSE de la sélection.
 *
 * L'arbre rend cliquables douze lignes : un semestre, quatre unités, sept
 * modules. Seules les unités sont des sujets de `get_ue` — charger un
 * identifiant de module ou de semestre là où l'on attend une unité le fait
 * légitimement échouer. Ce n'est pas au point d'entrée de deviner quel objet on
 * lui passe : c'est à l'écran de remonter au bon sujet.
 *
 * Un module remonte d'un cran — son `parent` EST son unité. Un semestre ne porte
 * aucune unité : rien n'est chargé et le panneau reste sur son état vide. Un
 * état vide est la réponse juste à « rien à montrer ici » ; une erreur ne l'est
 * pas.
 */
const selectedUeId = computed(() => {
  let node = selected.value;
  while (node && node.level > 2) node = allNodes.value.find((n) => n.id === node.parent);
  return node && node.level === 2 ? node.id : null;
});
const selectedUe = computed(() => allNodes.value.find((n) => n.id === selectedUeId.value) || null);

/** Le module cliqué — pour que le clic ait un effet visible dans le panneau. */
const selectedModuleId = computed(() =>
  selected.value && selected.value.level === 3 ? selected.value.id : null);
const maquette = computed(() => tree.data.value?.maquette || { state: 'brouillon' });
const modules = computed(() => detail.data.value?.modules || []);
const partners = computed(() => {
  const lus = partage.state.value === 'ready' && memeContexte(partage.dataParams.value, { ue: selectedUeId.value }) ? partage.data.value.programs || [] : null;
  return (detail.data.value?.partners || []).map((p) => ({ ...p, responsables: lus ? lus.find((x) => x.program === p.program)?.responsables || [] : null }));
});
/** « Personne » et « pas lu » ne se confondent pas : une unité partagée se modifie en sachant qui prévenir. */
const sansResponsable = (p) => (!p.active ? '—' : p.responsables ? 'aucun responsable lié à cette filière'
  : ['error', 'denied'].includes(partage.state.value) ? 'responsables illisibles' : '…');
watch(() => detail.data.value, (d) => { if (selectedUeId.value && d?.partners?.some((p) => p.active)) partage.load({ ue: selectedUeId.value }); });
const maquetteState = computed(() => maquette.value.state);
const partnersState = computed(() =>
  detail.state.value !== 'ready' ? 'loading' : (partners.value.length ? 'ready' : 'empty'));

const subtitle = computed(() => {
  const d = tree.data.value;
  if (!d) return tree.state.value === 'error' ? 'Lecture impossible' : 'Chargement de la maquette';
  // Le plafond se lit à côté du total déclaré : sans lui, « 27 crédits » ne dit
  // pas s'il reste de la place, et c'est précisément ce que le responsable
  // cherche à savoir en juillet.
  // S2 — MANDAT-42, lot 29 (A-42-66) : le plafond est celui d'UN semestre. Le total est donc celui du semestre de l'unité ouverte ;
  // celui de l'année entière se lisait « 60 crédits déclarés sur 30 ».
  const semestre = allNodes.value.find((n) => n.id === selectedUe.value?.parent);
  const declares = !semestre || semestre.credits == null ? null
    : semestre.label + ' : ' + credits(semestre.credits) + ' crédits portés par la filière'
      + (d.ects_cap ? ', sur ' + credits(d.ects_cap) : '') + (semestre.options ? ', toutes options comprises' : '');
  return [d.program_label, declares,
    partners.value.length ? 'mutualisée avec ' + partners.value.filter((p) => p.active).length + ' filières' : null]
    .filter(Boolean).join(' · ');
});
const panelSubtitle = computed(() =>
  maquette.value.validated_on ? 'Validée le ' + enClair(maquette.value.validated_on) : 'Brouillon');

/** Verrouillé par défaut : la réponse LIBÈRE, elle ne restreint pas. */
const usageLocked = computed(() => {
  if (usage.state.value !== 'ready') return true;
  return !!usage.data.value?.locked;
});
const usageSentence = computed(() => {
  const u = usage.data.value || {};
  const e = u.enrollments ?? 0, g = u.grades ?? 0;
  const counts = '<b class="font-semibold">' + e + ' inscription' + (e > 1 ? 's' : '') +
    '</b> et <b class="font-semibold">' + g + ' note' + (g > 1 ? 's' : '') + '</b>';
  if (u.locked) {
    return 'Le code est <b class="font-semibold">verrouillé</b> : cette unité compte ' + counts +
      '. Une seule inscription suffit — le renommer casserait des rattachements. L\'intitulé, lui, reste modifiable.';
  }
  return 'Le code reste modifiable tant qu\'aucun usage n\'existe en aval. Ce n\'est pas la validation qui le fige : ' +
    'ce sont les inscriptions et les notes. Cette unité compte ' + counts +
    ' — <b class="font-semibold">une seule inscription suffira à la verrouiller</b>.';
});
// C-14 (MANDAT-10) : la date de validation est celle que le serveur trace (`maquette.validated_on`), jamais une
// date écrite en dur — « 2 juillet 2026 » s'affichait quelle que soit la maquette.
const validatedLead = computed(() => {
  const on = tree.data.value?.maquette?.validated_on;
  return on ? 'Maquette validée le ' + enClair(on) + '.' : 'Maquette validée.';
});
const lockSentence = computed(() =>
  'La validation n\'a rien figé par elle-même : ce sont les inscriptions et les notes qui verrouillent un code. ' +
  'Modifier une unité validée la repasse en brouillon et exige une nouvelle validation.');

const editWarning = computed(() =>
  maquetteState.value === 'valide' && dirty.value
    ? { lead: 'Cette modification repassera la maquette en brouillon.',
        text: 'Elle devra être proposée puis validée de nouveau avant de servir aux inscriptions.' }
    : null);

const dirty = computed(() =>
  !!selectedUeId.value && (form.code !== (detail.data.value?.code || '') || form.label !== (detail.data.value?.label || '')));

const ueTotal = computed(() => modules.value.reduce((sum, m) => sum + moduleTotal(m), 0));
function moduleTotal(m) { return ACTIVITIES.value.reduce((s, c) => s + (Number(m.volumes?.[c.key]) || 0), 0); }

/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : l'arbre montré est-il celui de l'année et de la filière du contexte ?
 * `data` n'est jamais vidé : pendant une relecture, ou après une relecture en échec, l'arbre d'avant restait, et la
 * barre d'actions avec lui — les transitions partaient avec la filière et le semestre lus au clic.
 */
const arbreDuContexte = computed(() => memeContexte(tree.dataParams.value, {
  academic_year: params.value.academic_year, program: program.value,
}));
/**
 * MANDAT-33 (C1, D-MAQUETTE-RENVOI-VALIDE-01) : l'état du SEMESTRE du contexte — celui que les trois transitions visent
 * (`academic_term`) — et non plus l'agrégat de l'année. `null` (aucune action) tant que l'arbre n'est pas celui du
 * contexte, ou ne contient pas ce semestre. Avant tout chargement, l'agrégat retombait sur « brouillon » : « Proposer »
 * était offert dès le montage.
 */
const etatsDuContexte = computed(() => (etats.state.value === 'ready'
  && memeContexte(etats.dataParams.value, { program: program.value, academic_term: params.value.term }) ? etats.data.value : null));
const semestre = computed(() => (arbreDuContexte.value
  ? semestreComplet(etatDuSemestre(tree.data.value, params.value.term), etatsDuContexte.value) : null));
/** MANDAT-33 : le détail montré est-il celui de l'unité choisie ? (« Enregistrer » visait l'unité choisie avec le
 * libellé saisi sur la précédente, pendant la lecture de la nouvelle.) */
const detailDuChoix = computed(() => memeContexte(detail.dataParams.value, { ue: selectedUeId.value }));

/**
 * Règle 3 : l'action n'est pas rendue. Aucun grisé, aucune fuite. MANDAT-33 : tenue par le drapeau de l'acte. Chaque
 * transition s'offre sur SON sous-ensemble du semestre (relecture G4, constat 1) : un semestre mixte — une UE modifiée
 * dans un semestre validé repasse seule au brouillon — offre « Proposer » pour celle-là.
 */
const actions = computed(() => [
  { key: 'propose', label: 'Proposer à la validation', kind: 'primary', disabled: busy.value,
    visible: can('write:structure') && !!semestre.value?.proposable },
  { key: 'validate', label: 'Valider la maquette', kind: 'primary', disabled: busy.value,
    visible: can('validate:structure') && !!semestre.value?.validable },
  // Q-33-6 : le renvoi ne déplace que le « Proposé » — sur un semestre validé, le serveur le refuse.
  { key: 'draft', label: 'Renvoyer au brouillon…', kind: 'secondary', disabled: busy.value,
    visible: can('validate:structure') && !!semestre.value?.renvoyable },
]);
/**
 * MANDAT-33 (relecture G4, D1) : la barre agit sur le semestre de travail, pas sur l'unité ouverte — la trace et la
 * phrase le nomment. Sans semestre lu, la trace de l'année (comme avant).
 */
const attribution = computed(() => {
  const s = semestre.value;
  const t = s ? s.trace : maquette.value;
  if (t && t.proposed_by) {
    return 'Proposée le ' + enClair(t.proposed_on) + ' par <b class="font-semibold text-ln-gray-900">' + (t.proposed_by_name || t.proposed_by) + '</b>';
  }
  // F3-FORMES arb.4 : l'existant n'est JAMAIS reconstitué — l'écran le dit,
  // plutôt qu'un vide qui ressemblerait à un oubli.
  const etat = s ? s.state : maquetteState.value;
  return etat !== 'brouillon' && etat !== 'vide' ? 'Cycle antérieur à la trace — non tracé.' : '';
});
const actionHint = computed(() => {
  const portee = semestre.value && actions.value.some((a) => a.visible)
    ? 'Ces actes portent sur tout le semestre de travail (' + termLabel.value + '), pas sur la seule unité ouverte. '
    : '';
  const reste = semestre.value?.ailleurs?.length ? 'Hors des unités : ' + semestre.value.ailleurs.join(', ') + '. '
    : ['error', 'denied'].includes(etats.state.value) ? 'L’état des MHC et des parcours ne se lit pas. ' : '';
  return portee + reste + (maquetteState.value === 'valide'
    ? 'Une maquette validée sert de référence aux inscriptions, à la répartition et au planning.'
    : '');
});

const draftReasons = [{
  key: 'main',
  options: [
    { value: 'volumes', label: 'Volumes horaires à revoir' },
    { value: 'perimetre', label: 'Périmètre des unités ou des modules à revoir' },
    { value: 'mutualisation', label: 'Mutualisation à arbitrer avec une filière partenaire' },
    { value: 'autre', label: 'Autre — à préciser' },
  ],
}];

function select(id) { selectedId.value = id; }
function toggle(id) { collapsed[id] = !collapsed[id]; }
function expandAll() { Object.keys(collapsed).forEach((k) => { collapsed[k] = false; }); }
/**
 * ⚠️ AUCUN DE CES ACTES N'EST BRANCHÉ, ET ILS LE DISENT.
 *
 * Cinq d'entre eux étaient muets : `save` — le CTA primaire — et `openHistory`
 * avaient un corps vide ou réduit à un commentaire ; `submitDraft` ne faisait que
 * refermer le panneau de motif, ce qui ressemble à un succès après qu'on a rempli un
 * motif obligatoire ; `act` avalait en silence toute clé autre que `draft`.
 *
 * ⚠️ C'est la cinquième fois que cette classe se rejoue, et la règle était déjà
 * écrite dans trois vues : « un bouton muet est pire qu'un bouton absent :
 * l'utilisateur croit avoir agi. » Elle est maintenant gardée par l'audit.
 */
const pending = ref('');
const actError = ref('');
// S1 : l'enregistrement de l'unité a été refusé parce qu'elle a changé depuis sa lecture (409) : laquelle.
const uePerimee = ref('');
// S1 — MANDAT-40 : ce qui a été enregistré, tel que RELU au serveur.
const done = ref('');
// La relecture dément l'enregistrement, ou n'a pas abouti : l'acte, lui, n'a pas échoué.
const ecart = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture de l'arbre ou du détail.
const { jouer } = useActe(busy);
const createOpen = ref(false);
const createError = ref('');
function notBuilt(what) {
  pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré.";
}

/* ── Actes BRANCHÉS (M2 g2) — création/édition d'UE + cycle de maquette. ── */
function add() {
  pending.value = ''; actError.value = ''; createError.value = '';
  // Un bouton muet est pire qu'un bouton absent : l'ajout qui ne peut pas partir dit pourquoi.
  if (!params.value.term) { pending.value = "Choisissez d'abord le semestre de travail : une unité se crée dans un semestre."; return; }
  if (!arbreDuContexte.value) { pending.value = "La maquette de ce contexte est en cours de lecture : l'ajout s'ouvrira sur elle."; return; }
  createOpen.value = true;
}
/** La vue AJOUTE les clés de contexte (program, academic_term) — le formulaire n'en fabrique aucune. */
async function submitUe(values) {
  createError.value = ''; done.value = ''; ecart.value = '';
  if (!arbreDuContexte.value || !params.value.term) return;
  const envoi = { values: { ...values, program: program.value, academic_term: params.value.term } };
  try {
    await jouer(async () => { await createUe(envoi); createOpen.value = false; }, loadTree);
  } catch (e) { createError.value = e.message || 'Création refusée.'; }
}

async function save() {
  actError.value = ''; pending.value = ''; done.value = ''; ecart.value = '';
  uePerimee.value = '';
  const ue = selectedUeId.value;
  if (!ue || !detailDuChoix.value) return;
  // S1 — MANDAT-40 (D-GESTION-UE-CODE-PERDU-01) : un code modifié PART — avant, seul l'intitulé partait, et le code saisi
  // disparaissait sous un succès. Le serveur renomme l'unité, ou refuse en disant pourquoi. Il rend le code en capitales.
  const tape = { code: form.code, label: form.label };
  const codeLu = detail.data.value?.code || '';
  const saisie = { code: tape.code.trim() === codeLu ? codeLu : tape.code.trim().toUpperCase(), label: tape.label.trim() };
  const envoi = { ue, values: { ue_name: saisie.label, ...(saisie.code !== codeLu ? { ue_code: saisie.code } : {}) },
    ...(versionSaisie ? { modified: versionSaisie } : {}) };
  let nom = ue;
  try {
    // La relecture porte aussi le détail : sans elle, le formulaire restait « modifié » après l'enregistrement.
    await jouer(async () => {
      const out = await updateUe(envoi);
      nom = out?.name || ue;
      // Ce qui part est enregistré : la relecture peut le remplacer (capitales, espaces). Une frappe arrivée depuis reste.
      if (ueLue.cle === ue) Object.assign(ueLue, tape);
    }, async () => {
      await loadTree();
      if (selectedId.value === ue && nom !== ue) { ueLue.cle = nom; selectedId.value = nom; }
      await relireUe(nom);
      const lu = memeContexte(detail.dataParams.value, { ue: nom }) && detailState.value === 'ready' ? detail.data.value : null;
      const c = constat('Unité ' + nom, [{ key: 'code', label: 'Code' }, { key: 'label', label: 'Intitulé' }], saisie, lu);
      if (selectedUeId.value !== nom) return;
      if (c.ok) done.value = c.texte; else ecart.value = c.texte;
    });
  } catch (e) { actError.value = e.message || 'Enregistrement refusé.'; if (versionPerimee(e)) uePerimee.value = ue; }
}
/** « Relire l'unité » : le formulaire repart de ce qui est enregistré, sous la version relue. */
async function reprendreUe() {
  const ue = selectedUeId.value;
  await jouer(async () => {
    await loadTree();
    if (selectedUeId.value === ue) { ueLue.cle = null; await relireUe(ue); }
    if (detailState.value === 'ready') { actError.value = ''; uePerimee.value = ''; }
  });
}

/** Proposer, valider ou renvoyer change la version des unités du semestre : l'unité ouverte se relit avec l'arbre. */
async function relireArbreEtUe() { await loadTree(); if (selectedUeId.value) await relireUe(selectedUeId.value); }

async function act(key) {
  if (key === 'draft') { if (semestre.value?.renvoyable) reasonOpen.value = true; return; }
  actError.value = ''; pending.value = ''; done.value = ''; ecart.value = '';
  const s = semestre.value;
  if (!s || (key === 'propose' && !s.proposable) || (key === 'validate' && !s.validable)) return;
  const base = { program: program.value, academic_term: params.value.term };
  try {
    await jouer(async () => {
      if (key === 'propose') await proposeMaquette(base);
      else if (key === 'validate') await validateMaquette(base);
    }, relireArbreEtUe);
  } catch (e) { actError.value = e.message || 'Transition refusée.'; }
}

async function submitDraft({ reason, detail }) {
  actError.value = ''; done.value = ''; ecart.value = '';
  if (!semestre.value?.renvoyable) { reasonOpen.value = false; return; }
  const motif = motifEnClair(draftReasons, reason, detail);
  const envoi = { program: program.value, academic_term: params.value.term, reason: motif };
  try {
    await jouer(async () => { await returnMaquetteToDraft(envoi); reasonOpen.value = false; }, relireArbreEtUe);
  } catch (e) { reasonOpen.value = false; actError.value = e.message || 'Renvoi refusé.'; }
}
function openHistory() { notBuilt('Historique de l’unité'); }

// Règle 3 (C-9, MANDAT-10) : l'ajout d'une unité n'est rendu qu'à qui porte `write:structure` — jamais grisé.
const addActions = computed(() => (can('write:structure') ? [{ key: 'ue', label: 'Ajouter une unité' }] : []));

// MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : ni sans filière, ni sans année — sans année, `get_structure_tree`
// rend l'arbre de TOUTES les années. Rend la relecture, que `jouer` attend.
function loadTree() {
  if (!program.value || !params.value.academic_year) return undefined;
  if (params.value.term) etats.load({ program: program.value, academic_term: params.value.term });
  return tree.load({ ...params.value, program: program.value });
}
function loadUsage() { if (selectedUeId.value) usage.load({ ue: selectedUeId.value }); }

onMounted(async () => { await loadProgram(); loadTree(); });
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : un changement de contexte ou de filière ferme le panneau d'unité et ce
// qui visait l'autre maquette (création, renvoi, module, composition, retrait) ; l'arbre relu rouvre sa première unité.
watch([params, program], () => {
  selectedId.value = null;
  createOpen.value = false; reasonOpen.value = false; moduleForm.value = null; poidsDe.value = null;
  catalogueOpen.value = false; detachTarget.value = null;
  loadTree();
});
// MANDAT-33 (relecture G4, D1) : l'unité ouverte d'office est la première du semestre de travail, celui que la barre
// vise — la première de l'année pouvait être d'un autre semestre, sous « Proposer » qui propose celui du contexte.
watch(() => tree.data.value, (d) => {
  if (d?.nodes?.length && !selectedId.value) {
    const ues = d.nodes.filter((n) => n.level === 2);
    selectedId.value = (ues.find((n) => n.parent === params.value.term) || ues[0] || d.nodes[0]).id;
  }
});
// On observe l'unité PORTEUSE, pas le nœud cliqué : passer d'un module à l'autre
// dans la même unité ne recharge rien.
watch(selectedUeId, (id) => {
  if (!id) return;
  if (!busy.value) { done.value = ''; ecart.value = ''; }
  catalogueOpen.value = false; detachTarget.value = null;
  detail.load({ ue: id });
  usage.load({ ue: id });
}, { immediate: true });

/* ── MANDAT-12 (M3) — composer, retirer (maquette) ; créer, modifier un module (charpente, write:modules) ── */
const catalogueOpen = ref(false);
const catalogueRes = useResource((p) => listUeModuleCatalogue(p.ue), { isEmpty: (d) => !d?.modules?.length });
const catalogue = computed(() => catalogueRes.data.value?.modules || []);
const catalogueState = catalogueRes.state;
const detachTarget = ref(null);
const moduleForm = ref(null);
const moduleError = ref('');
// MANDAT-33 (C2) : le refus est une version périmée (409) ; une relecture du module est en cours ; chaque ouverture
// monte un formulaire neuf. Relecture G4 (A1, D2) : « Relire » ne le remonte plus (le focus perdait son retour) ; le
// formulaire repart des valeurs relues et le dit (`moduleRelu`).
const modulePerime = ref(false);
const relectureModule = ref(false);
const moduleRelu = ref(false);
const moduleFormKey = ref(0);
// MANDAT-33 (C2) : la version que `update_module` a rendue, par module — un second enregistrement, avant ou sans la
// relecture du détail, part de celle-ci (la plus récente des deux), pas d'une version que le serveur a déjà dépassée.
const versionsRendues = reactive({});
const CHAMPS_MODULE = [{ key: 'label', label: 'Intitulé' }, { key: 'coefficient', label: 'Coefficient' },
  { key: 'nature', label: 'Nature' }, ...CAPACITES.map((key) => ({ key, label: 'Capacité ' + key.slice(-2).toUpperCase() })),
  ...ACTIVITES.map((t) => ({ key: 'h_' + t, label: 'Heures ' + t, dire: (h) => h + ' h' }))];
const versionLaPlusRecente = (m) => [m.modified, versionsRendues[m.id]].filter(Boolean).sort().pop();
function openCatalogue() { catalogueOpen.value = true; catalogueRes.load({ ue: selectedUeId.value }); }
/**
 * MANDAT-33 (relecture G4, constat 2) : la relecture d'un acte ne relit l'unité de l'acte que si elle est ENCORE
 * l'unité choisie. Sinon, lancée après la lecture de la nouvelle, elle gagnait la garde de séquence : le panneau de B
 * montrait les modules et le libellé de A (et « Retirer… » se taisait).
 */
const relireUe = (ue) => (selectedUeId.value === ue ? detail.load({ ue }) : undefined);
const relireCatalogue = (ue) => (selectedUeId.value === ue && catalogueOpen.value ? catalogueRes.load({ ue }) : undefined);
async function moduleAct(fn, after) {
  actError.value = ''; done.value = ''; ecart.value = '';
  try { await jouer(fn, after); }
  catch (e) { actError.value = e.message || 'Acte refusé.'; }
}
function attach(m) {
  const ue = selectedUeId.value;
  if (!ue) return;
  moduleAct(() => attachModuleToUe({ ue, course: m.course }),
    () => Promise.all([relireCatalogue(ue), relireUe(ue)]));
}
function detach(m) {
  const ue = selectedUeId.value;
  if (!ue || !detailDuChoix.value) return;
  moduleAct(async () => { await detachModuleFromUe({ ue, course: m.id }); detachTarget.value = null; },
    () => relireUe(ue));
}
function openModule(m) {
  moduleError.value = ''; modulePerime.value = false; moduleRelu.value = false;
  moduleForm.value = { initial: m ? { ...m, modified: versionLaPlusRecente(m) } : null };
  moduleFormKey.value += 1;
}
async function submitModule(values) {
  moduleError.value = ''; modulePerime.value = false; moduleRelu.value = false; done.value = ''; ecart.value = '';
  const m = moduleForm.value && moduleForm.value.initial;
  const ue = selectedUeId.value;
  if (!m && !ue) return;
  let nom = '';
  try {
    await jouer(async () => {
      if (m) {
        // MANDAT-33 (contrat de MANDAT-35) : la version lue part au premier niveau ; la rendue est gardée.
        const out = await updateModule({ course: m.id, values, modified: m.modified });
        // S1 — MANDAT-40 : un module renommé change de nom au serveur — la version suit le nom rendu.
        nom = out?.name || m.id;
        if (out && out.modified) versionsRendues[nom] = out.modified;
      } else {
        const out = await createModule({ course_name: values.course_name, ue, values });
        nom = out?.name || '';
      }
      moduleForm.value = null;
    }, async () => {
      // L'arbre porte le nom des modules : il se relit avec l'unité. La sélection suit le module renommé.
      await loadTree();
      if (m && nom !== m.id && selectedId.value === m.id) selectedId.value = nom;
      if (ue) await relireUe(ue);
      if (!nom || selectedUeId.value !== ue) return;
      const lu = detailState.value === 'ready' ? modules.value.find((x) => x.id === nom) : null;
      const relu = lu || await getModuleForm(nom).catch(() => null);
      const c = constat('Module ' + nom, CHAMPS_MODULE, {
        label: values.course_name.trim(), coefficient: values.custom_coefficient, nature: values.custom_module_nature,
        ...Object.fromEntries(CAPACITES.filter((c) => (values[c] ?? null) !== (m?.[c] ?? null)).map((c) => [c, values[c]])),
        ...(values.hours ? heuresPlates(values.hours, Object.keys(values.hours)) : {}),
      }, relu && { ...relu, ...heuresPlates(relu.volumes) });
      if (c.ok) done.value = c.texte; else ecart.value = c.texte;
    });
  } catch (e) {
    moduleError.value = e.message || 'Enregistrement refusé.';
    modulePerime.value = !!m && versionPerimee(e);
  }
}
/** S2 — MANDAT-42, lot 32 : les poids posés ; « Modifier… » repart de la version que le serveur vient de rendre. */
const poidsDe = ref(null);
function poidsPoses({ id, modified, texte }) {
  poidsDe.value = null; actError.value = ''; ecart.value = ''; done.value = texte;
  if (modified) versionsRendues[id] = modified;
}
/** MANDAT-33 (C2) : « Relire », après un 409 — le formulaire repart des valeurs et de la version relues. */
async function relireModule() {
  const m = moduleForm.value && moduleForm.value.initial;
  if (!m || relectureModule.value) return;
  relectureModule.value = true;
  try {
    const lu = await getModuleForm(m.id);
    if (!moduleForm.value || !moduleForm.value.initial || moduleForm.value.initial.id !== m.id) return;
    moduleError.value = ''; modulePerime.value = false;
    moduleForm.value = { initial: lu };
    moduleRelu.value = true;
  } catch (e) {
    moduleError.value = e.message || "Le module n'a pas pu être relu.";
    modulePerime.value = true;
  } finally { relectureModule.value = false; }
}
// S1 — MANDAT-40 (D-GESTION-LIBELLE-REECRIT-01) : toute relecture de l'unité (un module créé, composé, retiré) réécrivait
// le code et l'intitulé en cours de saisie. La relecture de la MÊME unité ne touche plus un champ que l'on a modifié.
// La version envoyée est celle des valeurs SAISIES. Une relecture qui apporte une autre valeur d'un champ modifié ne
// l'avance pas : l'enregistrement se refuserait, au lieu d'effacer la valeur d'un autre sans le dire.
let versionSaisie = null;
let conflit = false;
watch(() => detail.data.value, (d) => {
  const meme = ueLue.cle === (detail.dataParams.value?.ue || null);
  const modifies = meme && d ? ['code', 'label'].filter((k) => form[k] !== ueLue[k]) : [];
  conflit = modifies.length > 0 && (conflit || modifies.some((k) => (d[k] || '') !== ueLue[k]));
  if (!conflit) versionSaisie = d?.modified || null;
  resynchroniser(form, ueLue, detail.dataParams.value?.ue || null, d, ['code', 'label']);
});
</script>

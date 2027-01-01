<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Dossiers · <b class="font-semibold text-ln-gray-900">{{ current ? current.kind_label : reorientationSeule ? 'Réorientations' : 'Six procédures' }}</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">
          {{ current ? current.student_name : reorientationSeule ? 'Réorientations' : 'Dossiers' }}
        </h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <!-- MANDAT-12 (M9, Q16 ; K-e) : ouvrir un constat d'abandon ou un dossier disciplinaire — l'acte de
             l'instructeur (`instruct:dossiers` = EM) ; le bouton n'existe pas pour les autres lecteurs (règle 3). -->
        <button v-if="can('instruct:dossiers')" type="button" class="ln-btn-primary" @click="openForm = true; openError = ''">
          Ouvrir un dossier…
        </button>
        <!-- Revue de code MANDAT-12 (bas 8) : la route exige `read:stalled_dossiers` ; le lien n'existe que pour qui la porte. -->
        <router-link v-if="can('read:stalled_dossiers')" :to="{ name: 'awaiting-decider' }" class="ln-btn-secondary">
          En attente d'un autre décideur
        </router-link>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />
    <StateBanner v-if="opened" variant="success" lead="Dossier ouvert." :text="opened" />
    <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    <!-- Revue de code MANDAT-12 (moyen 2), R3 : le serveur dit quand une procédure a atteint sa borne de lecture ;
         l'écran le répète, il ne le tait pas. -->
    <StateBanner v-if="truncated.length" variant="warning" lead="Liste peut-être incomplète."
                 :text="'Il y a trop de dossiers pour tout montrer : ' + truncated.join(', ') + '. Les plus anciens de ces procédures peuvent manquer à la liste.'" />
    <OpenDossierForm v-if="openForm" :terms="yearTerms || []" :term-id="termId" :busy="busy" :error="openError"
                     @cancel="openForm = false" @submit="onOpen" />

    <SuspensionsPanel v-if="!reorientationSeule" :acte-en-cours="busy" @ouvrir="(n) => { numero = n; openByNumber(); }" />

    <div v-if="!reorientationSeule" class="mb-3 flex flex-wrap items-center gap-2">
      <button v-for="f in filters" :key="f.key" type="button"
              class="inline-flex h-[30px] items-center gap-1.5 rounded-sm-ln border px-3 text-caption font-medium"
              :class="f.key === kind ? 'border-ln-blue-900 bg-ln-blue-900 font-semibold text-white' : 'border-ln-gray-300 text-ln-gray-700'"
              @click="setKind(f.key)">
        {{ f.label }} <span class="tabular opacity-70">{{ f.count }}</span>
      </button>
    </div>

    <!-- MANDAT-14 (G-M6, C8) : les dossiers CLOS se lisent — un onglet, et l'ouverture par numéro (lecture par nom,
         clos compris, S-18). Un congé décidé depuis plus de 7 jours y est (DEC-364 : son arbitrage ne s'exerce plus). -->
    <div class="mb-3 flex flex-wrap items-center gap-3">
      <div class="inline-flex overflow-hidden rounded-sm-ln border border-ln-gray-300" role="tablist" aria-label="Ouverts ou clos">
        <button v-for="m in [{ k: false, l: 'Ouverts' }, { k: true, l: 'Clos' }]" :key="m.l" type="button" role="tab"
                :aria-selected="closedMode === m.k" class="h-[30px] px-3 text-caption font-semibold"
                :class="closedMode === m.k ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'"
                @click="setClosed(m.k)">{{ m.l }}</button>
      </div>
      <form class="flex flex-wrap items-center gap-2 sm:ml-auto" @submit.prevent="openByNumber">
        <label for="dossier-numero" class="text-caption font-semibold text-ln-gray-700">Ouvrir par numéro</label>
        <input id="dossier-numero" v-model="numero" type="text" :placeholder="reorientationSeule ? 'REOR-2026-00007' : 'COA-2026-00007'"
               class="h-[30px] w-[160px] rounded-sm-ln border border-ln-gray-300 px-2 font-mono text-caption" />
        <button type="submit" class="ln-btn-secondary" :disabled="!numero.trim()">Ouvrir</button>
      </form>
    </div>
    <StateBanner v-if="numeroError" variant="warning" lead="Introuvable." :text="numeroError" />

    <!-- D-FRONT-LARGEURS-ETROITES-01 : `grid-cols-1` borne la colonne unique en étroit (minmax(0, 1fr)) — sans
         elle, la colonne implicite prenait la largeur du plus long texte de la file. -->
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_minmax(0,1fr)]">
      <WorkQueue :title="closedMode ? 'Dossiers clos' : 'Dossiers ouverts'" :items="queueItems" :selected-id="selectedId"
                 :total="queueItems.length"
                 :state="listState === 'denied' ? 'loading' : listState"
                 :state-title="listState === 'error' ? 'Lecture impossible' : 'Aucun dossier'"
                 :state-message="listState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun dossier ouvert pour ce filtre.'"
                 @select="selectedId = $event; fait = ''" @retry="reload" />

      <section v-if="current">
        <!-- Le fil, DÉRIVÉ du patron de la procédure -->
        <ProcedureChain :steps="fil" class="mb-4" />

        <!-- MANDAT-12 (K-d de la PC1B) : l'appel, l'arbitrage, la commission, le contradictoire et la
             rétractation se lisent dans les faits du dossier (`detail`, S-18) — plus de bandeau ni de
             panneau lisant des champs que le serveur ne rend pas. -->
        <div class="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <!-- L'identité du dossier -->
            <section class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200">
              <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
                <h3 class="text-[14px] font-semibold text-ln-gray-900">{{ current.name }}</h3>
                <StatusPill class="ml-auto" :status="current.status_tone" :label="current.status" />
              </header>
              <dl class="px-4 py-3">
                <div v-for="row in identity" :key="row.k"
                     class="flex items-baseline gap-3 border-b border-ln-gray-100 py-2 last:border-b-0">
                  <dt class="w-[148px] flex-shrink-0 text-caption text-ln-gray-500">{{ row.k }}</dt>
                  <dd class="text-body-sm leading-snug text-ln-gray-900">{{ row.v }}</dd>
                </div>
              </dl>
            </section>

            <!-- MANDAT-12 (S-18) : les faits du dossier (le motif de la décision compris), puis LES ACTES
                 DU LECTEUR — dérivés au serveur de la machine de la procédure. Remplacent l'acte de tronc et
                 les panneaux qui lisaient des champs absents (K-d de la PC1B). -->
            <!-- Audit de conception MANDAT-12 (haut 1) : le détail a ses états — un squelette pendant la lecture,
                 l'erreur et « Réessayer » en échec. Deux panneaux qui disparaissent en silence faisaient croire
                 qu'il n'y avait rien à faire. -->
            <BlockState v-if="!detailOf" :state="detailState === 'error' ? 'error' : detailState === 'empty' ? 'empty' : 'loading'"
                        :rows="3" class="mb-4" title="Le détail du dossier ne s'est pas lu"
                        message="Sans lui, ni les faits ni vos actes ne s'affichent. Réessayez ; si le refus persiste, le dossier est hors de votre portée."
                        safeguard="Rien n'a été enregistré." @retry="detailRes.load({ name: selectedId })" />
            <template v-else>
              <FactsPanel :detail="detailOf.detail" :labels="detailOf.detail_labels || {}" />
              <MutualisationPanel v-if="current.kind === 'reorientation' && detailOf.detail?.origin_program && detailOf.detail?.target_program"
                                  :key="detailOf.name" :origine="detailOf.detail.origin_program" :visee="detailOf.detail.target_program"
                                  :constat="detailOf.detail.mutualization_term || null" />
              <!-- S2 — MANDAT-41, lot 6 (Q-40-14) : le responsable de formation lit la réorientation, il n'y agit pas. -->
              <!-- S2 — MANDAT-41, lot 29 : la clé referme le formulaire quand l'acte est enregistré ou le dossier changé. Il gardait ses
                   valeurs : un second clic ajoutait deux fois le même membre, ou les mêmes crédits. -->
              <ActsPanel v-if="!reorientationSeule" :key="detailOf.name + '·' + faits" :available="detailOf.available_acts" :blocked="detailOf.blocked_acts"
                         :waiting-roles="detailOf.waiting_for_roles" :waiting-note="detailOf.waiting_note || ''" :busy="busy" :choices="choices" @act="onAct" />
            </template>
            <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
          </div>

          <aside class="flex flex-col gap-4">
            <!-- Qui instruit, qui décide — et l'interdit qui les sépare -->
            <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
              <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
                <h3 class="text-[14px] font-semibold text-ln-gray-900">Qui instruit, qui décide</h3>
              </header>
              <!-- MANDAT-12 (S-18) : l'instructeur et le décideur lus dans le dossier (C3 : leur nom, à
                   côté de l'identifiant) ; le rôle qui décide est celui de la PROCÉDURE. -->
              <div class="px-4 py-3">
                <p class="mb-2 text-caption text-ln-gray-500">Instruction</p>
                <p class="text-body-sm text-ln-gray-900">{{ person(detailOf, 'instructed_by') || '—' }}</p>
                <p class="mb-2 mt-3 border-t border-ln-gray-100 pt-3 text-caption text-ln-gray-500">Décision</p>
                <p class="text-body-sm text-ln-gray-900">
                  {{ decisionActor || 'à prendre' }}
                  <span class="block text-caption text-ln-gray-500">{{ nomsDesRoles(detailOf?.decider_role || current.decider_role) }}</span>
                </p>
                <router-link v-if="can('read:stalled_dossiers')" :to="{ name: 'awaiting-decider' }" class="mt-3 block text-caption font-semibold text-ln-blue-600">
                  Les dossiers dont le seul décideur a instruit
                </router-link>
              </div>
            </section>

            <!-- Ce que la procédure porte de plus, nommé (K-d : le panneau qui EXPLIQUE reste) -->
            <section v-if="NOTES[current.kind]" class="overflow-hidden rounded-md-ln border border-ln-blue-200 bg-ln-blue-50">
              <header class="border-b border-ln-blue-200 px-4 py-3">
                <h3 class="text-[14px] font-semibold text-ln-blue-900">
                  {{ NOTES[current.kind].label }}
                  <span class="ml-1.5 font-normal text-ln-blue-700">· {{ NOTES[current.kind].role }}</span>
                </h3>
              </header>
              <p class="px-4 py-3 text-caption leading-relaxed text-ln-blue-900">{{ NOTES[current.kind].note }}</p>
            </section>
          </aside>
        </div>
      </section>

      <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez un dossier</h4>
        <p v-if="!reorientationSeule" class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">
          Les six procédures partagent un patron : créer, déposer, instruire, décider, notifier. Ce
          qu'une procédure ajoute — un arbitrage, une commission, un contradictoire, un appel — est
          nommé sur son dossier.
        </p>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 7 · les dossiers — six procédures, un patron, deux dérivations.
 *
 * ═══ CE QUE LA LECTURE A ÉTABLI ═══
 *
 * Les six surfaces suivent la MÊME suite d'actes : créer, déposer, instruire,
 * décider, notifier, plus une sortie sans décision. Les verbes changent — `submit`,
 * `deposit`, `issue`, `pronounce`, `register` — la mécanique non.
 *
 * ⚠️ DEUX PROCÉDURES LE DÉBORDENT : le congé porte un ARBITRAGE au-dessus de la
 * décision ; la discipline un APPEL SUSPENSIF, qui rejoue la décision sur un état
 * modifié entre-temps.
 *
 * MANDAT-12 (S-18, maquette M6, verdict PC1B) : le détail se lit PAR NOM
 * (`get_dossier`) — les faits de la procédure, sa machine, les actes du lecteur
 * dérivés au serveur. Un acte = sa fonction d'appel et ses champs ; le front
 * n'écrit plus de tronc par procédure ni de panneau par dérivation (K-d). Ce qui
 * reste écrit ici : la NOTE qui explique ce que la procédure porte de plus.
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  WorkQueue, StatusPill, StateBanner, ProcedureChain,
} from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import FactsPanel from './dossiers/FactsPanel.vue';
import ActsPanel from './dossiers/ActsPanel.vue';
import MutualisationPanel from './dossiers/MutualisationPanel.vue';
import OpenDossierForm from './dossiers/OpenDossierForm.vue';
import { nomsDesRoles } from './dossiers/roles.js';
import SuspensionsPanel from './dossiers/SuspensionsPanel.vue'; // S1 — MANDAT-40, lot 23
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource } from '../composables/useResource.js';
import { useSession } from '../composables/useSession.js';
import { listDossiers, getDossier } from '../api/dossiers-read.js';
import { getProgramDetail } from '../api/charpente.js';
import * as DOS from '../api/dossiers.js';

// S2 — MANDAT-41, lot 32 : un constat porte sur un semestre de l'année choisie ; la liste de toutes les années montrait deux fois « S1 ».
const { params, years, terms, term, yearTerms } = useAcademicContext();
const termId = computed(() => term.value?.id || null);
const { can } = useSession();
const res = useResource(listDossiers, { isEmpty: (d) => !d?.items?.length });
const listState = res.state;
const truncated = computed(() => res.data.value?.may_be_truncated || []);

// S2 — MANDAT-41, lot 6 (Q-40-14) : le Responsable de formation lit les réorientations de ses filières, et rien d'autre.
const reorientationSeule = computed(() => !can('read:dossiers') && can('read:reorientations'));

const kind = ref('all');
const selectedId = ref(null);
const pending = ref('');

const items = computed(() => res.data.value?.items || []);
const current = computed(() => items.value.find((c) => c.name === selectedId.value) || null);

const KINDS = {
  conge: 'Congé', retour: 'Retour de congé', reorientation: 'Réorientation',
  demission: 'Démission', abandon: 'Abandon', discipline: 'Discipline',
};

const filters = computed(() => {
  const counts = items.value.reduce((a, c) => ({ ...a, [c.kind]: (a[c.kind] || 0) + 1 }), {});
  return [{ key: 'all', label: 'Toutes', count: items.value.length },
    ...Object.keys(KINDS).filter((k) => counts[k])
      .map((k) => ({ key: k, label: KINDS[k], count: counts[k] }))];
});

// Revue de code MANDAT-12 (bas 7) : la liste ne lit que ce que `list_dossiers` REND. `opened_on`, `suspended_by_appeal`,
// `sole_decider` et `waiting_days` n'existaient que dans le simulacre : ils ne sont plus lus. L'appel pendant se lit
// dans les faits du dossier (S-18) ; le retard d'un dossier sans décideur, sur « En attente d'un autre décideur ».
// `status_tone` n'est pas servi non plus : la pastille retombe sur le ton « brouillon », le libellé est le statut.
const queueItems = computed(() => items.value.map((c) => ({
  id: c.name,
  title: c.student_name + ' · ' + c.kind_label,
  // MANDAT-14 (G-M6) : un dossier clos dit sa dernière évolution (`last_change_on`, C8).
  // Revue du lot 7 (C-5) : `closed` est porté par l'enveloppe de la liste, pas par chaque ligne.
  subtitle: c.name + (closedMode.value ? ' · clos — dernière évolution le ' + frDate(c.last_change_on)
    : ' · ouvert le ' + frDate(c.created)),
  status: c.status_tone || 'brouillon',
  statusLabel: c.status,
})));

/* ── MANDAT-12 (S-18) — le détail lu par nom ; jamais celui d'un autre dossier. ── */
const detailRes = useResource(getDossier, { isEmpty: (d) => !d });
const detailState = detailRes.state;
const detailOf = computed(() => (detailRes.data.value?.name === selectedId.value ? detailRes.data.value : null));
watch(selectedId, (n) => { if (n) detailRes.load({ name: n }); });

/** Le nom d'une personne du dossier (C3) : le libellé rendu par le serveur, sinon l'identifiant. */
function person(d, field) {
  if (!d) return null;
  return d.detail_labels?.[field] || d.detail?.[field] || d[field] || null;
}

/** S1, lot 61 : le fil du dossier OUVERT porte ses dates (celui de la liste n'en a pas) ; une personne y paraît par son nom. */
const fil = computed(() => {
  const d = detailOf.value;
  return (d?.chain || current.value?.chain || []).map((s) => {
    const champ = Object.keys(d?.detail || {}).find((k) => k.endsWith('_by') && d.detail[k] === s.actor);
    return { ...s, actor: champ ? person(d, champ) : s.actor, date: s.date ? frDate(s.date) : '' };
  });
});

/**
 * Le décideur : d'abord le FAIT de décision du dossier (son champ varie avec la procédure — `decision_by`
 * au congé, `decided_by` à la réorientation, `registered_by` / `refused_by` à la démission…), nommé ; à
 * défaut, l'acteur de l'étape « décision » du fil.
 */
const DECISION_FIELDS = ['decision_by', 'decided_by', 'registered_by', 'refused_by', 'pronounced_by', 'dismissed_by'];
const decisionActor = computed(() => {
  const d = detailOf.value;
  const field = DECISION_FIELDS.find((k) => d?.detail?.[k]);
  if (field) return person(d, field);
  const step = d?.chain?.find((s) => s.key === 'decision');
  // Une étape non accomplie n'a pas d'auteur : ce que le fil y porte est le rôle attendu, pas un décideur.
  if (!step?.actor || step.status !== 'done') return null;
  const named = Object.keys(d.detail || {}).find((k) => d.detail[k] === step.actor && d.detail_labels?.[k]);
  return named ? d.detail_labels[named] : step.actor;
});

/**
 * K-c — « Issues possibles » LUES DANS LA MACHINE (S-18), plus dans une table du
 * front : les statuts où le dossier peut finir — sans sortie, ou pris dans un
 * cycle (l'arbitrage du congé fait aller et venir Approuvée et Rejetée). « Annulée »
 * est la sortie sans décision, pas une issue.
 */
function outcomesOf(machine) {
  if (!machine) return [];
  const reaches = (from, to) => {
    const seen = new Set(); const todo = [...(machine[from] || [])];
    while (todo.length) {
      const s = todo.pop();
      if (s === to) return true;
      if (!seen.has(s)) { seen.add(s); todo.push(...(machine[s] || [])); }
    }
    return false;
  };
  return Object.keys(machine).filter((s) => s !== 'Annulée' && s !== 'Brouillon'
    && (!(machine[s] || []).length || reaches(s, s)));
}

const identity = computed(() => {
  const c = current.value;
  if (!c) return [];
  const outcomes = outcomesOf(detailOf.value?.machine);
  return [
    { k: 'Procédure', v: c.kind_label },
    { k: 'Étudiant', v: c.student_name + ' · ' + c.student },
    { k: 'Ouvert le', v: frDate(c.created || detailOf.value?.created) },
    ...(c.ground ? [{ k: 'Catégorie', v: c.ground }] : []),
    ...(outcomes.length ? [{ k: 'Issues possibles', v: outcomes.join(' ou ') }] : []),
  ];
});

/**
 * K-d — LE PANNEAU QUI EXPLIQUE RESTE : ce que la procédure porte de plus que le
 * patron, nommé. Le FAIT (appel déposé, mise en demeure, rétractation…) se lit dans
 * `detail` ; la note, elle, décrit la procédure, pas le dossier.
 */
const NOTES = {
  conge: { label: 'Arbitrage', role: 'Direction',
    note: 'Une décision de congé peut être reprise par la direction. '
      + 'L’écran montre donc deux niveaux : la décision, et son arbitrage.' },
  reorientation: { label: 'Commission', role: 'Collégiale',
    note: 'La seule procédure dont l’instruction est collégiale : '
      + 'une commission, pas un instructeur.' },
  demission: { label: 'Rétractation', role: 'Étudiant',
    note: 'La rétractation appartient à l’étudiant. L’écran de gestion la '
      + 'montre comme un fait possible ; il ne l’offre pas comme un bouton.' },
  abandon: { label: 'Réponse de l’étudiant', role: 'Étudiant',
    note: 'Un abandon prononcé sans mise en demeure serait une décision '
      + 'sans contradictoire. L’ordre est visible, et il ne se contourne pas.' },
  discipline: { label: 'Appel', role: 'Direction',
    note: 'L’appel suspend les effets dès son dépôt. Statuer et fixer la '
      + 'reprise sont UN SEUL acte serveur — l’écran ne les sépare pas.' },
};

const subtitle = computed(() => {
  if (listState.value !== 'ready') return listState.value === 'loading' ? 'Chargement des dossiers' : '';
  const c = current.value;
  if (!c) return plural(items.value.length, 'dossier') + (closedMode.value ? ' clos' : ' ouvert' + (items.value.length > 1 ? 's' : ''))
    + (reorientationSeule.value ? ' · vos filières, départs et arrivées' : ' · six procédures');
  return [c.name, c.ground, c.status].filter(Boolean).join(' · ');
});

function plural(n, w) { const v = Number(n) || 0; return v + ' ' + w + (v > 1 ? 's' : ''); }
/** P16 (MANDAT-14) : « 2027-03-09 10:12:00 » → « 9 mars 2027 », « 1er » le premier ; une date absente reste un tiret. */
function frDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '');
  if (!m) return '—';
  return new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`)
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/^1 /, '1er ');
}
function setKind(k) { kind.value = k; selectedId.value = null; reload(); }

/* ── Un acte = sa fonction d'appel (api/dossiers.js) et ses champs. ── */
// La clé de l'issue, par verbe serveur (`decision` le plus souvent).
const OUTCOME_KEY = { decideSuspensionAppeal: 'decision' };
const REASON_KEY = {
  arbitrateCoaRequest: 'arbitration_reason', refuseResignation: 'refusal_reason',
  pronounceAbandonment: 'pronounce_reason', dismissAbandonment: 'dismiss_reason',
  pronounceDisciplinarySuspension: 'pronounce_reason', closeWithoutSanction: 'closure_reason',
  decideSuspensionAppeal: 'appeal_reason', liftSuspension: 'lift_reason', liftFutureLeave: 'reason',
};
const actError = ref('');
const busy = ref(false);
/* ── MANDAT-12 (M9, Q17) — les listes d'un acte : l'année et le semestre d'accueil viennent du contexte ;
 * les niveaux, de la filière VISÉE du dossier (`get_program`). ── */
// Revue adversariale MANDAT-12 (M7, O-5) : garde de séquence — les niveaux d'un dossier précédent ne s'affichent pas.
const levels = ref([]);
let levelsSeq = 0;
watch(() => detailOf.value?.detail?.target_program, async (prog) => {
  const mine = ++levelsSeq;
  levels.value = [];
  if (!prog) return;
  try {
    const out = ((await getProgramDetail({ program: prog }))?.levels || []).map((l) => ({ value: l.name, label: l.level_name || l.name }));
    if (mine === levelsSeq) levels.value = out;
  } catch { if (mine === levelsSeq) levels.value = []; }
});
// MANDAT-14 (C9) : le semestre COUVERT d'une reconnaissance (X1) se choisit parmi ceux où la filière visée offre au
// moins une UE (`list_target_terms`, année du contexte, sans niveau) ; le semestre d'ACCUEIL d'une décision, lui,
// dépend du niveau décidé et se lit dans le panneau des actes (P22). Garde de séquence comme les niveaux.
const targetTerms = ref([]);
let targetSeq = 0;
watch(() => [detailOf.value?.detail?.target_program, params.value?.academic_year], async ([prog, year]) => {
  const mine = ++targetSeq;
  targetTerms.value = [];
  if (!prog) return;
  try {
    const out = ((await DOS.listTargetTerms({ target_program: prog, target_academic_year: year }))?.terms || [])
      .map((t) => ({ value: t.academic_term,
        label: `${t.academic_term} — ${t.ue_count} ${t.ue_count >= 2 ? 'UE offertes' : 'UE offerte'}` }));
    if (mine === targetSeq) targetTerms.value = out;
  } catch { if (mine === targetSeq) targetTerms.value = []; }
}, { immediate: true });
const choices = computed(() => ({
  // S1, lot 60 : l'année d'accueil d'une réorientation inscrit l'étudiant ; une année close ne reçoit plus d'inscription.
  years: years.value.filter((y) => !y.closed).map((y) => ({ value: y.id, label: y.label })),
  terms: terms.value.map((t) => ({ value: t.id, label: t.label })),
  levels: levels.value,
  target_terms: targetTerms.value,
  target_program: detailOf.value?.detail?.target_program || null,
  // Q19 : les jours non purgés au dépôt de l'appel — la durée prononcée moins les jours purgés (faits du dossier) ;
  // 0 pour un sursis ou une période purgée : la reprise n'a alors rien à fixer.
  appeal_cap: appealCap.value,
}));
const appealCap = computed(() => {
  const d = detailOf.value?.detail || {};
  if (d.is_suspended_sentence || !d.duration_weeks) return 0;
  return Math.max(0, 7 * Number(d.duration_weeks) - Number(d.days_served_at_appeal || 0));
});
/** La sanction : les trois sièges deviennent `council_members` ; le sursis, un entier. */
function shapeValues(act, values) {
  if (act !== 'pronounceDisciplinarySuspension') return values;
  const { seat_presidence: p, seat_rf: r, seat_concerne: c, is_suspended_sentence: s, ...rest } = values;
  return { ...rest, is_suspended_sentence: s ? 1 : 0,
    council_members: [p, r, c].filter(Boolean).map((m) => ({ seat: m.seat, member_user: (m.member_user || '').trim(), is_representative: m.is_representative ? 1 : 0 })) };
}

/* ── MANDAT-12 (M9, Q16 ; K-e) — ouvrir un dossier : un constat d'abandon ou un dossier disciplinaire. ── */
// MANDAT-14 (C7) : la recherche du bandeau ouvre le formulaire, l'étudiant prérempli (`?ouvrir=`).
const openForm = ref(Boolean(new URLSearchParams(location.search).get('ouvrir')
  || new URLSearchParams((location.hash.split('?')[1]) || '').get('ouvrir')));
const openError = ref('');
const opened = ref('');
async function onOpen({ kind: k, values }) {
  openError.value = '';
  try {
    busy.value = true;
    const out = k === 'abandon' ? await DOS.createAbandonmentFinding(values) : await DOS.createDisciplinaryCase(values);
    openForm.value = false;
    opened.value = (k === 'abandon' ? 'Constat ' : 'Dossier ') + (out?.name || '') + ' ouvert en brouillon pour '
      + values.student_id + '. Les actes suivants se posent depuis son détail.';
    reload();
    if (out?.name) selectedId.value = out.name;
  } catch (e) { openError.value = e.message || 'Ouverture refusée.'; }
  finally { busy.value = false; }
}

// S2 — MANDAT-41, lot 29 : l'acte enregistré se dit ; un dossier qui se clôt quittait la liste sans un mot.
const fait = ref('');
const faits = ref(0);
async function onAct({ act, libelle, outcome, reason, values }) {
  const fn = DOS[act.act];
  if (!fn) { pending.value = 'Aucune fonction d’appel pour ' + act.act + '. Rien n’a été enregistré.'; return; }
  const payload = { name: selectedId.value, ...shapeValues(act.act, values) };
  if (outcome) payload[OUTCOME_KEY[act.act] || 'decision'] = outcome;
  if (reason) payload[REASON_KEY[act.act] || 'decision_reason'] = reason;
  const dossier = selectedId.value;
  actError.value = '';
  pending.value = '';
  fait.value = '';
  opened.value = '';
  // Revue adversariale MANDAT-12 (bas) : le panneau reste occupé jusqu'au détail relu — les actes d'avant l'acte ne
  // restent pas cliquables pendant ce délai (un second clic aurait rejoué une levée, par exemple).
  try { busy.value = true; await fn(payload); faits.value += 1; fait.value = `${libelle || 'Acte'}${outcome ? ' : ' + outcome : ''} (${dossier}).`; reload(); await detailRes.load({ name: selectedId.value }); }
  catch (e) { actError.value = e.message || 'Acte refusé.'; }
  finally { busy.value = false; }
}

// MANDAT-14 (G-M6, C8) : ouverts ou clos ; l'ouverture par numéro lit le dossier par son nom (clos compris).
const closedMode = ref(new URLSearchParams(location.search).get('clos') === '1');
// Lot 63 : « À traiter » ouvre le dossier par son nom — le routeur porte la requête dans le fragment.
const numero = ref(new URLSearchParams(location.search).get('numero') || new URLSearchParams(location.hash.split('?')[1] || '').get('numero') || '');
const numeroError = ref('');
function setClosed(v) { closedMode.value = v; kind.value = 'all'; selectedId.value = null; reload(); }
async function openByNumber() {
  numeroError.value = '';
  const name = numero.value.trim();
  try {
    const d = await getDossier({ name });
    if (Boolean(d.closed) !== closedMode.value) { closedMode.value = Boolean(d.closed); kind.value = 'all'; await reload(); }
    selectedId.value = d.name;
  } catch (e) { numeroError.value = e.message || ('Dossier introuvable : ' + name + '.'); }
}

function reload() {
  return res.load({ ...params.value, kind: kind.value === 'all' ? null : kind.value, closed: closedMode.value ? 1 : 0 });
}

onMounted(async () => { await reload(); if (numero.value) openByNumber(); });
watch(params, reload);
watch(items, (v) => { if (v.length && !selectedId.value) selectedId.value = v[0].name; });
</script>

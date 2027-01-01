<template>
  <div>
    <!-- MANDAT-14 (G-M3, C6) : le contrôle des soumissions, et la note de rattrapage (étape 11).
         S1 — MANDAT-39, lots 7 et 8 : la moyenne de module, les demandes de modification, les échéances de saisie. -->
    <div v-if="onglets.length > 1" class="mb-4 inline-flex max-w-full flex-wrap overflow-hidden rounded-sm-ln border border-ln-gray-300" role="tablist" aria-label="Notes">
      <button v-for="o in onglets" :key="o.k"
              type="button" role="tab" :aria-selected="onglet === o.k" class="h-[32px] px-3 text-caption font-semibold"
              :class="onglet === o.k ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'" @click="onglet = o.k">{{ o.l }}</button>
    </div>
    <template v-if="onglet === 'rattrapage'">
      <header class="mb-4">
        <p class="mb-2 text-caption text-ln-gray-500">Notes · <b class="font-semibold text-ln-gray-900">Rattrapage</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Notes de rattrapage</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Après la session principale, avant le jury de fin d’année (Art. 26, 29, 31.1).</p>
      </header>
      <RetakePanel />
    </template>
    <template v-else-if="onglet === 'moyennes'">
      <header class="mb-4">
        <p class="mb-2 text-caption text-ln-gray-500">Notes · <b class="font-semibold text-ln-gray-900">Moyennes de module</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Moyennes de module</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Le calcul propose, vous validez : une moyenne ne compte dans l’UE qu’une fois validée ici.</p>
      </header>
      <MoyennesPanel />
    </template>
    <template v-else-if="onglet === 'demandes'">
      <header class="mb-4">
        <p class="mb-2 text-caption text-ln-gray-500">Notes · <b class="font-semibold text-ln-gray-900">Demandes de modification</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Demandes de modification de note</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Un enseignant demande à corriger une note déjà intégrée. Il est prévenu de votre décision.</p>
      </header>
      <DemandesPanel :demandee="lien.onglet === 'demandes' ? lien.numero : ''" @moyennes="onglet = 'moyennes'" />
    </template>
    <template v-else-if="onglet === 'echeances'">
      <header class="mb-4">
        <p class="mb-2 text-caption text-ln-gray-500">Notes · <b class="font-semibold text-ln-gray-900">Échéances de saisie</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Échéances de saisie</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Le dernier jour où un enseignant soumet ses notes, module par module.</p>
      </header>
      <EcheancesPanel />
    </template>
    <template v-else>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          À traiter · <b class="font-semibold text-ln-gray-900">Contrôle des notes</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">
          {{ current ? titreDuModule(current) : 'Contrôle des notes' }}
        </h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div v-if="current && fileDuContexte" class="flex flex-wrap items-center gap-2">
        <!-- M3 g6 : le CTA suit la MACHINE serveur (Soumise → Reçue → En traitement →
             Intégrée/Rejetée) — le renvoi n'est possible qu'en traitement. -->
        <button v-if="can('control:grades') && current.status === 'En traitement'" type="button"
                class="ln-btn-secondary" :disabled="busy" @click="returnOpen = true">
          Renvoyer…
        </button>
        <!-- S1, MANDAT-39 lot 22 : la réception est un pas de la machine (DEC-294) ; sans ce geste, un dépôt restait « Soumise ». -->
        <button v-if="can('control:grades') && current.status === 'Soumise'" type="button"
                class="ln-btn-primary" :disabled="busy" @click="runReceive">
          Accuser réception
        </button>
        <button v-if="can('control:grades') && current.status === 'Reçue'" type="button"
                class="ln-btn-primary" :disabled="busy" @click="runProcess">
          Prendre en traitement
        </button>
        <button v-if="can('control:grades') && current.status === 'En traitement'" type="button"
                class="ln-btn-primary" :disabled="busy" @click="runIntegrate">
          Intégrer {{ plural(current.student_count, 'note') }}
        </button>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />
    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_1fr]">
      <div>
      <!-- S2 — MANDAT-41, lot 21 : ce qui attend la scolarité, à part de ce qu'elle a déjà traité ; les deux se mêlaient sous « en attente ». -->
      <div class="mb-3 inline-flex overflow-hidden rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Soumissions montrées">
        <button v-for="o in [{ v: false, l: 'À contrôler' }, { v: true, l: 'Traitées' }]" :key="o.l" type="button" :aria-pressed="traitees === o.v" :disabled="busy"
                class="h-[32px] px-3 text-caption font-semibold" :class="traitees === o.v ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'" @click="montrer(o.v)">{{ o.l }}</button>
      </div>
      <WorkQueue :title="traitees ? 'Soumissions traitées' : 'Soumissions en attente'" :items="queueItems" :selected-id="selectedId"
                 :total="queueItems.length"
                 :state="queueState === 'denied' ? 'loading' : queueState === 'ready' && !queueItems.length ? 'empty' : queueState"
                 :state-title="queueState === 'error' ? 'Lecture impossible' : traitees ? 'Aucune soumission traitée' : 'Aucune soumission à contrôler'"
                 :state-message="queueState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : traitees ? 'Les soumissions intégrées ou renvoyées se rangent ici.' : 'Les enseignants n’ont rien soumis, ou tout a été intégré. Ce n’est pas un écran vide : c’est une file vide.'"
                 @select="selectedId = $event" @retry="reload" />
      </div>

      <section v-if="current">
        <!-- ⚠️ L'échéance a DEUX règles, et l'écran dit laquelle s'applique. -->
        <StateBanner v-if="!current.submission_deadline" lead="Aucune échéance n’est connue pour cette soumission." />
        <StateBanner v-else :variant="late ? 'warning' : 'info'"
                     :lead="late ? 'Soumise après l’échéance.' : 'Soumise dans les délais.'">
          Échéance du <b class="font-semibold">{{ enClair(current.submission_deadline) }}</b> : la date posée sur la composante
          ou, sans elle, la <b class="font-semibold">dernière séance réalisée</b> du module plus le délai de saisie.
        </StateBanner>

        <div class="mb-4 flex flex-wrap items-stretch gap-6 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
          <div v-for="s in stats" :key="s.label" class="flex flex-col gap-0.5">
            <span class="tabular text-[20px] font-bold leading-tight" :class="s.tone">{{ s.value }}</span>
            <span class="text-caption text-ln-gray-500">{{ s.label }}</span>
          </div>
          <p class="ml-auto max-w-[300px] self-center text-caption leading-relaxed text-ln-gray-500">
            L'assiduité affichée porte les absences <b class="font-semibold">non justifiées</b> de
            l'étudiant sur ce <b class="font-semibold">module</b>, toutes séances confondues — pas sur la
            seule composante soumise.
          </p>
        </div>

        <DenseTable :state="detailState === 'denied' ? 'loading' : detailState" :row-height="40"
                    :expected-count="current.student_count" expected-label="notes"
                    :skeleton-widths="[186, 74, 150, 'auto']" max-height="380px"
                    :state-title="detailState === 'error' ? 'Lecture impossible' : 'Aucune note dans cette soumission'"
                    :state-message="detailState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'La soumission existe mais ne porte aucune ligne. L’enseignant l’a peut-être envoyée par erreur.'"
                    @retry="reload">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh">Note</th>
              <th :class="headTh">Absences · module entier</th>
              <th :class="headTh" class="!text-left">Signalement</th>
            </tr>
          </template>
          <template #body>
            <tr v-for="l in lines" :key="l.student"
                :class="flagOf(l) ? 'bg-ln-warning-bg' : 'hover:bg-ln-gray-50'">
              <td :class="bodyTd" class="!text-left">
                {{ l.student_name }}
                <span class="ml-1.5 font-mono text-[11px] text-ln-gray-500">{{ l.student }}</span>
              </td>
              <td :class="[bodyTd, 'font-semibold',
                           l.proposed_grade === null ? 'italic text-ln-error' : '']">
                {{ l.proposed_grade === null ? 'absent' : deuxChiffres(l.proposed_grade) }}
              </td>
              <td :class="bodyTd">{{ l.unexcused_absences }} / {{ l.attendance_rows }} séances</td>
              <td :class="bodyTd" class="!text-left !whitespace-normal !leading-snug text-[12.5px] text-[var(--ln-warning-ink)]">
                {{ flagOf(l) }}
              </td>
            </tr>
          </template>
          <template #legend>
            <span>
              Le croisement se lit sur le <b class="font-semibold text-ln-gray-900">module entier</b> : la
              correspondance entre une composante notée et un type de séance n'est pas fiable. C'est
              pourquoi le signalement dit <b class="font-semibold text-ln-gray-900">« probable »</b> — c'est
              un indice à confirmer avec l'enseignant, jamais une conclusion.
            </span>
          </template>
        </DenseTable>

        <ReasonStep v-if="returnOpen" class="mt-4" name="grade-return"
                    title="Renvoyer la soumission"
                    subtitle="Un seul acte : la soumission repart chez l'enseignant, qui retrouve sa saisie ouverte. La catégorie oriente son travail — elle ne change pas la nature du renvoi."
                    reason-label="Catégorie du motif"
                    :reason-groups="returnReasons"
                    detail-label="Précision"
                    detail-hint="L'enseignant reçoit la catégorie et la précision."
                    confirm-label="Renvoyer"
                    :modal="false"
                    footnote="Renvoyer et rejeter sont le même acte serveur : un point d'entrée, un motif obligatoire."
                    @cancel="returnOpen = false" @submit="submitReturn" />
      </section>

      <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez une soumission</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">
          Le contrôle croise chaque note avec l'assiduité de l'étudiant sur le module : un zéro
          d'évaluation et un zéro d'absence ne se lisent pas de la même façon.
        </p>
      </section>
    </div>
    </template>
  </div>
</template>

<script setup>
/**
 * Grappe 6 · contrôle des notes — l'amendement A7 du lot 8, qui existait déjà.
 *
 * `list_submissions_for_control(include_attendance=1)` croise chaque ligne de note
 * avec l'assiduité. La docstring serveur porte la phrase de la maquette :
 *
 *   « au contrôle, un zéro d'évaluation ne se lit pas comme un zéro d'absence
 *     (Art. 12.3) »
 *
 * ⚠️ Le croisement porte sur LE MODULE, toutes séances confondues. La
 * correspondance composante ↔ type d'activité n'est pas fiable — d'où
 * « probable », et jamais une conclusion.
 *
 * ⚠️ UN SEUL APPEL pour la file ET le détail. `include_attendance=1` rend les
 * lignes de toutes les soumissions : demander la file puis le détail séparément
 * ferait deux lectures du même ensemble, et le compte d'en-tête pourrait cesser de
 * s'accorder avec la liste — règle 6.
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  WorkQueue, DenseTable, StateBanner, ReasonStep, headTh, bodyTd,
} from '../components/index.js';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { lienDirect } from '../composables/useFiche.js';
import { enClair } from './structure/dates.js';
import { listSubmissionsForControl, receiveSubmission, processSubmission, integrateSubmission, rejectSubmission } from '../api/grades.js';
import RetakePanel from './notes/RetakePanel.vue';
import MoyennesPanel from './notes/MoyennesPanel.vue';
import DemandesPanel from './notes/DemandesPanel.vue';
import EcheancesPanel from './notes/EcheancesPanel.vue';
// MANDAT-14 (G-M3) : `?onglet=rattrapage` (ou un autre, S1 — MANDAT-39) ouvre l'onglet directement.
// S2 — MANDAT-41, lot 6 (Q-39-16) : chaque onglet a son droit ; le Program Manager n'a que les demandes de modification.
const ONGLETS = [{ k: 'controle', l: 'Contrôle des soumissions' }, { k: 'moyennes', l: 'Moyennes de module' }, { k: 'demandes', l: 'Demandes de modification' },
  { k: 'rattrapage', l: 'Rattrapage' }, { k: 'echeances', l: 'Échéances de saisie' }];
const demande = new URLSearchParams(location.search).get('onglet');
const { can } = useSession();
const onglets = computed(() => ONGLETS.filter((o) => can(o.k === 'demandes' ? 'decide:grade_changes' : 'control:grades')));
const onglet = ref((onglets.value.find((o) => o.k === demande) || onglets.value[0])?.k || 'controle');
const { params } = useAcademicContext();
// S1, MANDAT-39 lot 22 : le serveur rend aussi les brouillons ; l'enseignant n'a encore rien soumis, ils ne se contrôlent pas.
const lireDepots = async (p) => (await listSubmissionsForControl(p) || []).filter((d) => d.status !== 'Brouillon');
const res = useResource(lireDepots, { isEmpty: (d) => !d?.length });
const queueState = res.state;

const selectedId = ref(null);
const returnOpen = ref(false);
const pending = ref('');

const submissions = computed(() => res.data.value || []);
const current = computed(() => submissions.value.find((s) => s.name === selectedId.value) || null);
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : les actes d'en-tête ne visent que la file de l'année montrée au bandeau
// — pas celle d'avant, que l'écran garde pendant une relecture, ou après une relecture en échec.
const fileDuContexte = computed(() => memeContexte(res.dataParams.value, { academic_year: params.value.academic_year }));
const lines = computed(() => current.value?.lines || []);
// Le détail vient du même appel : son état est celui de la file.
const detailState = computed(() =>
  queueState.value !== 'ready' ? queueState.value : (lines.value.length ? 'ready' : 'empty'));

/**
 * ⚠️ LES CLÉS SONT CELLES DE StatusPill, pas des mots de mon choix. Une clé hors
 * vocabulaire retombe en gris neutre — j'avais écrit `refuse`, qui n'existe pas,
 * et la soumission rejetée sortait grise dans la file. Le ton rouge s'appelle
 * `renvoyee`.
 */
const STATUS_TONE = {
  Soumise: 'a_instruire', Reçue: 'propose', 'En traitement': 'brouillon', Intégrée: 'valide', Rejetée: 'renvoyee',
};

// S2 — MANDAT-41, lot 21 : deux files. La soumission ouverte le reste quand son état change : on lit ce que l'on vient de faire.
const traitees = ref(false);
const estTraitee = (s) => ['Intégrée', 'Rejetée'].includes(s.status);
const montrees = computed(() => submissions.value.filter((s) => estTraitee(s) === traitees.value));
function montrer(v) { if (v !== traitees.value) { traitees.value = v; selectedId.value = montrees.value[0]?.name || null; } }
const titreDuModule = (s) => [s.module_code, s.course_name || s.course].filter(Boolean).join(' — ');
const deuxChiffres = (n) => Number(n).toFixed(2).replace('.', ',');

const queueItems = computed(() => montrees.value.map((s) => ({
  id: s.name,
  title: (s.course_name || s.course) + ' · ' + component(s.evaluation_component),
  subtitle: [s.student_group, s.instructor_name || s.instructor, plural(s.student_count, 'note')].filter(Boolean).join(' · '),
  status: flagCount(s) ? 'suspendue' : (STATUS_TONE[s.status] || 'brouillon'),
  statusLabel: flagCount(s) ? plural(flagCount(s), 'signalement') : s.status === 'Rejetée' ? 'Renvoyée' : s.status,
  due: s.submitted_at ? 'soumise le ' + s.submitted_at.slice(8, 10) + '/' + s.submitted_at.slice(5, 7) : null,
  overdue: isLate(s),
})));

const COMPONENTS = { CC: 'contrôle continu', TP: 'travaux pratiques', PJ: 'projet', DE: 'examen final' };
function component(c) { return COMPONENTS[c] || c; }

const late = computed(() => current.value && isLate(current.value));
function isLate(s) {
  if (!s.submission_deadline || !s.submitted_at) return false;
  return s.submitted_at.slice(0, 10) > s.submission_deadline;
}

/**
 * Le signalement — un INDICE, formulé comme tel.
 *
 * ⚠️ Le même zéro reçoit deux lectures selon l'assiduité, et c'est tout l'objet du
 * croisement. Le mot « probable » n'est pas une précaution de style : le système ne
 * peut pas distinguer les deux, et le prétendre ferait rejeter des notes justes.
 */
function flagOf(l) {
  if (l.proposed_grade === null) {
    return 'Note manquante' + (l.unexcused_absences ? ' et assiduité faible' : '')
      + ' — à confirmer avec l’enseignant';
  }
  if (l.proposed_grade !== 0) return '';
  const half = (l.attendance_rows || 0) / 2;
  return l.unexcused_absences > half
    ? 'Zéro sur un module où l’étudiant a manqué plus de la moitié des séances — zéro d’absence probable'
    : 'Zéro sur un module suivi sans absence — zéro d’évaluation probable';
}
function flagCount(s) { return (s.lines || []).filter((l) => flagOf(l)).length; }

/** Tous dérivés des lignes : trois totaux qui divergent perdent la confiance. */
const stats = computed(() => {
  const s = current.value;
  if (!s) return [];
  const graded = lines.value.filter((l) => l.proposed_grade !== null);
  const avg = graded.length
    ? graded.reduce((a, l) => a + l.proposed_grade, 0) / graded.length : null;
  return [
    { value: s.student_count, label: 'Notes soumises', tone: 'text-ln-gray-900' },
    { value: avg === null ? '—' : deuxChiffres(avg), label: 'Moyenne', tone: 'text-ln-gray-900' },
    { value: flagCount(s), label: 'Lignes signalées',
      tone: flagCount(s) ? 'text-ln-warning' : 'text-ln-gray-900' },
    { value: lines.value.filter((l) => l.proposed_grade === 0).length, label: 'Zéros',
      tone: 'text-ln-gray-900' },
  ];
});

const subtitle = computed(() => {
  const s = current.value;
  if (queueState.value === 'empty') return 'Aucune soumission à contrôler.';
  if (queueState.value === 'error') return 'Lecture impossible : la file des soumissions ne se lit pas.';
  if (queueState.value !== 'ready') return 'Chargement des soumissions';
  if (!s) return traitees.value ? plural(montrees.value.length, 'soumission') + ' traitée' + (montrees.value.length > 1 ? 's' : '') : montrees.value.length ? plural(montrees.value.length, 'soumission') + ' en file' : 'Aucune soumission à contrôler.';
  return ['Soumise le ' + String(s.submitted_at || '').slice(0, 10).split('-').reverse().join('/'), 'par ' + (s.instructor_name || s.instructor), s.student_group,
    plural(s.student_count, 'note'),
    flagCount(s) ? plural(flagCount(s), 'ligne') + ' signalée' + (flagCount(s) > 1 ? 's' : '') : null,
  ].filter(Boolean).join(' · ');
});

const returnReasons = [{
  key: 'main',
  options: [
    { value: 'complement', label: 'Complément attendu — une note manque, une ligne est à confirmer ; le reste tient' },
    { value: 'reprise', label: 'Reprise complète — la soumission ne peut pas être contrôlée en l’état' },
  ],
}];

function plural(n, w) { const v = Number(n) || 0; return v + ' ' + w + (v > 1 ? 's' : ''); }
/* ── Actes BRANCHÉS (M3 g6) — intégration et renvoi motivé. ── */
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture — un second
// « Renvoyer » sur l'ancien statut renotifiait l'enseignant (le contrôleur accepte la transition vers le même statut).
const { jouer } = useActe(busy);
async function runReceive() {
  actError.value = ''; pending.value = '';
  const name = current.value.name;
  try { await jouer(() => receiveSubmission({ name }), reload); }
  catch (e) { actError.value = e.message || 'Accusé de réception refusé.'; }
}
async function runProcess() {
  actError.value = ''; pending.value = '';
  const name = current.value.name;
  try { await jouer(() => processSubmission({ name }), reload); }
  catch (e) { actError.value = e.message || 'Prise en traitement refusée.'; }
}
async function runIntegrate() {
  actError.value = ''; pending.value = '';
  const name = current.value.name;
  try { await jouer(() => integrateSubmission({ name }), reload); }
  catch (e) { actError.value = e.message || 'Intégration refusée.'; }
}
async function submitReturn({ reason, detail }) {
  returnOpen.value = false;
  actError.value = ''; pending.value = '';
  // L'enseignant lit le motif : la phrase du choix, jamais sa clé (« complement »).
  const choix = returnReasons[0].options.find((o) => o.value === reason)?.label.split(' — ')[0] || reason;
  const motif = [choix, detail].filter(Boolean).join(' : ');
  const name = current.value.name;
  try { await jouer(() => rejectSubmission({ name, reason: motif }), reload); }
  catch (e) { actError.value = e.message || 'Renvoi refusé.'; }
}

function notBuilt(what) {
  pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré.";
  returnOpen.value = false;
}

function reload() {
  if (!can('control:grades')) return undefined; // Q-39-16 : qui ne décide que des demandes ne lit pas les dépôts.
  // include_attendance=1 : le croisement est l'objet même de cet écran.
  return res.load({ ...params.value, include_attendance: 1 });
}

onMounted(reload);
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : un changement de contexte ferme la soumission ouverte — elle est d'une
// autre année ; la file relue rouvre la première de la nouvelle.
watch(params, () => { selectedId.value = null; reload(); });
// S2 — MANDAT-41, lot 8 : « À traiter » mène à la soumission (`?numero=`), ou à la demande, dans son onglet.
const lien = lienDirect();
if (ONGLETS.some((o) => o.k === lien.onglet)) onglet.value = lien.onglet;
let visee = onglet.value === 'controle' ? String(lien.numero || '') : '';
watch(submissions, (s) => {
  if (!s.length || selectedId.value) return;
  const cible = s.find((x) => x.name === visee);
  if (cible) traitees.value = estTraitee(cible);
  selectedId.value = (cible || montrees.value[0])?.name || null;
  visee = '';
});
</script>

<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Fin de cycle · <b class="font-semibold text-ln-gray-900">Clôture de l’année</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Clôture de l’année {{ d.academic_year || '' }}</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
    </header>

    <StateBanner v-if="done" variant="success" lead="Acte enregistré." :text="done" />
    <!-- Audit de conception (lot 7) : l'erreur d'un acte se dit À CÔTÉ de sa confirmation (role="alert") ; le
         bandeau du haut ne sert plus qu'à un acte sans confirmation ouverte. -->
    <StateBanner v-if="actError && !mode" variant="warning" lead="Acte refusé." :text="actError" />

    <!-- Audit de conception (lot 7, haut) : le titre et la phrase suivent l'état — une lecture en panne ne se dit pas
         « Aucune année ». -->
    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'L’état de l’année ne se lit pas' : 'Aucune année'"
                :message="state === 'error' ? 'La lecture a échoué ; rien n’a été modifié. Réessayez dans un instant.'
                  : 'Aucune année académique n’est désignée dans le contexte.'" :rows="3" :row-height="56"
                :skeleton-widths="[220, 300, 160]" @retry="reload" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_420px]">
      <ObjectPanel :title="d.closed ? 'L’année est close' : 'L’année n’est pas close'"
                   :subtitle="d.closed ? (d.early_closure ? 'Clôture anticipée' : 'Clôture ordinaire') + ' · le ' + fr(dernier?.acted_on) + ' par ' + (dernier?.acted_by_name || '—') : 'Année courante désignée : ' + (d.current_academic_year || '—')"
                   state="ready">
          <template #header-right><StatusPill :status="d.closed ? 'valide' : 'a_instruire'" :label="d.closed ? 'Close' : 'En cours'" /></template>

          <template v-if="!d.closed">
            <h3 class="mb-2 text-[14px] font-semibold text-ln-gray-900">Les semestres qui courent encore</h3>
            <ul v-if="d.running_terms.length" class="mb-4">
              <li v-for="t in d.running_terms" :key="t.academic_term" class="mb-1 text-body-sm text-ln-gray-700">
                {{ t.academic_term }} — jusqu’au {{ fr(t.term_end_date, true) }}
              </li>
            </ul>
            <p v-else class="mb-4 text-body-sm text-ln-gray-700">Aucun : la clôture ordinaire est possible.</p>
            <p class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-700">
              <b class="font-semibold text-ln-gray-900">Ce que fait la clôture.</b> Elle fige l’année : ses résultats ne s’écrivent
              plus, et <template v-if="estCourante">l’année suivante devient l’année courante</template><template v-else>l’année courante reste {{ libelleAnnee(d.current_academic_year) }}</template>. Tant qu’un semestre court, la clôture ordinaire est refusée ;
              une clôture anticipée reste possible, avec un motif.
            </p>
          </template>
          <template v-else>
            <p class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-700">
              <b class="font-semibold text-ln-gray-900">Une année close peut se rouvrir</b>, par un acte motivé de la direction ;
              la réouverture est tracée au registre, à côté de la clôture qu’elle défait.
            </p>
          </template>

          <template #actions>
            <ActionBar :actions="actions" attribution="Chaque acte est <b>tracé</b> au registre : date, personne, motif." :hint="hint" @act="act" />
          </template>
      </ObjectPanel>

      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
        <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
          <h3 class="text-[14px] font-semibold text-ln-gray-900">Le registre de l’année</h3>
        </header>
        <ol v-if="d.history.length" class="px-4 py-3">
          <li v-for="h in d.history" :key="h.name" class="mb-3 border-b border-ln-gray-100 pb-3 last:mb-0 last:border-b-0 last:pb-0">
            <p class="text-body-sm font-semibold text-ln-gray-900">{{ h.action }} — {{ fr(h.acted_on, true) }}</p>
            <p class="text-caption text-ln-gray-600">par {{ h.acted_by_name || h.acted_by }}<template v-if="h.new_current_year"> · année courante désormais : {{ h.new_current_year }}</template></p>
            <p v-if="h.reason" class="mt-1 text-caption text-ln-gray-700">Motif : {{ h.reason }}</p>
          </li>
        </ol>
        <p v-else class="px-4 py-4 text-caption text-ln-gray-500">Aucun acte au registre pour cette année.</p>
      </section>
    </div>

    <!-- La clôture (ordinaire ou anticipée) nomme l'année qui devient courante (`new_current_year`, exigé par le
         serveur), choisie parmi les autres années du contexte — jamais devinée. -->
    <div v-if="mode === 'cloturer' && state === 'ready'" class="mt-5 max-w-[760px]">
      <section class="rounded-md-ln border border-ln-blue-200 bg-ln-blue-50 p-4" role="alertdialog" aria-label="Confirmer la clôture">
        <label class="mb-3 flex flex-col gap-1">
          <span class="text-caption font-semibold text-ln-gray-700">Année qui devient courante</span>
          <select v-model="newCurrentYear" :disabled="busy" class="h-10 rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm">
            <option value="" disabled>Choisir l’année…</option>
            <option v-for="y in otherYears" :key="y.id" :value="y.id">{{ y.label }}</option>
          </select>
        </label>
        <p class="text-body-sm text-ln-gray-900">
          Clôturer <b class="font-semibold">{{ d.academic_year }}</b> : ses résultats ne s’écriront plus, et
          <b class="font-semibold">{{ libelleAnnee(newCurrentYear) || 'l’année choisie' }}</b> {{ verbe }} l’année courante.
        </p>
        <p v-if="bascule" role="alert" class="mt-2 rounded-sm-ln bg-ln-warning-bg px-3 py-2 text-caption text-[var(--ln-warning-ink)]">{{ bascule }}</p>
        <p v-if="actError" role="alert" class="mt-3 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
        <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
          <p v-if="!newCurrentYear" class="mr-auto text-caption text-ln-gray-600">Choisissez l’année qui devient courante.</p>
          <button type="button" class="ln-btn-secondary" :disabled="busy" @click="mode = ''">Revenir</button>
          <button type="button" class="ln-btn-danger" :disabled="busy || !newCurrentYear" @click="cloturer">Clôturer l’année</button>
        </div>
      </section>
    </div>

    <!-- Audit de conception (lot 7) : la clôture anticipée, l'acte le plus lourd de l'écran, dit son effet et choisit
         l'année DANS son étape ; l'acte reste inerte tant que l'année manque (`confirmDisabled`). -->
    <div v-if="(mode === 'rouvrir' || mode === 'anticipee') && state === 'ready'" class="mt-5 max-w-[760px]">
      <ReasonStep :title="mode === 'rouvrir' ? 'Rouvrir l’année ' + d.academic_year : 'Clôture anticipée de ' + d.academic_year"
                  :subtitle="mode === 'rouvrir' ? 'La réouverture rend l’année de nouveau modifiable ; elle est tracée au registre.' : 'Des semestres courent encore : la clôture les arrête.'"
                  name="cloture-motif" reason-label="Raison" :reason-groups="mode === 'rouvrir' ? raisonsReouverture : raisonsAnticipee"
                  detail-label="Motif" detail-hint="Le motif est inscrit au registre avec l’acte."
                  :confirm-label="mode === 'rouvrir' ? 'Rouvrir l’année' : 'Clôturer par anticipation'" confirm-kind="danger"
                  :confirm-disabled="mode === 'anticipee' && !newCurrentYear"
                  :footnote="mode === 'anticipee' && !newCurrentYear ? 'Choisissez l’année qui devient courante.' : ''"
                  :modal="false" :busy="busy" @submit="motive" @cancel="mode = ''">
        <template v-if="mode === 'anticipee'" #before>
          <label class="flex flex-col gap-1">
            <span class="text-caption font-semibold text-ln-gray-700">Année qui devient courante</span>
            <select v-model="newCurrentYear" :disabled="busy" class="h-10 rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm">
              <option value="" disabled>Choisir l’année…</option>
              <option v-for="y in otherYears" :key="y.id" :value="y.id">{{ y.label }}</option>
            </select>
          </label>
          <p class="text-body-sm text-ln-gray-900">
            Clôturer <b class="font-semibold">{{ d.academic_year }}</b> par anticipation : les semestres en cours s’arrêtent,
            ses résultats ne s’écriront plus, et <b class="font-semibold">{{ libelleAnnee(newCurrentYear) || 'l’année choisie' }}</b>
            {{ verbe }} l’année courante. Le registre porte l’acte « Clôture anticipée » avec son motif.
          </p>
          <p v-if="bascule" role="alert" class="rounded-sm-ln bg-ln-warning-bg px-3 py-2 text-caption text-[var(--ln-warning-ink)]">{{ bascule }}</p>
        </template>
        <template #after>
          <p v-if="actError" role="alert" class="rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
        </template>
      </ReasonStep>
    </div>
  </div>
</template>

<script setup>
/**
 * MANDAT-16 (G-E6, D-FRONT-CLOTURE-LECTURE-01) — l'écran de clôture ne lit plus que ce que `get_year_status` rend :
 * l'année, close ou non, anticipée ou non, les semestres qui courent, le registre avec les NOMS. Les anomalies,
 * continuations et « ce que la clôture produit », que personne ne calcule, ne sont plus montrés. L'écran n'est
 * « vide » que s'il n'a pas d'année. Porté de la maquette validée (`VERDICT-MANDAT-16-PC1C.md`) et branché :
 * la clôture (ordinaire, anticipée) et la réouverture (motif obligatoire), au Director (`close:year`).
 *
 * Écarts à la maquette (dits au rapport) : le registre est rendu du plus ancien au plus récent (`order_by
 * creation asc`) — le dernier acte est donc le DERNIER de la liste, non le premier ; la clôture nomme l'année qui
 * devient courante, que le serveur exige (la maquette clôturait d'un clic) ; les bascules `?etat=` ne vivent plus
 * qu'au simulacre.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { ActionBar, ObjectPanel, ReasonStep, StateBanner, StatusPill } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { useSession } from '../composables/useSession.js';
import { closeAcademicYear, getYearClosure, reopenAcademicYear } from '../api/closure.js';

const { can } = useSession();
const { params, years, relire: relireBandeau } = useAcademicContext();
const res = useResource(getYearClosure, { isEmpty: (x) => !x?.academic_year });
// MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : sans année au contexte, aucune lecture (le serveur rendait l'année
// courante, et les actes partaient sans année) ; l'écran le dit (« Aucune année »). Une panne du
// contexte garde sa propre phrase (`res.state` la rend).
const state = computed(() => (!params.value?.academic_year && res.state.value === 'loading' ? 'empty' : res.state.value));
const d = computed(() => ({ running_terms: [], history: [], ...(res.data.value || {}) }));
const dernier = computed(() => d.value.history.at(-1) || null);
const mode = ref('');
const done = ref('');
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture de l'année.
const { jouer } = useActe(busy);
/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : l'année montrée est celle de l'année du CONTEXTE, lue pour elle. La garde
 * d'avant (l'année lue égale à celle du contexte) était neutralisée quand le contexte n'avait pas d'année : à froid, ou
 * sans année désignée, les actes partaient avec une année nulle.
 */
const anneeMontree = computed(() => !!params.value?.academic_year
  && memeContexte(res.dataParams.value, { academic_year: params.value.academic_year })
  && d.value.academic_year === params.value.academic_year);
const newCurrentYear = ref('');

// L'année qui devient courante se choisit parmi les AUTRES années du contexte (MANDAT-14, C10).
const otherYears = computed(() => (years.value || []).filter((y) => y.id !== d.value.academic_year && y.label !== d.value.academic_year));
// S2 — MANDAT-41, lot 23 (J5-3) : clore une autre année que la courante ne change pas l'année courante. Elle est connue : on la propose, et un
// autre choix se dit, car tout le campus suivrait.
const estCourante = computed(() => !d.value.current_academic_year || d.value.academic_year === d.value.current_academic_year);
const verbe = computed(() => (!estCourante.value && newCurrentYear.value === d.value.current_academic_year ? 'reste' : 'devient'));
const bascule = computed(() => (!estCourante.value && newCurrentYear.value && newCurrentYear.value !== d.value.current_academic_year
  ? `L’année courante passerait de ${libelleAnnee(d.value.current_academic_year)} à ${libelleAnnee(newCurrentYear.value)} : tout le campus suivrait.` : ''));
const libelleAnnee = (id) => ((years.value || []).find((y) => y.id === id) || {}).label || id;

const fr = (iso, an = false) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', an ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' })
  .replace(/^1 /, '1er ') : '—');
const subtitle = computed(() => (state.value === 'error' ? 'Lecture impossible'
  : state.value === 'empty' ? 'Aucune année désignée'
  : state.value !== 'ready' ? 'Chargement'
  : d.value.closed ? 'Close · ' + d.value.history.length + ' acte' + (d.value.history.length > 1 ? 's' : '') + ' au registre'
    : 'En cours · ' + d.value.running_terms.length + ' semestre' + (d.value.running_terms.length > 1 ? 's' : '') + ' en cours'));

const actions = computed(() => {
  if (!can('close:year')) return [];
  // Répétition du lot 6 (08/12) : l'écran lisait l'année COURANTE (contexte pas encore prêt au montage) et les actes
  // visaient l'année du CONTEXTE. Aucun acte tant que l'année montrée n'est pas celle que l'acte viserait.
  // MANDAT-33 : et aucun acte sans année au contexte.
  if (!anneeMontree.value) return [];
  if (d.value.closed) return [{ key: 'rouvrir', label: 'Rouvrir l’année…', kind: 'secondary', disabled: busy.value }];
  return [
    { key: 'anticipee', label: 'Clôture anticipée…', kind: 'secondary', disabled: busy.value || !d.value.running_terms.length },
    { key: 'cloturer', label: 'Clôturer l’année…', kind: 'primary', disabled: busy.value || d.value.running_terms.length > 0 },
  ];
});
const hint = computed(() => (d.value.closed ? 'La réouverture se motive ; elle est réservée à la direction de l’établissement.'
  : d.value.running_terms.length ? 'Clôture ordinaire indisponible : un semestre court jusqu’au ' + fr(d.value.running_terms.at(-1).term_end_date, true) + '.'
    : 'Aucun semestre ne court : la clôture ordinaire est possible.'));
const raisonsReouverture = [{ key: 'r', label: '', options: [{ value: 'correction', label: 'Correction d’un résultat après clôture' }, { value: 'erreur', label: 'Clôture prononcée par erreur' }] }];
const raisonsAnticipee = [{ key: 'r', label: '', options: [{ value: 'calendrier', label: 'Calendrier achevé avant la date du semestre' }, { value: 'autre', label: 'Autre' }] }];
const libelleRaison = (groups, value) => (groups[0].options.find((o) => o.value === value) || {}).label || value;

// Revue adversariale (lot 7) : l'année qui devient courante se choisit à CHAQUE ouverture — celle d'un acte précédent
// restait choisie (et, absente des choix, laissait le bouton actif sous un sélecteur vide).
function act(key) { done.value = ''; actError.value = ''; newCurrentYear.value = estCourante.value ? '' : d.value.current_academic_year; mode.value = key; }

async function acte(fn, message) {
  done.value = ''; actError.value = '';
  if (!anneeMontree.value) return;
  // Relecture G4 du lot D (constat 3) : l'issue d'un acte ne se dit que sous l'année de l'acte — l'observateur de
  // l'année l'efface au changement, et une réponse arrivée après ne la réécrit plus au-dessus de l'année suivante.
  const annee = params.value?.academic_year;
  const memeAnnee = () => params.value?.academic_year === annee;
  try {
    await jouer(async () => { await fn(); if (memeAnnee()) { mode.value = ''; done.value = message; } }, async () => { await reload(); relireBandeau(); }); // lot 31 : l'année courante a pu changer
  } catch (e) { if (memeAnnee()) actError.value = e.message; }
}

// L'année visée est celle du CONTEXTE (`params.academic_year`), jamais recomposée de la lecture (MANDAT-14, C10).
function cloturer() {
  if (!newCurrentYear.value || !anneeMontree.value) return;
  const annee = d.value.academic_year;
  return acte(() => closeAcademicYear({ academic_year: params.value?.academic_year, new_current_year: newCurrentYear.value }),
    `L’année ${annee} est close ; ${libelleAnnee(newCurrentYear.value)} ${verbe.value} l’année courante.`);
}

function motive(payload) {
  if (!anneeMontree.value) return undefined;
  const annee = d.value.academic_year;
  const rouvrir = mode.value === 'rouvrir';
  const raison = libelleRaison(rouvrir ? raisonsReouverture : raisonsAnticipee, payload.reason);
  const motif = payload.detail ? `${raison} — ${payload.detail}` : raison;
  if (rouvrir) {
    return acte(() => reopenAcademicYear({ academic_year: params.value?.academic_year, reason: motif }),
      `L’année ${annee} est rouverte ; l’acte est inscrit au registre.`);
  }
  if (!newCurrentYear.value) { actError.value = 'Choisissez l’année qui devient courante.'; return; }
  return acte(() => closeAcademicYear({ academic_year: params.value?.academic_year, new_current_year: newCurrentYear.value,
    early_closure: 1, early_closure_reason: motif }),
  `L’année ${annee} est close par anticipation ; le registre porte l’acte « Clôture anticipée ».`);
}

function reload() { return params.value?.academic_year ? res.load({ ...params.value }) : undefined; }
onMounted(reload);
// L'année se relit quand le contexte change (ou arrive après le montage), comme sur les autres écrans du contexte.
// Revue adversariale (lot 7) : seule l'ANNÉE compte ici — un changement de semestre ne ferme plus une confirmation en
// cours ; et le message d'un acte sur l'année quittée ne reste pas au-dessus de la suivante.
watch(() => params.value?.academic_year, () => {
  mode.value = ''; actError.value = ''; done.value = ''; newCurrentYear.value = '';
  return reload();
});
</script>

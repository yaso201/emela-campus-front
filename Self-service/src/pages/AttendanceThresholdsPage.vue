<script setup>
// « Seuils d'absence » — MANDAT-18 (E2, Q2, DEC-296, DEC-377 (2)). Les revues de dépassement du seuil de CONGÉS
// (≥ 40 % des séances du semestre), créées chaque lundi par l'ordonnanceur, décidées par la scolarité — le responsable
// ou la gestionnaire académique (C1) : une suite, un motif obligatoire, un procès-verbal facultatif. L'étudiant est
// averti dans l'espace. « Semestre invalidé » n'est pas une suite (C2, Q21). Les seuils d'ABSENCE du règlement (10, 15,
// 20 %) sont rappelés ; le 20 % « toutes absences » se lit au jury (DEC-292-C4), pas ici. Les libellés, les choix et
// le droit de décider (`can_decide`) viennent du serveur.
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import { Paperclip, RefreshCw, Upload, X } from 'lucide-vue-next';
import AlertBlock from '@/components/ui/AlertBlock.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { callAttendanceApi, uploadPrivateFile } from '@/components/attendance/api.js';

const ATR = 'attendance_app.lanem_attendance.api.attendance_threshold_review';

const data = ref(null);
const loading = ref(false);
const acting = ref('');
const loadError = ref('');
const actionError = ref('');
const success = ref('');
const deciding = ref('');
const form = reactive({ decision_action: '', decision_reason: '', minutes: null });
const uploading = ref(false);

const reviews = computed(() => data.value?.reviews || []);
const actions = computed(() => data.value?.decision_choices || []);
const canDecide = computed(() => form.decision_action && form.decision_reason.trim() && !uploading.value);

onMounted(load);

function pourcent(value) {
  return Number(value || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    data.value = await callAttendanceApi(`${ATR}.get_leave_threshold_reviews`);
  } catch (err) {
    data.value = null;
    loadError.value = err.message;
  } finally {
    loading.value = false;
  }
}

// MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-22 ; audit de conception) : le panneau « Décider… » reçoit le focus à
// son premier champ, et « Décider… » nomme le formulaire qu'il ouvre. L'erreur d'une décision se lit dans le
// formulaire ; en haut seulement s'il n'est plus à l'écran. Refermé (« Fermer », « Annuler », Échap), il efface son
// erreur et rend le focus à « Décider… ».
const formOuvert = computed(() => reviews.value.some((r) => r.name === deciding.value));
const decisionId = (review) => `decision-${review.name}`;

async function focusById(id) {
  await nextTick();
  document.getElementById(id)?.focus();
}

function start(review) {
  deciding.value = deciding.value === review.name ? '' : review.name;
  form.decision_action = '';
  form.decision_reason = '';
  form.minutes = null;
  actionError.value = '';
  success.value = '';
  if (deciding.value) focusById(`suite-${review.name}`);
}

function fermer(review) {
  deciding.value = '';
  actionError.value = '';
  focusById(`decider-${review.name}`);
}

async function onFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  uploading.value = true;
  try {
    form.minutes = await uploadPrivateFile(file);
  } catch (err) {
    actionError.value = err.message;
  } finally {
    uploading.value = false;
    event.target.value = '';
  }
}

async function decide(review) {
  acting.value = review.name;
  actionError.value = '';
  try {
    const out = await callAttendanceApi(`${ATR}.decide_leave_threshold_review`, {
      review: review.name, decision_action: form.decision_action, decision_reason: form.decision_reason,
      council_minutes_url: form.minutes?.file_url,
    });
    success.value = out?.message || `${review.student_name || review.student} : revue décidée.`;
    deciding.value = '';
    await load();
  } catch (err) {
    actionError.value = err.message;
  } finally {
    acting.value = '';
  }
}

const inputClass = 'mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 '
  + 'focus:border-ln-blue-600 focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
const primaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln bg-ln-blue-800 px-4 py-2 '
  + 'text-sm font-semibold text-white hover:bg-ln-blue-900 disabled:cursor-not-allowed disabled:opacity-50';
// MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-23) : un bouton désactivé se voit (curseur, opacité), comme sur les
// autres pages de présences.
const secondaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-gray-200 '
  + 'bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-600 hover:text-ln-blue-900 '
  + 'disabled:cursor-not-allowed disabled:opacity-50';
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div class="min-w-0">
        <h1 class="text-2xl font-bold text-ln-gray-900">Seuils d’absence</h1>
        <p class="mt-1 text-sm text-ln-gray-600">{{ data?.intro || 'Les étudiants dont les congés dépassent le seuil du semestre.' }}</p>
      </div>
      <button type="button" :class="secondaryClass" :disabled="loading" :aria-busy="loading" @click="load">
        <RefreshCw class="h-4 w-4" :class="{ 'motion-safe:animate-spin': loading }" /> {{ loading ? 'Actualisation…' : 'Actualiser' }}
      </button>
    </header>

    <AlertBlock v-if="success" severity="success" title="Revue décidée" :description="success" />
    <AlertBlock v-if="actionError && !formOuvert" severity="error" title="Action refusée" :description="actionError" />
    <AlertBlock v-if="loadError" severity="error" title="Page indisponible" :description="loadError"
      action-label="Réessayer" :on-action="load" />

    <BlockSkeleton v-if="loading && !data" :lines="5" />

    <template v-if="data">
      <section class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <h2 class="text-sm font-semibold text-ln-gray-900">Les seuils du règlement</h2>
        <ul class="mt-2 grid gap-2 text-sm text-ln-gray-700 md:grid-cols-2">
          <li v-for="r in data.rules" :key="r.key" class="flex gap-2">
            <span class="w-14 flex-shrink-0 whitespace-nowrap font-semibold text-ln-gray-900">{{ r.threshold }}</span>
            <span>{{ r.text }}</span>
          </li>
        </ul>
        <!-- Revue M10 (AC-05) : la ligne de la maquette validée, lue sur l'ordonnanceur par le serveur. -->
        <p v-if="data.schedule_note" class="mt-3 text-xs text-ln-gray-500" data-calcul>{{ data.schedule_note }}</p>
      </section>

      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
        <div class="flex items-center justify-between gap-3 border-b border-ln-gray-100 px-4 py-3">
          <h2 class="text-sm font-semibold text-ln-gray-900">Revues ouvertes</h2>
          <span class="text-xs font-semibold text-ln-gray-500">
            <span aria-hidden="true">{{ reviews.length }}</span>
            <span class="sr-only">{{ reviews.length }} revue{{ reviews.length > 1 ? 's' : '' }} ouverte{{ reviews.length > 1 ? 's' : '' }}</span>
          </span>
        </div>
        <EmptyState v-if="reviews.length === 0" icon="BarChart3" label="Aucune revue ouverte"
          description="Aucun étudiant ne dépasse le seuil de congés ce semestre." />
        <ul v-else class="divide-y divide-ln-gray-100">
          <li v-for="rv in reviews" :key="rv.name" class="p-4" :data-revue="rv.name">
            <div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto] lg:items-center">
              <div class="min-w-0">
                <div class="text-sm font-semibold text-ln-gray-900">{{ rv.student_name || rv.student }}</div>
                <div class="text-xs text-ln-gray-500">{{ [rv.student, rv.group_label || rv.student_group].filter(Boolean).join(' · ') }}</div>
                <div class="mt-1 text-xs text-ln-gray-500">{{ rv.opened_label }}</div>
              </div>
              <div>
                <div class="flex items-baseline justify-between text-sm">
                  <span class="font-bold" :class="Number(rv.leave_percent) >= Number(rv.threshold_percent) ? 'text-ln-error' : 'text-ln-warning'">
                    {{ pourcent(rv.leave_percent) }} %
                  </span>
                  <span class="text-xs text-ln-gray-500">seuil {{ pourcent(rv.threshold_percent) }} %</span>
                </div>
                <div class="mt-1 h-2 overflow-hidden rounded-full bg-ln-gray-100" role="img"
                  :aria-label="`${pourcent(rv.leave_percent)} % de congés pour un seuil de ${pourcent(rv.threshold_percent)} %`">
                  <div class="h-full rounded-full" :class="Number(rv.leave_percent) >= Number(rv.threshold_percent) ? 'bg-ln-error' : 'bg-ln-warning'"
                    :style="{ width: `${Math.min(100, Number(rv.leave_percent) || 0)}%` }" />
                </div>
                <div class="mt-1 text-xs text-ln-gray-500">{{ rv.leave_sessions }} séances en congé sur {{ rv.sessions_total }}</div>
              </div>
              <div class="flex flex-wrap gap-2 lg:justify-end">
                <StatusBadge v-if="!rv.can_decide" :status="rv.status === 'Decided' ? 'validated' : 'pending'" :label="rv.status_label" />
                <button v-else :id="`decider-${rv.name}`" type="button" :class="primaryClass" :aria-expanded="deciding === rv.name"
                  :aria-controls="decisionId(rv)" @click="start(rv)">
                  Décider…
                </button>
              </div>
            </div>

            <form v-if="deciding === rv.name" :id="decisionId(rv)"
              class="mt-3 grid gap-3 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-3 md:grid-cols-2"
              @submit.prevent="decide(rv)" @keydown.esc="fermer(rv)">
              <div class="flex items-start justify-between gap-2 md:col-span-2">
                <p :id="`${decisionId(rv)}-note`" class="text-sm text-ln-gray-700">{{ rv.decide_note }}</p>
                <button type="button" class="p-2 text-ln-gray-500 hover:text-ln-gray-900" aria-label="Fermer" @click="fermer(rv)">
                  <X class="h-4 w-4" />
                </button>
              </div>
              <label class="block">
                <span class="text-sm font-semibold text-ln-gray-900">Suite donnée</span>
                <select :id="`suite-${rv.name}`" v-model="form.decision_action" required
                  :aria-describedby="`${decisionId(rv)}-note`" :class="inputClass">
                  <option value="" disabled>Choisir…</option>
                  <option v-for="a in actions" :key="a.value" :value="a.value">{{ a.label }}</option>
                </select>
              </label>
              <div>
                <span class="text-sm font-semibold text-ln-gray-900">Procès-verbal <span class="font-normal text-ln-gray-500">(facultatif)</span></span>
                <div class="mt-2 flex flex-wrap items-center gap-3">
                  <label :class="secondaryClass" class="cursor-pointer">
                    <Upload class="h-4 w-4" /> {{ uploading ? 'Envoi…' : 'Joindre' }}
                    <input type="file" class="sr-only" accept=".pdf" @change="onFile" />
                  </label>
                  <span v-if="form.minutes" class="inline-flex items-center gap-1 text-sm text-ln-gray-700">
                    <Paperclip class="h-4 w-4" /> {{ form.minutes.file_name }}
                  </span>
                </div>
              </div>
              <label class="block md:col-span-2">
                <span class="text-sm font-semibold text-ln-gray-900">Motif <span class="font-normal text-ln-gray-500">(obligatoire ; l’étudiant est averti de la suite)</span></span>
                <textarea v-model="form.decision_reason" rows="2" required :class="inputClass" />
              </label>
              <AlertBlock v-if="actionError" class="md:col-span-2" severity="error" title="Action refusée" :description="actionError" />
              <div class="flex flex-wrap gap-2 md:col-span-2">
                <button type="submit" :class="primaryClass" :disabled="!canDecide || acting === rv.name">
                  {{ acting === rv.name ? 'Enregistrement…' : 'Enregistrer la décision' }}
                </button>
                <button type="button" :class="secondaryClass" @click="fermer(rv)">Annuler</button>
              </div>
            </form>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

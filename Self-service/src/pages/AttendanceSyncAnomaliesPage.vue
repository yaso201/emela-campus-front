<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { CheckCircle2, Play, RefreshCw, RotateCcw, Search, XCircle } from 'lucide-vue-next';
import AlertBlock from '@/components/ui/AlertBlock.vue';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { callAttendanceApi } from '@/components/attendance/api.js';
import GesteNote from '@/components/attendance/GesteNote.vue';
import {
  couleurGravite, couleurStatut, ditDetails, ditMoment, libelleEcart, libelleGravite, libelleRejeu, libelleStatut, pluriel,
} from '@/components/attendance/pilotage.js';

const filters = reactive({
  status: 'Open',
  severity: '',
  anomaly_type: '',
  local_server_id: '',
  student_group: '',
  limit: 100,
});

const loading = ref(false);
const acting = ref('');
const error = ref('');
const success = ref('');
const dashboard = ref(null);

const rows = computed(() => dashboard.value?.rows || []);
const summary = computed(() => dashboard.value?.summary || {});
const hasCritical = computed(() => (summary.value.critical || 0) > 0);

const statusOptions = ['', 'Open', 'Resolved', 'Ignored', 'Replayed'];
const severityOptions = ['', 'Info', 'Warning', 'Critical'];
const typeOptions = [
  '',
  'planning_conflict',
  'missing_closure_event',
  'session_missing_consolidation',
  'missing_student_attendance',
  'status_event_mismatch',
  'duplicate_presence_event',
  'missing_source_event',
];

onMounted(loadDashboard);

// MANDAT-18 (E4) : l'appelant unique — un refus se dit en une phrase, jamais `_server_messages` ni `exc`.
async function callApi(method, params = {}) {
  return (await callAttendanceApi(method, params)) ?? {};
}

async function loadDashboard() {
  loading.value = true;
  error.value = '';
  success.value = '';
  try {
    dashboard.value = await callApi('attendance_app.lanem_attendance.api.attendance_sync_reconciliation.get_attendance_sync_anomaly_dashboard', filters);
  } catch (err) {
    dashboard.value = null;
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.status = 'Open';
  filters.severity = '';
  filters.anomaly_type = '';
  filters.local_server_id = '';
  filters.student_group = '';
  filters.limit = 100;
  loadDashboard();
}

const GESTES = {
  Resolve: { titre: 'Marquer l’anomalie résolue', verbe: 'Marquer résolue', fait: 'résolue' },
  Ignore: { titre: 'Ignorer l’anomalie', verbe: 'Ignorer', fait: 'ignorée' },
  Replay: { titre: 'Rejouer l’enregistrement', verbe: 'Rejouer', fait: 'rejouée' },
  'Request Local Replay': { titre: 'Demander un rejeu au serveur local', verbe: 'Demander le rejeu', fait: '' },
};
const METHODES = {
  Replay: 'attendance_app.lanem_attendance.api.attendance_sync_reconciliation.replay_attendance_sync_anomaly',
  'Request Local Replay': 'attendance_app.lanem_attendance.api.attendance_sync_reconciliation.request_local_replay_for_anomaly',
};
const geste = ref(null);   // { row, action } : le traitement en cours de saisie

async function act({ note }) {
  const { row, action } = geste.value;
  acting.value = `${row.name}:${action}`;
  error.value = '';
  try {
    const result = METHODES[action]
      ? await callApi(METHODES[action], { anomaly: row.name, notes: note })
      : await callApi('attendance_app.lanem_attendance.api.attendance_sync_reconciliation.resolve_attendance_sync_anomaly', { anomaly: row.name, action, notes: note });
    geste.value = null;
    await loadDashboard();
    success.value = action === 'Request Local Replay'
      ? `Anomalie ${row.name} : ${libelleRejeu(result.local_replay_status).toLowerCase()}.`
      : `Anomalie ${row.name} ${GESTES[action].fait}.`;
  } catch (err) {
    geste.value = null;
    error.value = err.message;
  } finally {
    acting.value = '';
  }
}

// La comparaison tourne chaque nuit sur quatorze jours ; à la main, elle relit la même fenêtre.
const comparing = ref(false);
async function comparer() {
  comparing.value = true;
  error.value = '';
  try {
    const depuis = new Date();
    depuis.setDate(depuis.getDate() - 13);
    const r = await callApi('attendance_app.lanem_attendance.api.attendance_sync_reconciliation.run_attendance_sync_reconciliation', {
      start_date: depuis.toLocaleDateString('fr-CA'), end_date: new Date().toLocaleDateString('fr-CA'), limit: 500,
    });
    await loadDashboard();
    success.value = `${pluriel(r.sessions_checked, 'séance comparée', 'séances comparées')} : ${pluriel(r.created, 'anomalie nouvelle', 'anomalies nouvelles')}, ${pluriel(r.reopened, 'rouverte', 'rouvertes')}, ${pluriel(r.existing, 'déjà connue', 'déjà connues')}.`;
  } catch (err) {
    error.value = err.message;
  } finally {
    comparing.value = false;
  }
}

function formatCount(value) {
  return Number(value || 0).toLocaleString('fr-FR');
}

</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-ln-gray-900">Anomalies de synchronisation</h1>
        <p class="mt-1 text-sm text-ln-gray-600">
          Écarts entre les signatures reçues et les présences enregistrées.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
      <button
        type="button"
        class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-gray-200 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-500 hover:text-ln-blue-900 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
        :disabled="loading"
        @click="loadDashboard"
      >
        <RefreshCw class="h-4 w-4" :class="{ 'motion-safe:animate-spin': loading }" />
        Actualiser
      </button>
      <button v-if="dashboard?.can_reconcile" type="button" :disabled="comparing || loading" @click="comparer"
        class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln bg-ln-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-ln-blue-900 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
        <Search class="h-4 w-4" />
        {{ comparing ? 'Comparaison…' : 'Comparer maintenant' }}
      </button>
      </div>
    </header>

    <AlertBlock
      v-if="hasCritical"
      severity="warning"
      title="Anomalies critiques"
      :description="`${formatCount(summary.critical)} ${summary.critical >= 2 ? 'anomalies critiques' : 'anomalie critique'} dans le périmètre affiché.`"
    />

    <AlertBlock v-if="success" severity="success" title="C’est fait" :description="success" />

    <BlockError
      v-if="error"
      title="Anomalies indisponibles"
      :message="error"
      :retry="loadDashboard"
    />

    <section class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
      <form class="grid gap-3 md:grid-cols-2 xl:grid-cols-[150px_150px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" @submit.prevent="loadDashboard">
        <label class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Statut</span>
          <select v-model="filters.status" class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
            <option v-for="option in statusOptions" :key="option || 'all-status'" :value="option">{{ option ? libelleStatut(option) : 'Tous' }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Sévérité</span>
          <select v-model="filters.severity" class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
            <option v-for="option in severityOptions" :key="option || 'all-severity'" :value="option">{{ option ? libelleGravite(option) : 'Toutes' }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Type</span>
          <select v-model="filters.anomaly_type" class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
            <option v-for="option in typeOptions" :key="option || 'all-types'" :value="option">{{ option ? libelleEcart(option) : 'Tous' }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Serveur local</span>
          <input v-model="filters.local_server_id" type="text" class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" placeholder="attendance-local" />
        </label>
        <label class="block">
          <span class="text-sm font-semibold text-ln-gray-900">Groupe</span>
          <input v-model="filters.student_group" type="text" class="mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 focus:border-ln-blue-500 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" placeholder="GROUPE-..." />
        </label>
        <div class="flex items-end gap-2">
          <button type="submit" class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md-ln bg-ln-blue-800 px-3 py-2 text-sm font-semibold text-white hover:bg-ln-blue-900 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" :disabled="loading" aria-label="Filtrer les anomalies">
            <Search class="h-4 w-4" />
          </button>
          <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white px-3 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-500 hover:text-ln-blue-900 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" :disabled="loading" @click="resetFilters">
            Réinitialiser
          </button>
        </div>
      </form>
    </section>

    <div v-if="loading" class="grid gap-4 lg:grid-cols-4">
      <BlockSkeleton v-for="idx in 4" :key="idx" :lines="3" :show-title="false" />
    </div>

    <section v-else-if="dashboard" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Total</div>
        <div class="mt-2 text-2xl font-bold text-ln-gray-900">{{ formatCount(summary.total) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Ouvertes</div>
        <div class="mt-2 text-2xl font-bold text-ln-blue-800">{{ formatCount(summary.open) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Critiques</div>
        <div class="mt-2 text-2xl font-bold text-ln-error">{{ formatCount(summary.critical) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Rejouées</div>
        <div class="mt-2 text-2xl font-bold text-ln-success">{{ formatCount(summary.replayed) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Rejeux locaux échoués</div>
        <div class="mt-2 text-2xl font-bold text-ln-warning">{{ formatCount(summary.local_replay_failed) }}</div>
      </article>
    </section>

    <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
      <div class="border-b border-ln-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-ln-gray-900">File d'anomalies</h2>
      </div>

      <div v-if="loading" class="p-4">
        <BlockSkeleton :lines="6" :show-title="false" />
      </div>

      <EmptyState v-else-if="rows.length === 0" icon="RefreshCw" label="Aucune anomalie" description="Aucun écart ne correspond aux filtres. La comparaison tourne chaque nuit." />

      <div v-else class="hidden overflow-x-auto md:block">
        <table class="min-w-full divide-y divide-ln-gray-200">
          <thead class="bg-ln-gray-50">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase text-ln-gray-500">Anomalie</th>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase text-ln-gray-500">Séance</th>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase text-ln-gray-500">Statut</th>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase text-ln-gray-500">Détails</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase text-ln-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ln-gray-100 bg-white">
            <tr v-for="row in rows" :key="row.name">
              <td class="px-4 py-3 align-top">
                <div class="text-sm font-semibold text-ln-gray-900">{{ row.name }}</div>
                <div class="text-xs text-ln-gray-500">{{ libelleEcart(row.anomaly_type) }}</div>
                <div class="mt-1 text-xs text-ln-gray-500">{{ ditMoment(row.detected_at) }}</div>
              </td>
              <td class="px-4 py-3 align-top">
                <div class="text-sm font-semibold text-ln-gray-900">{{ row.session_id || row.attendance_session }}</div>
                <div class="text-xs text-ln-gray-500">{{ row.local_server_id || 'Pas de serveur local' }}</div>
                <div class="text-xs text-ln-gray-500">{{ row.student_group || 'Pas de groupe' }}</div>
              </td>
              <td class="px-4 py-3 align-top">
                <div class="space-y-2">
                  <StatusBadge :status="couleurGravite(row.severity)" :label="libelleGravite(row.severity)" size="sm" />
                  <StatusBadge :status="couleurStatut(row.status)" :label="libelleStatut(row.status)" size="sm" />
                  <StatusBadge v-if="row.local_replay_status && row.local_replay_status !== 'Not Requested'" status="compensated" :label="libelleRejeu(row.local_replay_status)" size="sm" />
                </div>
              </td>
              <td class="max-w-[360px] px-4 py-3 align-top text-sm text-ln-gray-700">
                <div class="line-clamp-3">{{ ditDetails(row.details) }}</div>
                <div v-if="row.student_id" class="mt-1 text-xs text-ln-gray-500">Étudiant : {{ row.student_name || row.student_id }}</div>
              </td>
              <td class="px-4 py-3 align-top">
                <div v-if="row.status === 'Open' && dashboard.can_reconcile" class="flex justify-end gap-1.5">
                  <button type="button" class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white text-ln-success hover:border-ln-success focus:outline-none focus:ring-2 focus:ring-ln-success/25" :disabled="!!acting" aria-label="Résoudre" title="Résoudre" @click="geste = { row, action: 'Resolve' }">
                    <CheckCircle2 class="h-4 w-4" />
                  </button>
                  <button type="button" class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white text-ln-gray-700 hover:border-ln-gray-500 focus:outline-none focus:ring-2 focus:ring-ln-gray-300" :disabled="!!acting" aria-label="Ignorer" title="Ignorer" @click="geste = { row, action: 'Ignore' }">
                    <XCircle class="h-4 w-4" />
                  </button>
                  <button v-if="row.can_replay" type="button" class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white text-ln-blue-800 hover:border-ln-blue-700 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25" :disabled="!!acting" aria-label="Rejouer" title="Rejouer" @click="geste = { row, action: 'Replay' }">
                    <Play class="h-4 w-4" />
                  </button>
                  <button v-if="row.can_request_local_replay" type="button" class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white text-ln-warning hover:border-ln-warning focus:outline-none focus:ring-2 focus:ring-ln-warning/25" :disabled="!!acting" aria-label="Demander un rejeu local" title="Demander un rejeu local" @click="geste = { row, action: 'Request Local Replay' }">
                    <RotateCcw class="h-4 w-4" />
                  </button>
                </div>
                <span v-else class="text-xs text-ln-gray-500">{{ row.status === 'Open' ? 'Lecture seule' : 'Traitée' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="rows.length > 0" class="divide-y divide-ln-gray-100 md:hidden">
        <article v-for="row in rows" :key="row.name" class="space-y-3 p-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="truncate text-sm font-semibold text-ln-gray-900">{{ row.name }}</h3>
              <p class="text-xs text-ln-gray-500">{{ libelleEcart(row.anomaly_type) }}</p>
            </div>
            <div class="flex flex-col items-end gap-1">
              <StatusBadge :status="couleurGravite(row.severity)" :label="libelleGravite(row.severity)" size="sm" />
              <StatusBadge :status="couleurStatut(row.status)" :label="libelleStatut(row.status)" size="sm" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div class="text-xs text-ln-gray-500">Séance</div>
              <div class="font-semibold text-ln-gray-900">{{ row.session_id || row.attendance_session || '—' }}</div>
            </div>
            <div>
              <div class="text-xs text-ln-gray-500">Serveur</div>
              <div class="font-semibold text-ln-gray-900">{{ row.local_server_id || '—' }}</div>
            </div>
            <div class="col-span-2">
              <div class="text-xs text-ln-gray-500">Détails</div>
              <div class="text-ln-gray-700">{{ ditDetails(row.details) }}</div>
            </div>
          </div>
          <div v-if="row.status === 'Open' && dashboard.can_reconcile" class="grid grid-cols-4 gap-2">
            <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 text-ln-success" :disabled="!!acting" aria-label="Résoudre" title="Résoudre" @click="geste = { row, action: 'Resolve' }">
              <CheckCircle2 class="h-4 w-4" />
            </button>
            <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 text-ln-gray-700" :disabled="!!acting" aria-label="Ignorer" title="Ignorer" @click="geste = { row, action: 'Ignore' }">
              <XCircle class="h-4 w-4" />
            </button>
            <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 text-ln-blue-800 disabled:opacity-30" :disabled="!!acting || !row.can_replay" aria-label="Rejouer" title="Rejouer" @click="geste = { row, action: 'Replay' }">
              <Play class="h-4 w-4" />
            </button>
            <button type="button" class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 text-ln-warning disabled:opacity-30" :disabled="!!acting || !row.can_request_local_replay" aria-label="Demander un rejeu local" title="Demander un rejeu local" @click="geste = { row, action: 'Request Local Replay' }">
              <RotateCcw class="h-4 w-4" />
            </button>
          </div>
        </article>
      </div>
    </section>

    <GesteNote v-if="geste" :key="geste.row.name + geste.action" :titre="GESTES[geste.action].titre" :verbe="GESTES[geste.action].verbe"
      :phrase="`${libelleEcart(geste.row.anomaly_type)}. Séance ${geste.row.session_id || geste.row.attendance_session || '—'}.`" :occupe="!!acting"
      @valider="act" @fermer="geste = null" />
  </div>
</template>

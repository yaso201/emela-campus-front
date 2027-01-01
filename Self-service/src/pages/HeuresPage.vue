<script setup>
// HeuresPage — Heures effectuées par période (Zone A lecture)
// NRM-039/040/041/042 — Sélection période et calcul total
// Réf : D10-NRM-Enseignant.md §2.5
import { computed, ref, onMounted, watch } from 'vue';
import { Clock, Calendar, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { periodeVoisine, toLocalIsoDate } from '@/utils/planning';
import { fetchWithRefusal, readPayload, refusFromResponse } from '@/utils/refus.js';

const periods = [
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
];

const selectedPeriod = ref('month');
const referenceDate = ref(toLocalIsoDate(new Date()));
const hours = ref(null);
// S2 — MANDAT-41, lot 22 : « 12 h », « 1,5 h » ; l'écran écrivait « 12.0h ».
const heures = (n) => `${Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} h`;
// Lot 37 : ce qui compte dans le service, par la règle du réalisé que lit la direction ; rien à dire quand tout compte.
const horsService = computed(() => Math.round(((hours.value?.total_hours || 0) - (hours.value?.service_hours ?? hours.value?.total_hours ?? 0)) * 100) / 100);
const sessions = ref([]);
const loading = ref(true);
const error = ref(null);

onMounted(() => {
  loadHours();
});

watch([selectedPeriod, referenceDate], () => {
  loadHours();
});

async function loadHours() {
  loading.value = true;
  error.value = null;
  try {
    const formData = new URLSearchParams();
    formData.append('period', selectedPeriod.value);
    formData.append('reference_date', referenceDate.value);

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.instructor_api.get_instructor_hours',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    const json = await readPayload(response);
    hours.value = json.message;
    sessions.value = json.message?.details || [];
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function navigatePeriod(direction) {
  referenceDate.value = periodeVoisine(selectedPeriod.value, referenceDate.value, direction);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
}

function formatTime(timeStr) {
  if (!timeStr) return '--:--';
  return timeStr.slice(0, 5);
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold text-ln-gray-900">Mes heures</h1>
      <p class="text-sm text-ln-gray-600 mt-1">
        Suivi de mes heures d'enseignement par période
      </p>
    </div>

    <!-- Contrôles période -->
    <Card>
      <div class="flex flex-wrap items-center gap-4">
        <!-- Sélecteur période -->
        <div class="flex rounded-md-ln border border-ln-gray-200 overflow-hidden">
          <button
            v-for="period in periods"
            :key="period.value"
            type="button"
            class="px-4 py-2 text-sm font-medium transition-colors"
            :class="selectedPeriod === period.value 
              ? 'bg-ln-blue-600 text-white' 
              : 'bg-white text-ln-gray-700 hover:bg-ln-gray-50'"
            @click="selectedPeriod = period.value"
          >
            {{ period.label }}
          </button>
        </div>

        <!-- Navigation -->
        <div class="flex items-center gap-2 ml-auto">
          <button
            type="button"
            class="p-2 rounded-md-ln border border-ln-gray-200 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
            aria-label="Période précédente"
            @click="navigatePeriod(-1)"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>
          <span class="text-sm font-medium text-ln-gray-900 min-w-[120px] text-center" role="status">
            {{ hours?.period_label || '' }}
          </span>
          <button
            type="button"
            class="p-2 rounded-md-ln border border-ln-gray-200 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
            aria-label="Période suivante"
            @click="navigatePeriod(1)"
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </Card>

    <!-- Loading -->
    <div v-if="loading" class="grid md:grid-cols-3 gap-4">
      <BlockSkeleton v-for="i in 3" :key="i" :lines="2" />
    </div>

    <!-- Error -->
    <BlockError
      v-else-if="error"
      title="Impossible de charger les heures"
      :message="error"
      :retry="loadHours"
    />

    <!-- Heures -->
    <div v-else-if="hours" class="space-y-6">
      <!-- Résumé -->
      <div class="grid md:grid-cols-3 gap-4">
        <Card class="bg-ln-blue-50 border-ln-blue-200">
          <div class="flex items-center gap-3">
            <Clock class="w-8 h-8 text-ln-blue-600" />
            <div>
              <div class="text-2xl font-bold text-ln-blue-900">{{ heures(hours?.total_hours) }}</div>
              <div class="text-xs text-ln-blue-600">Total des heures</div>
              <div v-if="horsService > 0" class="text-xs text-ln-gray-700 mt-1">
                dont {{ heures(horsService) }} hors service : une épreuve surveillée, ou une séance sans type d’activité, n’y entre pas
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div class="flex items-center gap-3">
            <Calendar class="w-8 h-8 text-ln-gray-500" />
            <div>
              <div class="text-2xl font-bold text-ln-gray-900">{{ hours?.session_count ?? 0 }}</div>
              <div class="text-xs text-ln-gray-500">{{ hours?.session_count > 1 ? 'Séances tenues' : 'Séance tenue' }}</div>
            </div>
          </div>
        </Card>

        <Card>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-ln-success-bg flex items-center justify-center">
              <span class="text-ln-success font-bold">≈</span>
            </div>
            <div>
              <div class="text-2xl font-bold text-ln-gray-900">
                {{ heures((hours?.total_hours ?? 0) / (hours?.session_count || 1)) }}
              </div>
              <div class="text-xs text-ln-gray-500">En moyenne par séance</div>
            </div>
          </div>
        </Card>
      </div>

      <!-- Liste des séances -->
      <Card title="Détail des séances">
        <div v-if="sessions.length === 0" class="py-8">
          <EmptyState label="Aucune séance tenue sur cette période. Une séance compte quand la scolarité l’a dite tenue au planning." />
        </div>
        <div v-else class="space-y-2">
          <div
            v-for="session in sessions"
            :key="session.name"
            class="flex items-center justify-between py-3 px-4 border border-ln-gray-200 rounded-md-ln hover:bg-ln-gray-50 transition-colors"
          >
            <div>
              <div class="font-medium text-ln-gray-900">{{ session.course_name }}</div>
              <div class="text-xs text-ln-gray-500">
                {{ [formatDate(session.date), session.session_type, session.student_group].filter(Boolean).join(' · ') }}<template v-if="session.mutualized"> · cours commun, compté une fois</template><template v-if="session.in_service === false"> · hors service</template>
              </div>
            </div>
            <div class="text-right">
              <div class="font-medium text-ln-gray-900">
                {{ formatTime(session.from_time) }} – {{ formatTime(session.to_time) }}
              </div>
              <div class="text-xs text-ln-gray-500">{{ heures(session.duration_hours) }}</div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  </div>
</template>

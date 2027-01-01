<script setup>
// StatistiquesPage — Stats notes d'un module (Zone A lecture)
// NRM-036/037/038 — Moyenne, min, max, écart-type, distribution
// Réf : D10-NRM-Enseignant.md §2.4
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import { BarChart3, Users, TrendingUp, TrendingDown, Sigma } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import MetricCard from '@/components/ui/MetricCard.vue';
import { virgule } from '@/components/results/note.js';

const route = useRoute();
const courseId = ref(route.params.course);
const stats = ref(null);
const loading = ref(true);
const error = ref(null);

onMounted(() => {
  loadStats();
});

async function loadStats() {
  loading.value = true;
  error.value = null;
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);

    const response = await fetch(
      '/api/method/portal_app.api.instructor_api.get_grade_statistics',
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

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    stats.value = json.message;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

// MANDAT-16 (E-E2) : « 0 étudiant évalué », « 1 étudiant évalué », « 12 étudiants évalués ».
// S2 — MANDAT-41, lot 22 : le seuil vient du serveur, celui de l'unité (12 au règlement, DEC-042) ; l'écran écrivait 10.
const nombre = (n, decimales = 2) => (n === null || n === undefined ? '—' : virgule(n, decimales));
const seuil = computed(() => Number(stats.value?.pass_threshold || 12).toLocaleString('fr-FR', { maximumFractionDigits: 2 }));
const evalues = (n) => `${n} étudiant${n > 1 ? 's' : ''} évalué${n > 1 ? 's' : ''}`;
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold text-ln-gray-900">
        {{ stats?.course_name || 'Statistiques du module' }}
      </h1>
      <!-- MANDAT-16 (E-E2) : la période affichée est celle des chiffres ; l'accord suit le nombre. -->
      <p v-if="stats" class="text-sm text-ln-gray-600 mt-1">
        {{ stats.academic_term }} · {{ evalues(stats.student_count) }}
      </p>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <BlockSkeleton v-for="i in 4" :key="i" :lines="2" />
    </div>

    <!-- Error -->
    <BlockError
      v-else-if="error"
      title="Impossible de charger les statistiques"
      :message="error"
      :retry="loadStats"
    />

    <!-- MANDAT-16 (E-E2, D-STATS-MODULE-ETAT-VIDE-01) : un module sans note pour la période n'a pas de chiffres. -->
    <div v-else-if="stats && stats.empty" class="rounded-lg border border-ln-gray-200 bg-white px-6 py-8 text-center">
      <p class="text-base font-semibold text-ln-gray-900">Aucune note pour cette période</p>
      <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ln-gray-600">
        Les statistiques apparaissent quand la scolarité a validé les moyennes du module pour {{ stats.academic_term }} :
        moyenne, minimum, maximum et taux de réussite.
      </p>
    </div>

    <!-- Stats -->
    <div v-else-if="stats" class="space-y-6">
      <!-- Métriques clés -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          icon="average"
          :value="nombre(stats.average)"
          label="Moyenne"
          unit="/20"
        />
        <MetricCard
          icon="min"
          :value="nombre(stats.min)"
          label="Minimum"
          unit="/20"
          variant="error"
        />
        <MetricCard
          icon="max"
          :value="nombre(stats.max)"
          label="Maximum"
          unit="/20"
          variant="success"
        />
        <MetricCard
          icon="std"
          :value="nombre(stats.std_dev)"
          label="Écart-type"
        />
      </div>

      <!-- Détails -->
      <Card title="Taux de réussite">
          <div class="flex items-center justify-between py-2">
            <span class="text-sm text-ln-gray-600">Module validé ({{ seuil }} sur 20 ou plus)</span>
            <span class="text-lg font-semibold text-ln-success">
              {{ nombre(stats.pass_rate, 1) }} %
            </span>
          </div>
          <div class="flex items-center justify-between py-2 border-t border-ln-gray-100">
            <span class="text-sm text-ln-gray-600">Non validé</span>
            <span class="text-lg font-semibold text-ln-error">
              {{ nombre(100 - (stats.pass_rate || 0), 1) }} %
            </span>
          </div>
        </Card>
    </div>
  </div>
</template>

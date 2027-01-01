<script setup>
// AttendanceBlock — bloc assiduité étudiant (Phase 5)
// Backend : portal_app.api.cockpit.get_attendance_summary
// Composants : DonutGauge + ProgressBar × 2
// Réf visuelle : specs-interfaces/mela_cockpit_with_micro_charts.html §Assiduité
import { computed } from 'vue';
import { useFrappeCall } from '@/composables/useFrappeCall';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import DonutGauge from '@/components/ui/viz/DonutGauge.vue';
import ProgressBar from '@/components/ui/viz/ProgressBar.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';

const attendance = useFrappeCall('portal_app.api.cockpit.get_attendance_summary');

const payload = computed(() => attendance.data?.payload || null);
const hasData = computed(() => payload.value?.has_data === true);

// S2 — MANDAT-41 (E-41-24) : les seuils de l'article 9.2 se comptent en séances non excusées du semestre, comme le courrier que l'étudiant
// reçoit ; la carte les disait en pourcentage. Hors d'un semestre, le serveur ne rend pas de compte, et la carte ne s'affiche pas.
const seances = computed(() => payload.value?.term_unjustified ?? null);
/** La jauge va de 0 à 20 séances, cinq points par séance : ses zones finissent à 10 et à 15. */
const position = computed(() => Math.min(100, seances.value * 5));
const niveau = computed(() => (seances.value > 15 ? 2 : seances.value > 10 ? 1 : 0));
const thresholdStatus = computed(() => ['validated', 'compensated', 'blocked'][niveau.value]);
const thresholdLabel = computed(() => `${seances.value} séance${seances.value > 1 ? 's' : ''}`);
const suite = computed(() => [
  'Au-delà de 10 séances : avertissement écrit. Au-delà de 15 : conseil de discipline.',
  'Seuil de 10 séances passé : avertissement écrit. Au-delà de 15 : conseil de discipline.',
  'Seuil de 15 séances passé : convocation en conseil de discipline.',
][niveau.value]);
</script>

<template>
  <section class="flex flex-col gap-3">
    <h2 class="text-sm font-semibold text-ln-gray-900">
      Assiduité
    </h2>

    <BlockSkeleton v-if="attendance.loading" :lines="3" :show-title="false" />

    <BlockError
      v-else-if="attendance.error"
      title="Assiduité indisponible"
      :message="attendance.error.message || 'Erreur réseau'"
      :retry="() => attendance.reload()"
    />

    <div
      v-else-if="!hasData"
      class="bg-white rounded-lg border border-ln-gray-200 p-6 text-sm text-ln-gray-500"
    >
      Aucune donnée d'assiduité disponible pour votre compte.
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <!-- Carte 1 : Taux de présence (DonutGauge) -->
      <div class="bg-white rounded-lg border border-ln-gray-200 p-5 flex items-center gap-4">
        <DonutGauge
          :value="payload.present"
          :total="payload.total"
          color="success"
          :aria-label="`Taux de présence ${payload.presence_rate} pourcent`"
        />
        <div>
          <div class="text-sm font-semibold text-ln-gray-900">Présence</div>
          <div class="text-xs text-ln-gray-500 mt-0.5">
            {{ payload.present }}/{{ payload.total }} séances
          </div>
        </div>
      </div>

      <!-- Carte 2 : Absences par type (ProgressBar × 2) -->
      <div class="bg-white rounded-lg border border-ln-gray-200 p-5">
        <div class="text-xs text-ln-gray-500 mb-3">Absences par type</div>

        <div class="mb-3">
          <div class="flex justify-between mb-1">
            <span class="text-xs text-ln-gray-600">Non justifiées</span>
            <span class="text-xs font-semibold text-ln-gray-900 tabular-nums">
              {{ payload.absent_unjustified }}
            </span>
          </div>
          <ProgressBar
            :value="payload.absent_unjustified"
            :max="Math.max(payload.total, 1)"
            color="error"
            aria-label="Taux d'absences non justifiées"
          />
        </div>

        <div>
          <div class="flex justify-between mb-1">
            <span class="text-xs text-ln-gray-600">Justifiées</span>
            <span class="text-xs font-semibold text-ln-gray-900 tabular-nums">
              {{ payload.absent_justified }}
            </span>
          </div>
          <ProgressBar
            :value="payload.absent_justified"
            :max="Math.max(payload.total, 1)"
            color="warning"
            aria-label="Taux d'absences justifiées"
          />
        </div>
      </div>

      <!-- Carte 3 : les seuils de l'article 9.2. La jauge se dessine ici : chaque repère tombe sous son seuil. -->
      <div v-if="seances !== null" class="bg-white rounded-lg border border-ln-gray-200 p-5">
        <div class="text-xs text-ln-gray-500 mb-3">Absences non justifiées ce semestre</div>
        <div role="meter" aria-valuemin="0" aria-valuemax="20" :aria-valuenow="Math.min(20, seances)" :aria-valuetext="thresholdLabel"
             aria-label="Absences non justifiées ce semestre">
          <div class="relative flex h-2">
            <span class="w-1/2 rounded-l-sm bg-ln-success/25"></span><span class="w-1/4 bg-ln-warning/30"></span><span class="w-1/4 rounded-r-sm bg-ln-error/30"></span>
            <span class="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-xs bg-ln-gray-900" :style="{ left: position + '%' }" aria-hidden="true"></span>
          </div>
          <div class="relative mt-1.5 h-4 text-[10px] text-ln-gray-600" aria-hidden="true">
            <span class="absolute left-0">0</span><span class="absolute left-1/2 -translate-x-1/2">10</span>
            <span class="absolute left-3/4 -translate-x-1/2">15</span><span class="absolute right-0">20 séances</span>
          </div>
        </div>
        <div class="mt-3">
          <StatusBadge :status="thresholdStatus" :label="thresholdLabel" />
          <p class="mt-2 text-xs leading-snug text-ln-gray-600">{{ suite }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

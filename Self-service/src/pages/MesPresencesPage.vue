<script setup>
// S1 — MANDAT-39, lot 21 : l'étudiant lit ses présences, séance par séance. Lecture seule ; justifier et contester ont
// leur page.
import { computed, ref } from 'vue';
import Card from '@/components/ui/Card.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { useFrappeCall } from '@/composables/useFrappeCall';
import { decompte, parMois } from '@/components/attendance/historique.js';

const PAS = 3;
const historique = useFrappeCall('attendance_app.lanem_attendance.api.attendance_reconciliation.get_attendance_history');
const absences = ref(false);
const visibles = ref(PAS);
const mois = computed(() => parMois(historique.data, { absences: absences.value }));
const comptes = computed(() => decompte(historique.data));
const vide = computed(() => !historique.data?.entries?.length);
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-ln-gray-900">Mes présences</h1>
      <p class="text-sm text-ln-gray-600 mt-1">
        Chaque séance, telle qu’elle est enregistrée. Absent à tort ? « Contester », sur la séance.
        <router-link to="/attendance-corrections" class="font-semibold text-ln-blue-700 underline">Suivre mes demandes</router-link>
      </p>
    </div>

    <div v-if="historique.loading || (!historique.data && !historique.error)" class="space-y-4" aria-busy="true">
      <BlockSkeleton v-for="i in 2" :key="i" :lines="4" />
    </div>

    <BlockError
      v-else-if="historique.error"
      title="Vos présences n’ont pas pu être lues"
      :message="historique.error.message"
      :retry="historique.reload"
    />

    <Card v-else-if="vide">
      <EmptyState icon="Calendar" label="Aucune séance enregistrée" description="Vos présences s’affichent ici après votre premier cours." />
    </Card>

    <template v-else>
      <dl class="flex flex-wrap gap-x-8 gap-y-3">
        <div v-for="c in comptes" :key="c.libelle">
          <dt class="text-xs text-ln-gray-600">{{ c.libelle }}</dt>
          <dd class="text-xl font-semibold text-ln-gray-900 tabular-nums">
            {{ c.nombre }} <span v-if="c.detail" class="text-xs font-normal text-ln-gray-600">{{ c.detail }}</span>
          </dd>
        </div>
      </dl>

      <label class="inline-flex min-h-[44px] items-center gap-2 text-sm text-ln-gray-900">
        <input v-model="absences" type="checkbox" class="h-4 w-4" @change="visibles = PAS" />
        Voir seulement les absences
      </label>

      <p v-if="!mois.length" class="text-sm text-ln-gray-600">Aucune absence.</p>
      <Card v-for="m in mois.slice(0, visibles)" :key="m.titre">
        <h2 class="text-lg font-semibold text-ln-gray-900 first-letter:uppercase">{{ m.titre }}</h2>
        <ul class="mt-2 divide-y divide-ln-gray-200">
          <li v-for="s in m.seances" :key="s.cle" class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3">
            <div class="min-w-0 flex-1 basis-60">
              <h3 class="text-sm font-medium text-ln-gray-900 break-words">{{ s.module }}</h3>
              <p class="text-xs text-ln-gray-600 mt-0.5">{{ s.quand }}<template v-if="s.ou"> · {{ s.ou }}</template></p>
              <p v-if="s.note" class="text-xs text-ln-gray-700 mt-1">{{ s.note }}</p>
            </div>
            <div class="flex items-center gap-3">
              <router-link v-if="s.aJustifier" to="/attendance-leaves" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-700 underline">Justifier</router-link>
              <router-link
                v-if="s.aContester"
                :to="{ path: '/attendance-corrections', query: { seance: s.aContester } }"
                class="inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-700 underline"
                :aria-label="`Contester l’absence : ${s.module}, ${s.quand}`"
              >Contester</router-link>
              <StatusBadge :status="s.visuel" :label="s.libelle" />
            </div>
          </li>
        </ul>
      </Card>
      <button v-if="mois.length > visibles" type="button" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-700 underline" @click="visibles += PAS">
        Voir les mois précédents
      </button>
    </template>
  </div>
</template>

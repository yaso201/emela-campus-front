<script setup>
// S2 — MANDAT-42, lot 7 — « Ma carte étudiante » (`/student-card`), dans l'espace. Le serveur inscrit la carte de l'année au
// registre de vérification et rend son carré : la lecture est donc un POST (`useFrappeCall`), pas un simple affichage.
import { computed, ref } from 'vue';
import { UserRound } from 'lucide-vue-next';
import { useFrappeCall } from '@/composables/useFrappeCall';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import { imageDuCarre } from '@/components/attendance/appel.js';

const carte = useFrappeCall('portal_app.api.attendance.campus_services.get_student_card_payload');
const sansPhoto = ref(false); // une photo que le serveur ne rend plus : la silhouette, pas une image cassée
const c = computed(() => carte.data);
const lignes = computed(() => [['Matricule', c.value.student_id], ['Filière', c.value.program_name], ['Niveau', c.value.level_name], ['Année académique', c.value.academic_year]].filter(([, v]) => v));
const carre = computed(() => imageDuCarre(c.value?.verification_qr_svg));
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4 px-4 py-6">
    <h1 class="text-xl font-bold text-ln-gray-900">Ma carte étudiante</h1>
    <BlockSkeleton v-if="carte.loading" :lines="5" />
    <BlockError v-else-if="carte.error" title="Votre carte ne se lit pas" :message="carte.error.message" :retry="carte.reload" />
    <template v-else-if="c">
      <article class="overflow-hidden rounded-lg border border-ln-gray-200 bg-white" aria-label="Carte étudiante">
        <p class="bg-ln-blue-800 px-5 py-3 text-sm font-semibold text-white">Carte étudiante</p>
        <div class="flex flex-wrap items-start gap-5 p-5">
          <img v-if="c.photo_url && !sansPhoto" :src="c.photo_url" alt="" class="h-32 w-28 rounded-md object-cover" @error="sansPhoto = true" />
          <span v-else class="flex h-32 w-28 items-center justify-center rounded-md bg-ln-gray-50 text-ln-gray-500"><UserRound class="h-12 w-12" aria-hidden="true" /></span>
          <div class="min-w-0 flex-1 basis-48">
            <p class="break-words text-lg font-semibold text-ln-gray-900">{{ c.student_name }}</p>
            <dl class="mt-3 space-y-2">
              <div v-for="[quoi, valeur] in lignes" :key="quoi">
                <dt class="text-xs text-ln-gray-600">{{ quoi }}</dt>
                <dd class="break-words text-sm font-medium text-ln-gray-900">{{ valeur }}</dd>
              </div>
            </dl>
          </div>
          <figure v-if="carre" class="shrink-0 text-center">
            <img :src="carre" alt="Carré à scanner pour vérifier la carte" class="h-40 w-40" />
            <figcaption class="mt-1 text-xs text-ln-gray-600">Code <span class="font-mono text-sm font-semibold text-ln-gray-900">{{ c.public_verification_code }}</span></figcaption>
          </figure>
        </div>
      </article>
      <p class="text-sm text-ln-gray-700">
        <template v-if="carre">Montrez cet écran. En lisant le carré, on voit que la carte est valable ; ni votre nom ni votre matricule n’y paraissent.</template>
        <template v-else>Le carré de vérification n’est pas disponible pour l’instant.</template>
        <template v-if="!c.photo_url"> Votre photo manque : remettez-la à la scolarité.</template>
      </p>
    </template>
  </div>
</template>

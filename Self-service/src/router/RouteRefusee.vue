<script setup>
// La page du refus (MANDAT-24, E1), sous l'adresse tapée. La garde de profil y mène une route que le profil n'admet pas
// — ou un profil illisible ; l'attrape-tout y mène une adresse inconnue (Q-24-6). Elle dit LEQUEL des cas, en une
// phrase (`routeRefusal`, `routes.js`) : jamais un renvoi muet à l'accueil (le patron d'`AttendancePageGate.vue`).
// Un profil illisible n'est jamais un refus : « Réessayer » relit le profil, puis rejoue l'adresse tapée.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { AlertCircle, Loader2, RefreshCw, SearchX, ShieldX } from 'lucide-vue-next';
import { useProfileStore } from '@/stores/profile';
import { setPageTitle } from '@/composables/usePageTitle';
import { profilIllisible, statutLu } from '@/utils/coquille';
import { matchRoute, routeRefusal } from './routes.js';

const route = useRoute();
const router = useRouter();
const profile = useProfileStore();

// La route que l'adresse tapée demandait (`null` : aucune).
const requested = computed(() => matchRoute(route.path));
// MANDAT-24 (Q-24-16) : pendant la relecture d'un profil illisible, la page garde « profil illisible » et son
// « Réessayer », qui dit « Nouvelle tentative… » et garde le focus (A1). Sans cela, `loading` ôtait le bouton.
const illisible = ref(profile.status === 'error');
watch(() => profile.status, (s) => { illisible.value = profilIllisible(s, illisible.value); });
const refusal = computed(() => routeRefusal(requested.value, { status: statutLu(profile.status, illisible.value), profile: profile.profile }));
const label = computed(() => (refusal.value.kind === 'unknown'
  ? 'Page introuvable'
  : requested.value?.meta?.label || route.meta?.label || 'Page non accessible'));
// Audit G4 (A3) : le titre d'un refus ne nomme pas la page comme si elle s'était ouverte.
const title = computed(() => (['refused', 'reduced'].includes(refusal.value.kind) && label.value !== 'Page non accessible'
  ? `${label.value} — page non accessible`
  : label.value));

// Le titre de la barre du haut nomme la page demandée (P27, `usePageTitle`), pour cette adresse seulement.
watch([() => route.path, label], ([path, t]) => setPageTitle(path, t), { immediate: true });

// Audit G4 (A3) : une navigation dans l'application n'annonce rien d'elle-même ; le titre reçoit le focus au montage.
const titre = ref(null);
onMounted(() => titre.value?.focus());
// Revue (17/12) : la vue du routeur de la coquille n'a pas de clé (`AppShell.vue`, hors du bloc). D'une adresse refusée
// ou inconnue à une autre (précédent, suivant), la page est réutilisée : le titre reprend le focus à chaque adresse.
watch(() => route.fullPath, () => nextTick(() => titre.value?.focus()));

const retrying = ref(false);
const sansReponse = ref('');
const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
  .replace(/^0/, '');

/** Rejoue l'adresse tapée : la garde décide à nouveau, sur le profil relu. */
function replay() {
  return router.replace(route.fullPath);
}

async function retry() {
  if (retrying.value) return;
  retrying.value = true;
  sansReponse.value = '';
  try {
    await profile.fetchProfile();
  } finally {
    retrying.value = false;
  }
  if (profile.status !== 'error') await replay();
  // Audit G4 (A2) : une tentative sans réponse se dit ; le texte de la région change, le lecteur d'écran l'annonce.
  else sansReponse.value = `Nouvelle tentative à ${heure()} : toujours sans réponse.`;
}

// Le profil, lu entre-temps, admet la route (une seconde lecture a abouti) : la page demandée s'ouvre.
watch(() => refusal.value.kind, (kind) => {
  if (kind === 'admitted') replay();
}, { immediate: true });
</script>

<template>
  <section
    class="mx-auto max-w-2xl rounded-md-ln border border-ln-gray-200 bg-white p-6"
    :data-refus="refusal.kind"
  >
    <div class="flex items-start gap-3">
      <span
        class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full"
        :class="refusal.kind === 'unreadable' ? 'bg-ln-error-bg text-ln-error' : 'bg-ln-gray-100 text-ln-gray-600'"
        aria-hidden="true"
      >
        <SearchX v-if="refusal.kind === 'unknown'" class="h-5 w-5" />
        <AlertCircle v-else-if="refusal.kind === 'unreadable'" class="h-5 w-5" />
        <ShieldX v-else-if="refusal.kind === 'refused' || refusal.kind === 'reduced'" class="h-5 w-5" />
        <Loader2 v-else class="h-5 w-5 animate-spin" />
      </span>
      <div class="min-w-0">
        <h1 ref="titre" tabindex="-1" class="text-xl font-bold text-ln-gray-900 focus:outline-none">{{ title }}</h1>
        <!-- Audit G4 (A3) : une région annoncée PERMANENTE — la phrase finale remplace « Lecture de votre profil… » dans
             la même région, que le lecteur d'écran annonce. -->
        <p class="mt-2 text-sm leading-6 text-ln-gray-700" role="status">
          {{ refusal.sentence }}<template v-if="sansReponse && refusal.kind === 'unreadable'"> {{ sansReponse }}</template>
        </p>
      </div>
    </div>

    <div class="mt-5 flex flex-wrap items-center gap-4">
      <button
        v-if="refusal.kind === 'unreadable'"
        type="button"
        class="inline-flex min-h-[44px] items-center gap-2 rounded-md-ln border border-ln-gray-200 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-600"
        :aria-disabled="retrying ? 'true' : 'false'"
        @click="retry"
      >
        <!-- Audit G4 (A1) : `aria-disabled`, jamais `disabled` : le bouton garde le focus pendant la tentative. -->
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': retrying }" aria-hidden="true" />
        {{ retrying ? 'Nouvelle tentative…' : 'Réessayer' }}
      </button>
      <RouterLink
        to="/"
        class="inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-800 underline-offset-2 hover:underline"
      >
        Retour à l’accueil
      </RouterLink>
    </div>
  </section>
</template>

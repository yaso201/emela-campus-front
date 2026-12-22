<script setup>
// La porte d'une page de présences (MANDAT-18, E4). Le routeur la pose devant chaque route qui porte
// `meta.attendancePage` : la page n'est chargée, et ses API appelées, que si le serveur l'ouvre au compte. Sinon :
// la phrase du serveur, et les pages de présences qui restent ouvertes au compte. Jamais un renvoi muet à l'accueil.
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { Lock, ShieldX, RefreshCw } from 'lucide-vue-next';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import AttendancePageLoadError from './AttendancePageLoadError.vue';
import { attendanceAccess, loadAttendanceAccess, openAttendancePages, pageAccess } from './access.js';
import { SESSION_EXPIREE, adresseDeReconnexion, estSessionExpiree, sessionExpireeALaPorte } from './api.js';

const props = defineProps({
  page: { type: String, required: true },
  load: { type: Function, required: true },
});

// Revue H1 (AC-01) : toutes les routes de présences ont ce même composant, et la vue de la coquille n'a pas de clé :
// d'une route de présences à une autre, Vue garde cette instance et ne change que ses propriétés. La page se
// recalcule donc à chaque changement (`load`), et se clé par sa route (`page`) dans le gabarit ; sinon l'ancienne page
// resterait affichée, et une page fermée s'ouvrirait sous l'adresse d'une page ouverte. Une page déjà chargée n'est
// pas redéfinie (`PAGES`).
// Revue AC-21 : pendant son chargement, un squelette ; si son fragment ne se charge pas (le site a été mis à jour
// depuis l'ouverture de l'onglet, le réseau a coupé), une phrase et « Recharger », jamais une page blanche.
const PAGES = new Map();
function pageDe(load) {
  if (!PAGES.has(load)) {
    PAGES.set(load, defineAsyncComponent({
      loader: load,
      loadingComponent: BlockSkeleton,
      errorComponent: AttendancePageLoadError,
      delay: 200,
    }));
  }
  return PAGES.get(load);
}
const Inner = computed(() => pageDe(props.load));
const route = useRoute();

// MANDAT-28 (AC-23) : une API de présences a répondu 401 (la page que la porte ouvre, ou les droits des présences,
// que le routeur attend avant de monter la porte) : la phrase du refus s'accompagne d'un lien vers la connexion, qui
// ramène à cette page.
const signalee = ref(false);
const sessionExpiree = computed(() => sessionExpireeALaPorte(attendanceAccess, signalee.value));
// L'adresse suit la route : la porte reste montée d'une page de présences à l'autre.
const router = useRouter();
const reconnexion = computed(() => adresseDeReconnexion({
  pathname: `${router.options.history.base || ''}${route.fullPath}`,
}));
function surSessionExpiree() {
  signalee.value = true;
}

onMounted(() => {
  window.addEventListener(SESSION_EXPIREE, surSessionExpiree);
  if (attendanceAccess.status === 'idle') loadAttendanceAccess();
});

onBeforeUnmount(() => {
  window.removeEventListener(SESSION_EXPIREE, surSessionExpiree);
});

const acc = computed(() => pageAccess(props.page));
const closed = computed(() => acc.value?.reason === 'closed_until_after_mes1');
const title = computed(() => acc.value?.label || route.meta?.label || 'Présences');
const others = computed(() => openAttendancePages().filter((p) => p.key !== props.page));
</script>

<template>
  <div
    v-if="sessionExpiree"
    class="mb-4 flex flex-col gap-3 rounded-md-ln border border-ln-gray-200 border-l-[3px] border-l-ln-error bg-ln-error-bg p-4 sm:flex-row sm:items-center sm:justify-between"
    role="alert"
    data-gate="session-expiree"
  >
    <p class="text-sm text-ln-gray-900">Votre session a expiré&nbsp;: reconnectez-vous pour continuer.</p>
    <!-- Audit de conception (MANDAT-28) : l'anneau de focus est opaque, sur un offset blanc (le patron d'AlertBlock). -->
    <a
      :href="reconnexion"
      class="inline-flex min-h-[44px] flex-shrink-0 items-center justify-center rounded-md-ln bg-ln-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-ln-blue-900 focus:outline-none focus:ring-2 focus:ring-ln-blue-800 focus:ring-offset-2 focus:ring-offset-white"
    >
      Se reconnecter
    </a>
  </div>

  <div v-if="attendanceAccess.status === 'loading' || attendanceAccess.status === 'idle'" class="space-y-4">
    <BlockSkeleton :lines="4" />
  </div>

  <section
    v-else-if="attendanceAccess.status === 'error'"
    class="rounded-md-ln border border-ln-gray-200 bg-white p-6"
    data-gate="erreur"
  >
    <h1 class="text-xl font-bold text-ln-gray-900">{{ title }}</h1>
    <!-- La phrase du 401 est déjà celle du bandeau ; toute autre raison (le réseau, le serveur) se lit ici. -->
    <p v-if="!estSessionExpiree(attendanceAccess.error)" class="mt-3 text-sm text-ln-gray-700">{{ attendanceAccess.error }}</p>
    <button
      type="button"
      class="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md-ln border border-ln-gray-200 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-600"
      @click="loadAttendanceAccess({ force: true })"
    >
      <RefreshCw class="h-4 w-4" /> Réessayer
    </button>
  </section>

  <component :is="Inner" v-else-if="acc && acc.open" :key="page" />

  <section v-else class="mx-auto max-w-2xl rounded-md-ln border border-ln-gray-200 bg-white p-6" :data-gate="closed ? 'fermee' : 'refusee'">
    <div class="flex items-start gap-3">
      <span
        class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full"
        :class="closed ? 'bg-ln-blue-100 text-ln-blue-700' : 'bg-ln-gray-100 text-ln-gray-600'"
        aria-hidden="true"
      >
        <Lock v-if="closed" class="h-5 w-5" />
        <ShieldX v-else class="h-5 w-5" />
      </span>
      <div class="min-w-0">
        <h1 class="text-xl font-bold text-ln-gray-900">{{ title }}</h1>
        <p class="mt-2 text-sm leading-6 text-ln-gray-700">
          {{ acc?.message || 'Cette page n’est pas ouverte à votre compte.' }}
        </p>
      </div>
    </div>

    <div v-if="others.length" class="mt-5 border-t border-ln-gray-100 pt-4">
      <p class="text-xs font-semibold uppercase text-ln-gray-500">Ouvertes à votre compte</p>
      <ul class="mt-2 flex flex-wrap gap-2">
        <li v-for="p in others" :key="p.key">
          <RouterLink
            :to="p.path"
            class="inline-flex min-h-[44px] items-center rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm font-semibold text-ln-blue-800 hover:border-ln-blue-600"
          >
            {{ p.label }}
          </RouterLink>
        </li>
      </ul>
    </div>

    <RouterLink
      to="/"
      class="mt-5 inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-800 underline-offset-2 hover:underline"
    >
      Retour à l’accueil
    </RouterLink>
  </section>
</template>

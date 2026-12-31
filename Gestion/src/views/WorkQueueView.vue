<template>
  <div>
    <header class="mb-5 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">À traiter</p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Ce qui attend un geste de vous</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-for="f in filters" :key="f.key" type="button"
                class="inline-flex h-[30px] items-center gap-1.5 rounded-sm-ln border px-3 text-caption font-medium"
                :class="f.key === domain ? 'border-ln-blue-900 bg-ln-blue-900 font-semibold text-white' : 'border-ln-gray-300 text-ln-gray-700'"
                @click="setDomain(f.key)">
          {{ f.label }} <span class="tabular opacity-70">{{ f.count }}</span>
        </button>
      </div>
    </header>

    <div class="grid items-start gap-5 lg:grid-cols-[368px_1fr]">
      <WorkQueue title="À traiter" :items="affiches" :selected-id="selectedId" :total="affiches.length"
                 :state="state === 'denied' ? 'loading' : state"
                 :expected-count="expected"
                 :state-title="state === 'error' ? 'Lecture impossible' : 'Rien ne vous attend'"
                 :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun acte ne vous attend. Ce n’est pas un écran vide : c’est une file vide.'"
                 @select="select" @retry="reload" />

      <section v-if="selected" class="overflow-hidden rounded-md-ln border border-ln-gray-200">
        <header class="flex items-start gap-4 border-b border-ln-gray-200 px-5 py-4">
          <div>
            <h2 class="text-h3 text-ln-gray-900">{{ selected.title }}</h2>
            <p class="mt-0.5 text-caption text-ln-gray-500">{{ selected.subtitle }}</p>
          </div>
          <StatusPill class="ml-auto" :status="selected.status" :label="selected.statusLabel" />
        </header>
        <div class="px-5 py-4">
          <p class="text-body-sm leading-relaxed text-ln-gray-700">
            <b>{{ domainLabel(selected.domain) }}</b> — « À traiter » n’agit sur rien : l’acte se joue dans son écran.
          </p>
          <p v-if="selected.due" class="mt-2 text-caption" :class="selected.overdue ? 'font-semibold text-ln-error' : 'text-ln-gray-500'">
            En attente, {{ selected.due }}.
          </p>
          <div class="mt-4 flex gap-2">
            <button v-if="cible(selected)" type="button" class="ln-btn-primary" @click="openDomain(selected)">Ouvrir dans « {{ cible(selected).label }} »</button>
            <p v-else class="text-caption text-ln-gray-500">L’écran qui traite cet acte n’est pas ouvert à votre rôle.</p>
          </div>
        </div>
      </section>

      <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez un objet</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">
          La file énumère ; elle ne décide pas. Un objet ouvert reste dans la file jusqu'à ce que
          son geste soit posé.
        </p>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 1 · « À traiter » — la file multi-domaines du lot 1.
 * Elle n'agit sur rien : elle oriente vers l'écran qui agit. C'est le seul
 * endroit du châssis où plusieurs domaines coexistent.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { WorkQueue, StatusPill } from '../components/index.js';
import { useResource } from '../composables/useResource.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { FILE_DOMAINES, listWorkQueue } from '../api/queues.js';
import { useSession } from '../composables/useSession.js';
import { NAV_ITEMS } from '../nav.js';

const router = useRouter();
const { can } = useSession();
const { params } = useAcademicContext();
const { state, data, expected, load } = useResource(listWorkQueue);

const domain = ref('all');
const selectedId = ref(null);

const items = computed(() => data.value?.items || []);
// La file est lue entière ; le filtre trie à l'écran : les autres domaines gardent leur compte.
const affiches = computed(() => items.value.filter((i) => domain.value === 'all' || i.domain === domain.value));
const selected = computed(() => items.value.find((i) => i.id === selectedId.value) || null);
const subtitle = computed(() =>
  state.value === 'ready'
    ? items.value.length + ' objet' + (items.value.length > 1 ? 's' : '') + ' · toutes vos files réunies'
    : { empty: 'Aucun objet · toutes vos files réunies', error: 'Lecture impossible' }[state.value] || 'Chargement de vos files');

function domainLabel(key) { return FILE_DOMAINES[key]?.label || key; }

const filters = computed(() => {
  const counts = items.value.reduce((acc, i) => ({ ...acc, [i.domain]: (acc[i.domain] || 0) + 1 }), {});
  return [{ key: 'all', label: 'Tous', count: items.value.length },
    ...Object.keys(FILE_DOMAINES).filter((k) => counts[k]).map((k) => ({ key: k, label: domainLabel(k), count: counts[k] }))];
});

function setDomain(key) { domain.value = key; selectedId.value = null; }
function select(id) { selectedId.value = id; }
function reload() { load({}); }

/** Aucune route en dur : on relit la navigation déclarée — et le droit de l'ouvrir. */
function cible(item) {
  const n = NAV_ITEMS.find((x) => x.key === FILE_DOMAINES[item.domain]?.ecran);
  return n && (!n.need || can(n.need) || (!!n.ouNeed && can(n.ouNeed))) ? n : null;
}
function openDomain(item) {
  const { query } = FILE_DOMAINES[item.domain];
  router.push({ path: cible(item).path, query: query ? { [query]: item.name } : {} });
}

onMounted(reload);
watch(params, reload);
</script>

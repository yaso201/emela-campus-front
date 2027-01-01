<template>
  <!-- S1 — MANDAT-39 : les écrans du socle sous une seule entrée de barre (patron de StructureTabs). Les onglets sont
       des liens de route. -->
  <nav aria-label="Établissement" class="mb-4 flex gap-1 overflow-x-auto border-b border-ln-gray-200">
    <router-link v-for="t in TABS" :key="t.name" :to="{ name: t.name }"
                 class="-mb-px inline-flex h-[34px] items-center whitespace-nowrap border-b-2 px-3 text-body-sm font-semibold"
                 :class="current === t.name ? 'border-ln-blue-800 text-ln-blue-900' : 'border-transparent text-ln-gray-500 hover:text-ln-gray-900'"
                 :aria-current="current === t.name ? 'page' : undefined">
      {{ t.label }}
    </router-link>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const TABS = [
  { name: 'socle-salles', label: 'Salles' },
  { name: 'socle-departements', label: 'Départements' },
  { name: 'socle-enseignants', label: 'Enseignants' },
  { name: 'socle-etablissement', label: 'Établissement' },
  { name: 'socle-notifications', label: 'Notifications' },
];
const route = useRoute();
const current = computed(() => String(route.name || ''));
</script>

<script setup>
// S2 — MANDAT-42, lot 3 (DEC-390, V6) — ce qui s'est passé sur un partage, du plus récent au plus ancien.
defineProps({ lignes: { type: Array, default: () => [] } });
const quand = (d) => new Date(String(d).replace(' ', 'T')).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <details class="text-sm">
    <summary class="flex min-h-[44px] cursor-pointer items-center font-medium text-ln-blue-800">Journal ({{ lignes.length }})</summary>
    <ol class="space-y-1 border-l-2 border-ln-gray-200 pl-3 text-ln-gray-700">
      <li v-for="(l, i) in lignes" :key="i">{{ quand(l.creation) }} · {{ l.evenement }}<template v-if="l.acteur !== 'Le titulaire'"> · {{ l.acteur }}</template></li>
    </ol>
  </details>
</template>

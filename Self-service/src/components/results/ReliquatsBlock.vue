<script setup>
// MANDAT-16 (E-E1, E4 f ; maquette validée, VERDICT-MANDAT-16-PC1C) — « Ce qu'il vous reste à valider » : les
// reliquats OUVERTS de l'étudiant, lus au serveur (`ue_debt.get_my_debts`, le sien seul, résolu par son compte).
// Rien n'est calculé à l'écran : l'échéance, les jours qui restent, ce qui arrive au terme et le libellé de la voie
// sont rendus par le serveur. Sans reliquat ouvert, le bloc ne s'affiche pas.
import { computed } from 'vue';
import { useFrappeCall } from '@/composables/useFrappeCall';

const resource = useFrappeCall('portal_app.api.academic.ue_debt.get_my_debts');
const items = computed(() => resource.data?.items || []);

const fr = (iso) => new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
</script>

<template>
  <section v-if="items.length" class="rounded-lg border border-ln-warning/40 bg-ln-warning-bg/40 p-4 md:p-5"
           aria-labelledby="reliquats-titre">
    <h2 id="reliquats-titre" class="text-base font-semibold text-ln-gray-900">Ce qu’il vous reste à valider</h2>
    <p class="mt-1 text-sm text-ln-gray-600">Le jury de {{ items[0].academic_year }} vous a fait passer en gardant
      {{ items.length > 1 ? 'des UE' : 'une UE' }} à valider. Voici, pour chacune, comment et pour quand.</p>
    <ul class="mt-3 space-y-3">
      <li v-for="d in items" :key="d.name" class="rounded-md border border-ln-gray-200 bg-white p-3">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-semibold text-ln-gray-900">{{ d.ue_label }} <span class="font-normal text-ln-gray-500">· {{ d.ects_credits }} crédits</span></p>
          <span class="rounded px-2 py-0.5 text-xs font-semibold"
                :class="d.status === 'Résultat saisi' ? 'bg-ln-blue-50 text-ln-blue-700' : 'bg-ln-warning-bg text-ln-warning'">
            {{ d.status_label }}</span>
        </div>
        <p class="mt-1 text-sm text-ln-gray-700">{{ d.route_label }}</p>
        <p v-if="d.condition_text" class="mt-0.5 text-sm text-ln-gray-700">{{ d.condition_text }}</p>
        <p class="mt-1 text-sm" :class="d.days_left !== null && d.days_left <= 30 ? 'font-semibold text-ln-warning' : 'text-ln-gray-600'">
          Avant le {{ fr(d.deadline) }}<template v-if="d.days_left !== null"> — dans {{ d.days_left }} jour{{ d.days_left > 1 ? 's' : '' }}</template>.
        </p>
        <p class="mt-0.5 text-xs text-ln-gray-500">{{ d.at_term }}</p>
      </li>
    </ul>
    <p class="mt-3 text-xs text-ln-gray-500">Une question ? La scolarité vous répond par « Contacter un service ».</p>
  </section>
</template>

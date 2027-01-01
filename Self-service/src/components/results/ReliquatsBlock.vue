<script setup>
// MANDAT-16 (E-E1, E4 f ; maquette validée, VERDICT-MANDAT-16-PC1C) — « Ce qu'il vous reste à valider » : les
// reliquats OUVERTS de l'étudiant, lus au serveur (`ue_debt.get_my_debts`, le sien seul, résolu par son compte).
// Rien n'est calculé à l'écran : l'échéance, les jours qui restent, ce qui arrive au terme et le libellé de la voie
// sont rendus par le serveur. Sans reliquat ouvert, le bloc ne s'affiche pas.
//
// Revue du lot 7 : la phrase d'en-tête nomme TOUTES les années des reliquats (elle ne nommait que la première) ;
// « dans 0 jour » devient « c'est aujourd'hui » ; une échéance absente ne s'écrit pas « Invalid Date » ; une lecture
// refusée ou en échec se DIT (avant, le bloc disparaissait : l'étudiant croyait n'avoir rien à valider).
//
// Audit de conception (lot 7) : l'échec se dit par `BlockError` (role="alert", le bouton du système) ; une échéance
// passée se dit « échéance passée le … », jamais « Avant le … » (le serveur rend `deadline_passed`).
import { computed } from 'vue';
import { useFrappeCall } from '@/composables/useFrappeCall';
import BlockError from '@/components/ui/BlockError.vue';
import { credits } from '@/components/results/credits.js';

const resource = useFrappeCall('portal_app.api.academic.ue_debt.get_my_debts');
const items = computed(() => resource.data?.items || []);
const echec = computed(() => !resource.loading && resource.error && resource.error.category !== 'auth');

const annees = computed(() => [...new Set(items.value.map((d) => d.academic_year).filter(Boolean))]);
const jurys = computed(() => {
  const a = annees.value;
  if (a.length <= 1) return `Le jury de ${a[0] || 'votre année'} vous a fait passer`;
  return `Les jurys de ${a.slice(0, -1).join(', ')} et ${a[a.length - 1]} vous ont fait passer`;
});

const fr = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : null);
// MANDAT-24 (E7, Q-24-1 bis, MOA 17/12 17 h 55) : le jour J, « Jusqu'au … inclus — c'est le dernier jour. ».
const reste = (n) => (n === 0 ? 'c’est le dernier jour' : `dans ${n} jour${n > 1 ? 's' : ''}`);
</script>

<template>
  <BlockError v-if="echec" title="Ce qu’il vous reste à valider ne se lit pas"
              message="Vos UE à valider après le jury n’ont pas pu être lues. Rien n’a changé de votre côté."
              :retry="() => resource.reload()" />
  <section v-else-if="items.length" class="rounded-lg border border-ln-warning/40 bg-ln-warning-bg/40 p-4 md:p-5"
           aria-labelledby="reliquats-titre">
    <h2 id="reliquats-titre" class="text-base font-semibold text-ln-gray-900">Ce qu’il vous reste à valider</h2>
    <p class="mt-1 text-sm text-ln-gray-600">{{ jurys }} en gardant
      {{ items.length > 1 ? 'des UE' : 'une UE' }} à valider. Voici, pour chacune, comment et pour quand.</p>
    <ul class="mt-3 space-y-3">
      <li v-for="d in items" :key="d.name" class="rounded-md border border-ln-gray-200 bg-white p-3">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-semibold text-ln-gray-900">{{ d.ue_label }} <span class="font-normal text-ln-gray-500">· {{ credits(d.ects_credits) }} crédits<template v-if="annees.length > 1"> · {{ d.academic_year }}</template></span></p>
          <span class="rounded px-2 py-0.5 text-xs font-semibold"
                :class="d.status === 'Résultat saisi' ? 'bg-ln-blue-50 text-ln-blue-700' : 'bg-ln-warning-bg text-ln-warning'">
            {{ d.status_label }}</span>
        </div>
        <p class="mt-1 text-sm text-ln-gray-700">{{ d.route_label }}</p>
        <p v-if="d.condition_text" class="mt-0.5 text-sm text-ln-gray-700">{{ d.condition_text }}</p>
        <!-- Revue de 6dafa85 : un résultat déjà reçu n'est pas « en retard » — l'échéance se dit, sans alerte. -->
        <p v-if="fr(d.deadline) && d.status === 'Résultat saisi'" class="mt-1 text-sm text-ln-gray-600">
          Échéance du {{ fr(d.deadline) }}.
        </p>
        <p v-else-if="fr(d.deadline) && d.deadline_passed" class="mt-1 text-sm font-semibold text-ln-warning">
          Échéance passée le {{ fr(d.deadline) }}.
        </p>
        <!-- MANDAT-24 (E7, Q-24-1) : le jour de l'échéance est dans le délai — « Jusqu'au … inclus ». -->
        <p v-else-if="fr(d.deadline)" class="mt-1 text-sm" :class="d.days_left !== null && d.days_left <= 30 ? 'font-semibold text-ln-warning' : 'text-ln-gray-600'">
          Jusqu’au {{ fr(d.deadline) }} inclus<template v-if="d.days_left !== null && d.days_left >= 0"> — {{ reste(d.days_left) }}</template>.
        </p>
        <p class="mt-0.5 text-xs text-ln-gray-500">{{ d.at_term }}</p>
      </li>
    </ul>
    <p class="mt-3 text-xs text-ln-gray-500">Une question ? La scolarité vous répond par « Contacter un service ».</p>
  </section>
</template>

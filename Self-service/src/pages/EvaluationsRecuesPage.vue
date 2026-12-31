<script setup>
// S1 — MANDAT-39, lot 20 (T4-41) : l'enseignant lit les résultats publiés de ses évaluations. Lecture seule.
import { computed } from 'vue';
import Card from '@/components/ui/Card.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import { useFrappeCall } from '@/composables/useFrappeCall';
import { lireEvaluations } from '@/components/results/evaluationsRecues.js';

const resultats = useFrappeCall('teaching_eval.eval_core.api.results.get_instructor_results');
const campagnes = computed(() => lireEvaluations(resultats.data));
const pluriel = (n) => `${n} réponse${n > 1 ? 's' : ''}`;
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-ln-gray-900">Mes évaluations</h1>
      <p class="text-sm text-ln-gray-600 mt-1">
        Ce que les étudiants ont répondu sur votre enseignement. Les résultats paraissent à la clôture, à partir de cinq
        réponses, et ne disent jamais qui a répondu.
      </p>
    </div>

    <div v-if="resultats.loading || (!resultats.data && !resultats.error)" class="space-y-4" aria-busy="true">
      <BlockSkeleton v-for="i in 2" :key="i" :lines="4" />
    </div>

    <BlockError
      v-else-if="resultats.error"
      title="Vos évaluations n’ont pas pu être lues"
      :message="resultats.error.message"
      :retry="resultats.reload"
    />

    <Card v-else-if="!campagnes.length">
      <EmptyState
        icon="BarChart3"
        label="Aucun résultat publié"
        description="Vos résultats s’affichent ici quand une évaluation est close et compte au moins cinq réponses."
      />
    </Card>

    <template v-else>
      <Card v-for="c in campagnes" :key="c.cle">
        <h2 class="text-lg font-semibold text-ln-gray-900">{{ c.module }}</h2>
        <p class="text-sm text-ln-gray-600 mt-1">
          <template v-if="c.groupe">{{ c.groupe }} · </template><template v-if="c.moment">{{ c.moment }} · </template>{{ pluriel(c.reponses) }}<template v-if="c.jusquau"> · close le {{ c.jusquau }}</template>
        </p>
        <p v-if="c.avertissement" class="mt-3 text-sm text-ln-gray-900 bg-ln-warning-bg rounded-md-ln px-3 py-2">{{ c.avertissement }}</p>

        <ul class="mt-4 divide-y divide-ln-gray-200">
          <li v-for="q in c.questions" :key="q.cle" class="py-4">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 class="text-sm font-medium text-ln-gray-900 min-w-0 flex-1 basis-60">{{ q.intitule }}</h3>
              <span v-if="q.moyenne" class="text-sm font-semibold text-ln-gray-900 tabular-nums">Moyenne {{ q.moyenne }}</span>
            </div>
            <p class="text-xs text-ln-gray-600 mt-0.5">
              {{ q.theme }}<template v-if="q.plusieurs"><template v-if="q.theme"> · </template>plusieurs choix possibles</template>
            </p>
            <dl class="mt-2 space-y-1">
              <div v-for="p in q.parts" :key="p.libelle" class="flex items-center gap-3 text-xs">
                <dt class="text-ln-gray-700" :class="q.moyenne ? 'w-6 text-right tabular-nums' : 'w-40 break-words'">{{ p.libelle }}</dt>
                <dd class="flex flex-1 items-center gap-2 min-w-0">
                  <span class="flex-1 h-2 rounded bg-ln-gray-100" aria-hidden="true">
                    <span class="block h-2 rounded bg-ln-blue-600" :style="{ width: `${p.largeur}%` }" />
                  </span>
                  <span class="w-24 text-ln-gray-700 tabular-nums">{{ pluriel(p.nombre) }}</span>
                </dd>
              </div>
            </dl>
          </li>
        </ul>
      </Card>
    </template>
  </div>
</template>

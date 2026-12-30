<template>
  <!-- S1 — MANDAT-39, lot 18 (T4-01) : ce que chaque rôle ouvre à une personne. Lecture seule ; toutes les phrases viennent du
       serveur (`get_user_roles_detail`). -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="'Ce que ses rôles ouvrent — ' + personne.name">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ personne.name }}</h3>
        <p class="mt-1 text-body-sm text-ln-gray-600">{{ personne.email }}</p>
      </header>
      <div class="max-h-[60vh] overflow-y-auto p-5 text-body-sm text-ln-gray-900">
        <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="52"
                    title="Le détail ne se lit pas" :message="error?.message || 'La lecture a échoué.'" @retry="relire" />
        <template v-else>
          <StateBanner v-for="a in data.anomalies" :key="a.type + a.message" variant="error" lead="Anomalie." :text="a.message" />
          <StateBanner v-for="w in avertissements" :key="w.code" variant="warning" lead="À savoir." :text="w.message" />
          <ul class="divide-y divide-ln-gray-100">
            <li v-for="r in data.roles" :key="r.role" class="py-3">
              <p class="font-semibold">{{ r.role }}<span v-if="r.decision_bearer" class="ml-2 rounded-sm-ln bg-ln-blue-50 px-1.5 py-0.5 text-micro font-semibold text-ln-blue-900">décide</span></p>
              <p class="mt-1 leading-normal text-ln-gray-700">{{ r.opens }}</p>
            </li>
          </ul>
          <p v-if="!data.roles.length" class="text-ln-gray-700">Aucun rôle de gestion.</p>
          <p class="mt-3 border-t border-ln-gray-200 pt-3"><b class="font-semibold">Portée :</b> {{ portee(data.scope_report) }}</p>
          <p v-if="data.other_roles.length" class="mt-2 text-caption text-ln-gray-600">Rôles hors du catalogue, posés ailleurs : {{ data.other_roles.join(', ') }}.</p>
        </template>
      </div>
      <footer class="flex justify-end border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" @click="emit('cancel')">Fermer</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { portee, sansDoublon } from './portee.js';
import { useResource } from '../../composables/useResource.js';
import { getRoleGrant } from '../../api/roles.js';

const props = defineProps({ personne: { type: Object, required: true } }); // une ligne de `listRoleGrants`
const emit = defineEmits(['cancel']);
const { state, data, error, load } = useResource(getRoleGrant, { isEmpty: (d) => !d });
const avertissements = computed(() => sansDoublon(data.value));
const relire = () => load(props.personne.person);
onMounted(relire);
</script>

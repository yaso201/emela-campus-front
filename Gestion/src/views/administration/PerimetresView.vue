<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Présences · <b class="font-semibold text-ln-gray-900">Groupes suivis</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Groupes suivis par responsable</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Un responsable de programme ne voit que les présences des groupes déclarés ici. Sans aucun groupe, la page « Présences » lui est refusée.</p>
      <p class="mt-1 text-body-sm text-ln-gray-500" role="status">{{ state === 'ready' ? bilan(data) : '' }}</p>
    </header>

    <div role="status" aria-live="polite"><StateBanner v-if="fait" class="mb-4" variant="success" lead="Enregistré." :text="fait" /></div>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="56"
                :title="state === 'empty' ? 'Aucun responsable de programme' : 'Les groupes suivis ne se lisent pas'"
                :message="state === 'empty' ? 'Aucun compte ouvert ne porte ce rôle. L’administration des accès le donne dans « Rôles ».' : (error?.message || 'La lecture a échoué.')" @retry="load" />
    <div v-else class="overflow-x-auto rounded-md-ln border border-ln-gray-200">
      <table class="w-full border-collapse text-body-sm">
        <caption class="sr-only">Les responsables de programme et leurs groupes</caption>
        <thead><tr>
          <th v-for="t in ['Responsable', 'État', 'Groupes']" :key="t" scope="col" :class="headTh" class="!text-left">{{ t }}</th>
          <th scope="col" :class="headTh"><span class="sr-only">Action</span></th>
        </tr></thead>
        <tbody>
          <tr v-for="m in data.managers" :key="m.user">
            <td :class="bodyTd" class="!h-auto !py-3 !text-left"><b class="font-semibold text-ln-gray-900">{{ m.full_name }}</b><span class="block text-caption text-ln-gray-600">{{ m.user }}</span></td>
            <td :class="bodyTd" class="!h-auto !py-3 !text-left"><StatusPill v-bind="etatDe(m)" /></td>
            <td :class="bodyTd" class="!h-auto !whitespace-normal !py-3 !text-left">
              <ul v-if="m.groups.length"><li v-for="g in m.groups" :key="g.name">{{ g.label }} <span class="text-caption text-ln-gray-600">· {{ groupeLu(g) }}{{ g.disabled ? ' · groupe fermé' : '' }}</span></li></ul>
              <span v-else class="text-ln-gray-600">—</span>
            </td>
            <td :class="bodyTd" class="!h-auto !py-3 !text-right"><button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Modifier… les groupes de ' + m.full_name" @click="ouvrir(m)">Modifier…</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <PerimetreForm v-if="choix" :key="choix.user" :responsable="choix" :ouverts="data.groups" :error="formError" :busy="busy" @cancel="choix = null" @submit="enregistrer" />
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 24 : déclarer les groupes d'un responsable de programme (`create:attendance_scope`, Education Manager : le droit du
 *  Desk). L'acte n'envoie que ce qui change ; la liste est relue ensuite. */
import { onMounted, ref } from 'vue';
import { StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import PerimetreForm from './PerimetreForm.vue';
import { bilan, etatDe, groupeLu, phraseFait } from './perimetres.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listAttendanceScopes, updateAttendanceScope } from '../../api/socle.js';

const { state, data, error, load } = useResource(listAttendanceScopes, { isEmpty: (d) => !d?.managers?.length });
const { busy, jouer } = useActe();
const choix = ref(null);
const formError = ref('');
const fait = ref('');

function ouvrir(m) { formError.value = ''; fait.value = ''; choix.value = m; }
async function enregistrer({ add, remove }) {
  formError.value = '';
  const { user } = choix.value;
  try {
    await jouer(async () => {
      const rendu = await updateAttendanceScope({ program_manager: user, add, remove });
      choix.value = null;
      fait.value = phraseFait(rendu);
    }, () => load());
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
onMounted(load);
</script>

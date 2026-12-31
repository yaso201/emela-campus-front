<template>
  <div>
    <SocleTabs />
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Établissement · <b class="font-semibold text-ln-gray-900">Notifications</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Notifications</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500" role="status">{{ rappels ? 'Ce que le système envoie de lui-même, la nuit.' : sousTitre(state === 'ready' || state === 'empty' ? lignes.length : null) }}</p>
    </header>

    <!-- S2 — MANDAT-41 (Q-41-14) : deux tâches de nuit écrivent à des étudiants sans qu'aucun écran le montre. -->
    <div class="mb-4 inline-flex rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Notifications à afficher">
      <button v-for="o in ONGLETS" :key="o.label" type="button" class="h-10 px-4 text-body-sm font-semibold"
              :class="rappels === o.rappels ? 'bg-ln-blue-900 text-white' : 'text-ln-gray-700'" :aria-pressed="rappels === o.rappels" @click="rappels = o.rappels">{{ o.label }}</button>
    </div>
    <RappelsEnvoyes v-if="rappels" />
    <template v-else>

    <div ref="message" role="status" aria-live="polite" class="scroll-mt-28">
      <StateBanner v-if="dit" :variant="dit.ok ? 'success' : 'warning'" :lead="dit.ok ? 'Fait.' : 'À reprendre.'" :text="dit.text" />
    </div>
    <StateBanner v-if="refus" variant="error" lead="Renvoi refusé." :text="refus" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="64" :state-title="state === 'error' ? 'Le journal ne se lit pas' : 'Aucun échec'"
                :state-message="state === 'error' ? (error?.message || 'La lecture a échoué.') : 'Toutes les notifications sont parties.'"
                :skeleton-widths="[260, 320, 150, 110]" @retry="relire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Échec</th>
          <th :class="headTh" class="!text-left">Raison technique</th>
          <th :class="headTh" class="!text-left">Quand</th>
          <th :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="l in lignes" :key="l.name">
          <td :class="bodyTd" class="!h-16 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ genre(l) }}</b>
            <span class="block text-caption text-ln-gray-600">{{ l.name }}{{ l.attempt_count > 1 ? ' · ' + l.attempt_count + ' essais' : '' }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left"><span class="line-clamp-2 max-w-[420px] break-words text-caption text-ln-gray-700" :title="l.error_message">{{ l.error_message || '—' }}</span></td>
          <td :class="bodyTd" class="!h-16 !text-left">{{ momentLu(l.timestamp) }}</td>
          <td :class="bodyTd" class="!h-16 !text-right">
            <button v-if="renvoyable(l)" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Renvoyer la notification ' + l.name" @click="renvoyer(l)">Renvoyer</button>
            <span v-else class="text-caption text-ln-gray-600">à refaire depuis l’acte</span>
          </td>
        </tr>
      </template>
    </DenseTable>
    </template>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, lot 17 : reprendre un courriel ou un SMS qui n'est pas parti. `write:charpente` (GA) est la garde de
 *  `notifications_admin`, le System Manager soustrait comme partout. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, headTh, bodyTd } from '../../components/index.js';
import RappelsEnvoyes from './RappelsEnvoyes.vue';
import SocleTabs from './SocleTabs.vue';
import { PLAFOND, genre, issue, momentLu, renvoyable, sousTitre } from './notification.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listFailedNotifications, replayNotification } from '../../api/socle.js';

const { state, data, error, load } = useResource(listFailedNotifications, { isEmpty: (d) => !d?.length });
const { busy, jouer } = useActe();
const ONGLETS = [{ rappels: false, label: 'En échec' }, { rappels: true, label: 'Rappels envoyés' }];
const rappels = ref(false);
const dit = ref(null);
const refus = ref('');
const message = ref(null);
const lignes = computed(() => data.value || []);
const relire = () => load(PLAFOND);

async function renvoyer(l) {
  dit.value = null; refus.value = '';
  try {
    await jouer(async () => { dit.value = issue(await replayNotification(l.name)); }, relire);
  } catch (e) { refus.value = e.message || 'Refusé.'; }
  await nextTick();
  message.value?.scrollIntoView?.({ block: 'nearest' });
}
onMounted(relire);
</script>

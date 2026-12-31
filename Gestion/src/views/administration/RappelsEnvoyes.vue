<template>
  <div>
    <form class="mb-4 flex flex-wrap items-end gap-3" role="search" @submit.prevent="relire">
      <div class="w-full max-w-sm">
        <label for="rappels-recherche" class="text-body-sm font-semibold text-ln-gray-900">Étudiant</label>
        <input id="rappels-recherche" v-model="texte" type="search" autocomplete="off" placeholder="Nom ou matricule"
               class="mt-1 h-9 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" @search="relire" />
      </div>
      <button type="submit" class="ln-btn-secondary">Chercher</button>
    </form>
    <StateBanner v-if="data?.truncated && state === 'ready'" variant="info" lead="Les 200 plus récents." text="Cherchez un étudiant pour lire tous les siens." />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="64"
                :state-title="state === 'error' ? 'Les rappels ne se lisent pas' : cherche ? 'Aucun rappel pour « ' + cherche + ' »' : 'Aucun rappel envoyé'"
                :state-message="state === 'error' ? (error?.message || 'La lecture a échoué.') : cherche ? 'Aucun rappel ne lui a été envoyé, ou ce nom n’existe pas.' : 'Ils partent la nuit, à l’approche d’une échéance.'"
                :skeleton-widths="[220, 280, 200, 110]" @retry="relire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Étudiant</th>
          <th :class="headTh" class="!text-left">Rappel</th>
          <th :class="headTh" class="!text-left">Le</th>
          <th :class="headTh" class="!text-left">Issue</th>
        </tr>
      </template>
      <template #body>
        <tr v-for="r in lignes" :key="r.name">
          <td :class="bodyTd" class="!h-16 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ r.student_name || '—' }}</b>
            <span class="block text-caption text-ln-gray-600">{{ r.student }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !text-left">{{ r.dit.objet }}<span class="block text-caption text-ln-gray-600">{{ r.dit.quand }}</span></td>
          <td :class="bodyTd" class="!h-16 !text-left">{{ jour(r.sent_on) }}</td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left"><StatusPill :status="r.dit.parti ? 'valide' : 'brouillon'" :label="r.dit.issue" /></td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41 (Q-41-14, R-C3) : « ai-je été prévenu ? ». Les rappels que deux tâches de nuit envoient seules ; lecture seule. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import { useResource } from '../../composables/useResource.js';
import { listSentReminders } from '../../api/socle.js';
import { rappel } from './notification.js';

const { state, data, error, load } = useResource(listSentReminders, { isEmpty: (d) => !d?.items?.length });
const texte = ref('');
const cherche = ref('');
const lignes = computed(() => (data.value?.items || []).map((r) => ({ ...r, dit: rappel(r) })));
const jour = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
function relire() { cherche.value = texte.value.trim(); return load(cherche.value); }
onMounted(relire);
</script>

<template>
  <div>
    <SocleTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Établissement · <b class="font-semibold text-ln-gray-900">Salles</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Salles</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <button v-if="can('write:charpente')" type="button" class="ln-btn-primary" @click="open('create')">+ Créer une salle</button>
    </header>

    <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />

    <CharpenteForm v-if="form" :key="form" name="salle"
                   :title="editing ? 'Modifier — ' + editing.room_name : 'Créer une salle'"
                   :fields="fields" :confirm-label="editing ? 'Enregistrer' : 'Créer la salle'"
                   :refusal-lead="editing ? 'Modification refusée.' : 'Création refusée.'"
                   :error="formError" :busy="busy"
                   footnote="La salle est proposée au planning et aux examens dès son enregistrement."
                   @cancel="close" @submit="submit" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="44" :state-title="state === 'error' ? 'Lecture impossible' : 'Aucune salle'"
                :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Le planning et les examens ne proposent que les salles créées ici.'"
                :skeleton-widths="[220, 120, 160, 90, 90]" @retry="load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Salle</th>
          <th :class="headTh" class="!text-left">Numéro</th>
          <th :class="headTh" class="!text-left">Site</th>
          <th :class="headTh" class="!text-right">Capacité</th>
          <th v-if="can('write:charpente')" :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="r in items" :key="r.name">
          <td :class="bodyTd" class="!h-11 !text-left font-semibold">{{ r.room_name }}</td>
          <td :class="bodyTd" class="!h-11 !text-left">{{ r.room_number || '—' }}</td>
          <td :class="bodyTd" class="!h-11 !text-left">{{ r.site_name || '—' }}</td>
          <td :class="bodyTd" class="!h-11 !text-right">{{ r.seating_capacity ? r.seating_capacity + ' places' : 'non renseignée' }}</td>
          <td v-if="can('write:charpente')" :class="bodyTd" class="!h-11 !text-right">
            <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Modifier ' + r.room_name" @click="open('edit', r)">Modifier…</button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, A-4 : les salles. Lecture et écriture : la scolarité (GA), sous `write:charpente`. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, headTh, bodyTd } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import SocleTabs from './SocleTabs.vue';
import { modifications } from './modifications.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listRooms, createRoom, updateRoom } from '../../api/socle.js';

const { can } = useSession();
const { state, data, load } = useResource(listRooms);
const { busy, jouer } = useActe();
const form = ref('');
const editing = ref(null);
const formError = ref('');
const done = ref('');

const items = computed(() => data.value?.items || []);
const subtitle = computed(() => {
  if (state.value !== 'ready') return 'Les salles proposées au planning et aux examens.';
  const n = items.value.length;
  const places = items.value.reduce((s, r) => s + (r.seating_capacity || 0), 0);
  return n + (n > 1 ? ' salles' : ' salle') + ' · ' + places + ' places au total';
});

/** Les sites ouverts, et celui de la salle s'il a fermé depuis : le formulaire ne doit pas le montrer vide. */
const sites = computed(() => {
  const ouverts = (data.value?.sites || []).map((s) => ({ value: s.name, label: s.site }));
  const sien = editing.value?.site;
  if (sien && !ouverts.some((o) => o.value === sien)) ouverts.push({ value: sien, label: (editing.value.site_name || sien) + ' (fermé)' });
  return [{ value: '', label: 'Aucun site' }, ...ouverts];
});
const fields = computed(() => [
  { key: 'room_name', label: 'Nom', required: true, placeholder: 'Ex. Amphi A', initial: editing.value?.room_name },
  { key: 'seating_capacity', label: 'Capacité (places)', type: 'number', min: 1, required: true,
    initial: editing.value?.seating_capacity,
    live: (f) => (f.seating_capacity !== '' && f.seating_capacity != null && !(Number.isInteger(Number(f.seating_capacity)) && Number(f.seating_capacity) >= 1)
      ? { text: 'Un nombre entier d’au moins 1.', tone: 'error' } : null) },
  { key: 'room_number', label: 'Numéro', placeholder: 'Ex. B-204', initial: editing.value?.room_number },
  { key: 'site', label: 'Site', type: 'select', initial: editing.value?.site || '', options: sites.value },
]);

function open(which, room = null) {
  editing.value = room;
  formError.value = '';
  done.value = '';
  form.value = room ? room.name : which;
}
function close() { form.value = ''; editing.value = null; }

async function submit(saisie) {
  formError.value = '';
  const cible = editing.value;
  const values = cible ? modifications(fields.value, cible, saisie) : null;
  if (cible && !values) { formError.value = 'Rien n’a changé.'; return; }
  try {
    await jouer(async () => {
      const lue = cible ? await updateRoom({ name: cible.name, values }) : await createRoom(saisie);
      close();
      done.value = '« ' + lue.room_name + ' », ' + (lue.seating_capacity || 0) + ' places'
        + (lue.room_number ? ', numéro ' + lue.room_number : '') + (lue.site_name ? ', ' + lue.site_name : '') + '.';
    }, () => load({}));
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
onMounted(() => load({}));
</script>

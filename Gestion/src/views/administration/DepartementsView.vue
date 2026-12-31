<template>
  <div>
    <SocleTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Établissement · <b class="font-semibold text-ln-gray-900">Départements</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Départements</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <button v-if="can('write:charpente')" type="button" class="ln-btn-primary" @click="open('create')">+ Créer un département</button>
    </header>

    <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />
    <StateBanner v-if="actError" variant="error" lead="L’acte a échoué." :text="actError" />

    <CharpenteForm v-if="form" :key="form" name="departement"
                   :title="editing ? 'Modifier — ' + editing.department_name : 'Créer un département'"
                   :fields="fields" :confirm-label="editing ? 'Enregistrer' : 'Créer le département'"
                   :refusal-lead="editing ? 'Modification refusée.' : 'Création refusée.'"
                   :error="formError" :busy="busy"
                   footnote="Un département utilisé ne se supprime pas : il se désactive."
                   @cancel="close" @submit="submit" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="44" :state-title="state === 'error' ? 'Lecture impossible' : 'Aucun département'"
                :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Les enseignants se rattachent à un département créé ici.'"
                :skeleton-widths="[240, 200, 90, 180]" @retry="load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Département</th>
          <th :class="headTh" class="!text-left">Rattaché à</th>
          <th v-if="plusieursEtablissements" :class="headTh" class="!text-left">Établissement</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="can('write:charpente')" :class="headTh"><span class="sr-only">Actions</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="d in items" :key="d.name">
          <td :class="bodyTd" class="!h-11 !text-left">
            <b class="font-semibold">{{ d.department_name }}</b>
            <span v-if="d.is_group" class="ml-2 text-caption text-ln-gray-500">regroupement</span>
          </td>
          <td :class="bodyTd" class="!h-11 !text-left">{{ d.parent_name || '—' }}</td>
          <td v-if="plusieursEtablissements" :class="bodyTd" class="!h-11 !text-left">{{ d.company || '—' }}</td>
          <td :class="bodyTd" class="!h-11 !text-left">
            <StatusPill :status="d.disabled ? 'echue' : 'valide'" :label="d.disabled ? 'Inactif' : 'Actif'" />
          </td>
          <td v-if="can('write:charpente')" :class="bodyTd" class="!h-11 !text-right">
            <button type="button" class="ln-btn-secondary mr-2" :disabled="busy" :aria-label="'Modifier ' + d.department_name" @click="open('edit', d)">Modifier…</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy"
                    :aria-label="(d.disabled ? 'Réactiver ' : 'Désactiver ') + d.department_name" @click="toggle(d)">
              {{ d.disabled ? 'Réactiver' : 'Désactiver' }}
            </button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, A-1 : les départements. Lecture et écriture : la scolarité (GA), sous `write:charpente`. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import SocleTabs from './SocleTabs.vue';
import { modifications } from './modifications.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listDepartments, createDepartment, updateDepartment } from '../../api/socle.js';

const { can } = useSession();
const { state, data, load } = useResource(listDepartments);
const { busy, jouer } = useActe();
const form = ref('');
const editing = ref(null);
const formError = ref('');
const actError = ref('');
const done = ref('');

const items = computed(() => data.value?.items || []);
const plusieursEtablissements = computed(() => new Set(items.value.map((d) => d.company)).size > 1);
const subtitle = computed(() => {
  if (state.value !== 'ready') return 'Les départements de l’établissement.';
  const actifs = items.value.filter((d) => !d.disabled).length;
  const inactifs = items.value.length - actifs;
  return actifs + (actifs > 1 ? ' départements actifs' : ' département actif')
    + (inactifs ? ' · ' + inactifs + (inactifs > 1 ? ' inactifs' : ' inactif') : '');
});

/** Les rattachements possibles : un regroupement actif du même établissement, jamais le département lui-même. */
const parents = computed(() => {
  const company = editing.value ? editing.value.company : data.value?.company;
  return items.value.filter((d) => d.is_group && !d.disabled && d.company === company && d.name !== editing.value?.name)
    .map((d) => ({ value: d.name, label: d.department_name }));
});
const fields = computed(() => [
  { key: 'department_name', label: 'Nom', required: true, placeholder: 'Ex. Informatique', initial: editing.value?.department_name },
  { key: 'parent_department', label: 'Rattaché à', type: 'select', initial: editing.value?.parent_department || '',
    options: [{ value: '', label: 'Aucun rattachement' }, ...parents.value],
    hint: 'Seul un regroupement peut contenir d’autres départements.' },
  { key: 'is_group', label: 'Regroupement : il contient d’autres départements', type: 'check', initial: !!editing.value?.is_group },
]);

function open(which, d = null) {
  editing.value = d;
  formError.value = '';
  actError.value = '';
  done.value = '';
  form.value = d ? d.name : which;
}
function close() { form.value = ''; editing.value = null; }

async function submit(saisie) {
  formError.value = '';
  const cible = editing.value;
  const values = cible ? modifications(fields.value, cible, saisie) : null;
  if (cible && !values) { formError.value = 'Rien n’a changé.'; return; }
  try {
    await jouer(async () => {
      const lu = cible ? await updateDepartment({ name: cible.name, values }) : await createDepartment(saisie);
      close();
      done.value = 'Département « ' + lu.department_name + ' »' + (lu.parent_name ? ', rattaché à « ' + lu.parent_name + ' »' : '') + '.';
    }, () => load({}));
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
async function toggle(d) {
  actError.value = '';
  done.value = '';
  try {
    await jouer(async () => {
      const lu = await updateDepartment({ name: d.name, values: { disabled: d.disabled ? 0 : 1 } });
      done.value = 'Département « ' + lu.department_name + ' » ' + (lu.disabled ? 'désactivé' : 'réactivé') + '.';
    }, () => load({}));
  } catch (e) { actError.value = e.message || 'Refusé.'; }
}
onMounted(() => load({}));
</script>

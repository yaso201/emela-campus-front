<template>
  <div>
    <SocleTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Établissement · <b class="font-semibold text-ln-gray-900">Fiche</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">{{ school ? school.company_name : 'Établissement' }}</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Les coordonnées et les références administratives de l’école.</p>
      </div>
      <button v-if="can('write:charpente') && school" type="button" class="ln-btn-primary" :disabled="busy" @click="open">Modifier…</button>
      <button v-else-if="can('write:charpente') && data?.can_create" type="button" class="ln-btn-primary" :disabled="busy" @click="open">+ Créer l’établissement</button>
    </header>

    <StateBanner v-if="done" variant="success" lead="Enregistré." :text="done" />
    <StateBanner v-if="data?.several" variant="warning" lead="Plusieurs établissements existent."
                 text="Aucun n’est désigné par défaut : cet écran n’en choisit pas un à votre place. L’administration technique doit désigner celui de l’école." />

    <CharpenteForm v-if="form" name="etablissement"
                   :title="school ? 'Modifier l’établissement' : 'Créer l’établissement'"
                   :fields="fields" :confirm-label="school ? 'Enregistrer' : 'Créer l’établissement'"
                   :refusal-lead="school ? 'Modification refusée.' : 'Création refusée.'"
                   :error="formError" :busy="busy"
                   :footnote="school ? '' : 'Le nom et le sigle ne se modifient plus après la création.'"
                   @cancel="form = false" @submit="submit" />

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state" :rows="6" :row-height="44"
                :skeleton-widths="[200, 'auto']" @retry="load({})" />
    <BlockState v-else-if="data.can_create" state="empty" title="Aucun établissement"
                message="Créez-le d’abord : les départements et les enseignants s’y rattachent." />
    <dl v-else-if="school" class="overflow-hidden rounded-md-ln border border-ln-gray-200">
      <div v-for="l in lignes" :key="l.label" class="grid gap-1 border-b border-ln-gray-100 px-4 py-3 last:border-b-0 sm:grid-cols-[240px_1fr]">
        <dt class="text-body-sm text-ln-gray-500">{{ l.label }}</dt>
        <dd class="text-body-sm" :class="l.value ? 'text-ln-gray-900' : 'text-ln-gray-500'">{{ l.value || 'non renseigné' }}</dd>
      </div>
    </dl>
    <p v-if="state === 'ready' && school" class="mt-3 text-caption text-ln-gray-500">
      Le nom, le sigle, le pays et la devise servent d’identifiant aux départements et aux écritures : ils ne se modifient pas ici.
    </p>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, A-1 : l'établissement. Lecture et écriture : la scolarité (GA), sous `write:charpente`. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import SocleTabs from './SocleTabs.vue';
import { modifications } from './modifications.js';
import { champsEtablissement, lignesEtablissement } from './etablissement.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { getSchool, updateSchool, createSchool } from '../../api/socle.js';

const { can } = useSession();
const { state, data, load } = useResource(getSchool);
const { busy, jouer } = useActe();
const form = ref(false);
const formError = ref('');
const done = ref('');

const school = computed(() => data.value?.school || null);
const fields = computed(() => champsEtablissement(school.value));
const lignes = computed(() => lignesEtablissement(school.value));

function open() { formError.value = ''; done.value = ''; form.value = true; }

async function submit(saisie) {
  formError.value = '';
  const values = school.value ? modifications(fields.value, school.value, saisie) : null;
  if (school.value && !values) { formError.value = 'Rien n’a changé.'; return; }
  try {
    await jouer(async () => {
      const lu = school.value ? await updateSchool(values) : await createSchool(saisie);
      form.value = false;
      const dites = values ? lignesEtablissement(lu).filter((l) => l.key in values) : [];
      done.value = lu.company_name + ' (' + lu.abbr + ')' + (dites.length ? ' — ' + dites.map((l) => l.label + ' : ' + (l.value || 'retiré')).join(' ; ') : '') + '.';
    }, () => load({}));
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
onMounted(() => load({}));
</script>

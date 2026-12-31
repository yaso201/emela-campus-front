<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Documents · <b class="font-semibold text-ln-gray-900">Signataires</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Signataires</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ resume }}</p>
      </div>
      <button v-if="lu?.can_edit" type="button" class="ln-btn-primary" @click="ouvrir(null)">+ Inscrire un signataire</button>
    </header>

    <div role="status" aria-live="polite"><StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" /></div>
    <StateBanner v-if="etat === 'ready' && sansDefaut" variant="warning" lead="Sans signataire par défaut." :text="sansDefaut" />

    <SignataireForm v-if="ouvert" :key="cible?.name || 'neuf'" :types="lu.types" :signataire="cible" :jour="aujourdhui()" :busy="busy" :error="refus"
                    @cancel="ouvert = false" @submit="enregistrer" />

    <DenseTable :state="etat" :row-height="64" :state-title="etat === 'error' ? 'Lecture impossible' : 'Aucun signataire'"
                :state-message="etat === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Sans signataire, aucune pièce officielle ne s’émet. Inscrivez qui signe, et quelles pièces.'"
                :skeleton-widths="[220, 260, 160, 90, 90]" @retry="lecture.load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Signataire</th>
          <th :class="headTh" class="!text-left">Pièces signées</th>
          <th :class="headTh" class="!text-left">Période</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="lu?.can_edit" :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="s in lignes" :key="s.name">
          <td :class="bodyTd" class="!h-16 !whitespace-normal !py-3 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ s.person_name }}</b><span class="block text-caption text-ln-gray-600">{{ s.quality }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !py-3 !text-left">
            <span v-for="(p, i) in s.pieces" :key="p.titre">{{ i ? ', ' : '' }}{{ p.titre }}<span v-if="p.defaut" class="text-caption text-ln-gray-600"> (par défaut)</span></span>
            <span v-if="s.can_sign_by_delegation" :class="s.pieces.length ? 'block text-caption text-ln-gray-600' : ''">Par délégation</span>
          </td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left">{{ s.periode }}</td>
          <td :class="bodyTd" class="!h-16 !text-left"><StatusPill :status="s.pill" :label="s.etat" /></td>
          <td v-if="lu.can_edit" :class="bodyTd" class="!h-16 !text-right">
            <button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Modifier ' + s.person_name" @click="ouvrir(s)">Modifier…</button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 4 (DEC-395) : qui signe les pièces, lesquelles, et jusqu'à quand. Le Directeur seul ; on ne supprime pas, on finit
 *  une période. Aucune pièce émise ne change. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { listSignatories, saveSignatory } from '../../api/documents.js';
import SignataireForm from './SignataireForm.vue';
import { lireSignataires, pluriel } from './signataires.js';

const lecture = useResource(listSignatories, { isEmpty: (d) => !d?.signatories?.length });
const { busy, jouer } = useActe();
const ouvert = ref(false);
const cible = ref(null);
const refus = ref('');
const fait = ref('');

const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const lu = computed(() => lecture.data.value);
const lignes = computed(() => lireSignataires(lu.value));
const resume = computed(() => (etat.value === 'ready' ? pluriel(lignes.value.filter((s) => s.state === 'actif').length, 'personne signe', 'personnes signent') + ' aujourd’hui.'
  : 'Qui signe les pièces officielles de l’établissement.'));
const sansDefaut = computed(() => {
  const types = lu.value?.types || [];
  const titres = types.filter((t) => lu.value.without_default.includes(t.value)).map((t) => t.label);
  if (titres.length && titres.length === types.length) return 'Aucune pièce n’en a : la scolarité choisit à chaque émission.';
  return titres.length ? titres.join(', ') + ' : la scolarité choisit à chaque émission.' : '';
});
const aujourdhui = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

function ouvrir(s) { cible.value = s; refus.value = ''; fait.value = ''; ouvert.value = true; }
async function enregistrer(values) {
  refus.value = '';
  try {
    await jouer(async () => {
      await saveSignatory({ values, name: cible.value?.name });
      ouvert.value = false;
      fait.value = `${values.person_name}, ${values.quality.slice(0, 1).toLowerCase()}${values.quality.slice(1)}.`;
    }, () => lecture.load({}));
  } catch (e) { refus.value = e.message || 'Réessayez.'; }
}
onMounted(() => lecture.load({}));
</script>

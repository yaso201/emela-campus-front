<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Annuaire du support</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Annuaire du support</h1>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Les services qu’on peut contacter depuis l’espace, qui y répond, et le délai annoncé.</p>
      </div>
      <button v-if="etat === 'ready'" type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrir(null)">+ Ajouter un service</button>
    </header>

    <div role="status" aria-live="polite"><StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" /></div>
    <StateBanner v-if="etat === 'ready' && seuls.length" variant="warning" lead="Personne ne répond." :text="seuls.join(', ') + ' : aucun compte actif ne tient le rôle qui répond.'" />

    <ServiceForm v-if="ouvert" :key="cible?.code || 'neuf'" :lu="lecture.data.value" :service="cible" :busy="busy" :error="refus" @cancel="ouvert = false" @submit="enregistrer" />

    <DenseTable :state="etat" :row-height="64" :state-title="etat === 'error' ? 'Lecture impossible' : 'Aucun service'"
                :state-message="etat === 'error' ? 'L’annuaire n’a pas pu être lu. Réessayez.' : 'Personne ne peut écrire au support. Ajoutez un premier service.'"
                :skeleton-widths="[220, 180, 160, 70, 80, 90]" @retry="lecture.load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Service</th>
          <th :class="headTh" class="!text-left">Qui répond</th>
          <th :class="headTh" class="!text-left">Qui peut écrire</th>
          <th :class="headTh" class="!text-left">Délai</th>
          <th :class="headTh" class="!text-left">État</th>
          <th :class="headTh"><span class="sr-only">Action</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="s in lignes" :key="s.code">
          <td :class="bodyTd" class="!h-16 min-w-[200px] max-w-[280px] !whitespace-normal !py-3 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ s.label }}</b><span class="block text-caption text-ln-gray-600">{{ s.description }}</span>
          </td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !py-3 !text-left">{{ s.qui }}<span v-if="s.seul" class="block text-caption font-semibold text-ln-error">Aucun compte actif</span></td>
          <td :class="bodyTd" class="!h-16 !whitespace-normal !text-left">{{ s.aQui }}</td>
          <td :class="bodyTd" class="!h-16 !text-left">{{ s.delai }}</td>
          <td :class="bodyTd" class="!h-16 !text-left"><StatusPill :status="s.pill" :label="s.etat" /><span v-if="s.enCours" class="mt-1 block text-caption text-ln-gray-600">{{ s.enCours }}</span></td>
          <td :class="bodyTd" class="!h-16 !text-right"><button type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Régler ' + s.label" @click="ouvrir(s)">Régler…</button></td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S2 — MANDAT-41, lot 7 (D27) : l'annuaire du support, réglé par l'administration technique (garde TENEURS). Un service ne se supprime pas : il se ferme. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { getSupportDirectory, saveSupportService } from '../../api/support.js';
import ServiceForm from './ServiceForm.vue';
import { lireServices } from './annuaire.js';

const lecture = useResource(getSupportDirectory, { isEmpty: (d) => !d?.services?.length });
const { busy, jouer } = useActe();
const ouvert = ref(false);
const cible = ref(null);
const refus = ref('');
const fait = ref('');

const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const lignes = computed(() => lireServices(lecture.data.value));
const seuls = computed(() => lignes.value.filter((s) => s.seul).map((s) => s.label));

function ouvrir(s) { cible.value = s; refus.value = ''; fait.value = ''; ouvert.value = true; }
async function enregistrer(values) {
  refus.value = '';
  try {
    await jouer(async () => {
      await saveSupportService({ values, name: cible.value?.code, seen_modified: cible.value?.modified });
      ouvert.value = false;
      fait.value = values.is_active ? `${values.label} : l’espace le montre ainsi dès maintenant.` : `${values.label} n’est plus proposé.`;
    }, () => lecture.load({}));
  } catch (e) { refus.value = e.message || 'Réessayez.'; }
}
onMounted(() => lecture.load({}));
</script>

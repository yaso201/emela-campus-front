<template>
  <!-- S1 — MANDAT-39, lot 5 : rattacher une personne existante. Un temps pour la DÉSIGNER (elle est cherchée au serveur,
       montrée avec sa situation), un temps pour compléter ce qui lui manque. Aucun rapprochement n'est proposé. -->
  <CharpenteForm v-if="choisie" name="rattachement" :title="'Rattacher — ' + choisie.full_name"
                 subtitle="Elle garde son compte et ses droits, et prend la fonction d’enseignant."
                 :fields="champs" confirm-label="Rattacher comme enseignant" refusal-lead="Rattachement refusé."
                 :error="error" :busy="busy"
                 :footnote="choisie.user ? 'Elle se connecte comme avant.' : 'Un compte lui est ouvert ; elle choisit elle-même son mot de passe.'"
                 @cancel="choisie = null" @submit="(v) => emit('submit', { ...v, person: choisie.person, user: choisie.user })" />
  <div v-else class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Rattacher une personne">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Rattacher une personne</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">Pour quelqu’un que l’établissement connaît déjà : un responsable, un employé, un ancien étudiant.</p>
      </header>
      <div class="p-5">
        <label for="rattachement-recherche" class="text-body-sm font-semibold text-ln-gray-900">Nom, adresse ou identifiant</label>
        <input id="rattachement-recherche" v-model="texte" type="search" autocomplete="off"
               class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
               @input="programmer" />
        <p class="mt-1 text-caption text-ln-gray-500" role="status">{{ etat }}</p>
        <StateBanner v-if="echec" class="mt-3" variant="error" lead="La recherche a échoué." :text="echec" />
        <ul v-if="rendu?.items.length" class="mt-3 max-h-[320px] divide-y divide-ln-gray-100 overflow-y-auto rounded-sm-ln border border-ln-gray-200">
          <li v-for="p in rendu.items" :key="p.person || p.user" class="flex items-center gap-3 px-3 py-2">
            <span class="min-w-0 flex-1">
              <b class="block text-body-sm font-semibold text-ln-gray-900">{{ p.full_name }}</b>
              <span class="block text-caption text-ln-gray-600">{{ precisions(p) }}</span>
              <span v-if="p.refusal" class="mt-1 block text-caption text-ln-gray-700">{{ p.refusal }}</span>
            </span>
            <button v-if="!p.refusal" type="button" class="ln-btn-secondary" :aria-label="'Choisir ' + p.full_name + (p.email ? ', ' + p.email : '')"
                    @click="choisir(p)">Choisir</button>
          </li>
        </ul>
      </div>
      <footer class="flex justify-end border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" @click="emit('cancel')">Annuler</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { champsRattachement, phraseRecherche, precisions } from './enseignant.js';
import { searchAttachablePeople } from '../../api/socle.js';

const props = defineProps({
  listes: { type: Object, required: true }, // { types, genders, departments } : ceux de `list_teachers`
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit', 'effacer']);

const texte = ref('');
const rendu = ref(null);
const cherche = ref(false);
const echec = ref('');
const choisie = ref(null);
let minuteur = null;
let tour = 0;

const champs = computed(() => champsRattachement(props.listes, choisie.value));
const etat = computed(() => (echec.value ? '' : phraseRecherche(texte.value, cherche.value, rendu.value)));

function programmer() {
  clearTimeout(minuteur);
  tour += 1;                       // une réponse en route ne vaut plus : la saisie a changé
  rendu.value = null; echec.value = '';
  cherche.value = texte.value.trim().length >= 3;
  if (cherche.value) minuteur = setTimeout(chercher, 250);
}
async function chercher() {
  const mien = tour;
  try {
    const lu = await searchAttachablePeople(texte.value.trim());
    if (mien === tour) rendu.value = lu;
  } catch (e) {
    if (mien === tour) echec.value = e.message || 'Refusé.';
  } finally {
    if (mien === tour) cherche.value = false;
  }
}
function choisir(p) { emit('effacer'); choisie.value = p; }
onBeforeUnmount(() => { clearTimeout(minuteur); tour += 1; });
</script>

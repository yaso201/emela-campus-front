<template>
  <!-- MANDAT-12 (M3, validée PC1B) — créer ou modifier un MODULE (Course). La création pose le lien
       du module à son unité, mais NE COMPOSE PAS la maquette : composer est un acte de la
       maquette (responsable de formation, Education Manager), distinct de la charpente. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="initial ? 'Modifier le module' : 'Créer un module'"
         :aria-busy="busy || relecture ? 'true' : 'false'">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ initial ? 'Modifier le module' : 'Créer un module' }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">Unité <b class="font-semibold">{{ ueLabel }}</b></p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div>
          <label for="mod-name" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Intitulé <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <input id="mod-name" v-model="form.course_name" type="text" :class="field" placeholder="Ex. Génie logiciel avancé" />
          <!-- S1 — MANDAT-40 (D-BACK-MODULE-RENOMMAGE-IGNORE-01) : le nom s'écrit, ou le serveur dit pourquoi non. -->
          <p v-if="initial" class="mt-1 text-caption text-ln-gray-500">
            L'intitulé se modifie tant que le module ne sert pas : ni séance, ni groupe, ni inscription, ni note.
          </p>
        </div>
        <!-- MANDAT-14 (D-FRONT-LARGEURS-ETROITES-01) : une colonne en étroit, deux en large. -->
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="mod-coef" class="text-body-sm font-semibold text-ln-gray-900">Coefficient</label>
            <input id="mod-coef" v-model.number="form.custom_coefficient" type="number" min="1" :class="field" />
          </div>
          <div>
            <label for="mod-nature" class="text-body-sm font-semibold text-ln-gray-900">Nature</label>
            <select id="mod-nature" v-model="form.custom_module_nature" :class="field">
              <option v-for="n in NATURES" :key="n" :value="n">{{ n }}</option>
            </select>
          </div>
        </div>
        <!-- S1 — MANDAT-40, lot 11 : sans capacité, le plan de groupes compte zéro groupe. -->
        <fieldset>
          <legend class="text-body-sm font-semibold text-ln-gray-900">Étudiants par groupe</legend>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div v-for="c in CAPACITES_DITES" :key="c.key">
              <label :for="'mod-' + c.key" class="mt-2 block text-caption text-ln-gray-500">{{ c.label }}</label>
              <input :id="'mod-' + c.key" v-model.number="form[c.key]" type="number" min="1" step="1" :class="field" />
            </div>
          </div>
          <p class="mt-1 text-caption text-ln-gray-500">Le plan de groupes divise l’effectif par ces nombres. Le TA suit le TD.</p>
        </fieldset>
        <p class="text-caption leading-snug text-ln-gray-500">
          Le code du module est attribué par le serveur à partir du sigle de la filière ; il ne se saisit pas.
        </p>
        <!-- MANDAT-33 (C2, contrat de MANDAT-35) : un module changé ailleurs depuis sa lecture (409) — la phrase du
             serveur, et « Relire », qui remplit le formulaire des valeurs et de la version relues. -->
        <!-- Relecture G4 (A4) : le bouton hors de l'alerte — un libellé qui change dans l'alerte la faisait relire. -->
        <template v-if="error">
          <StateBanner variant="error" lead="Enregistrement refusé." :text="error" />
          <div v-if="perimee" class="flex">
            <button type="button" class="ln-btn-secondary" :disabled="busy || relecture" @click="emit('relire')">Relire</button>
          </div>
        </template>
        <!-- Relecture G4 (D2) : après « Relire », les champs repartent de la version enregistrée — dit. -->
        <StateBanner v-else-if="relu" variant="info" lead="Module relu."
                     text="Version enregistrée relue : refaites votre modification." />
        <p class="sr-only" role="status">{{ relecture ? 'Relecture du module…' : '' }}</p>
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">{{ initial ? 'Un code déjà utilisé par des notes reste verrouillé.' : 'Le module naît rattaché, non composé.' }}</p>
        <!-- Relecture G4 (D5) : « Annuler » attend la réponse — fermé pendant l'envoi, le refus tombait dans le vide. -->
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!form.course_name.trim() || busy || relecture"
                @click="emit('submit', saisie())">
          {{ busy ? 'Enregistrement…' : (relecture ? 'Relecture…' : (initial ? 'Enregistrer' : 'Créer le module')) }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { nextTick, reactive, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import { CAPACITES } from './saisie.js';

const props = defineProps({
  ueLabel: { type: String, default: '' },
  // Modification : le module LU (`getUe().modules[]` ou `getModuleForm`) — libellé, coefficient, nature, version.
  initial: { type: Object, default: null },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  // MANDAT-33 (C2) : le refus est une version périmée (409) — « Relire » est offert.
  perimee: { type: Boolean, default: false },
  // MANDAT-33 (C2) : la relecture du module est en cours.
  relecture: { type: Boolean, default: false },
  // MANDAT-33 (relecture G4, D2) : les champs viennent de repartir d'une relecture.
  relu: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit', 'relire']);
// Les natures du champ `Course.custom_module_nature` (fixture emela_core : « Standard », « Stage »).
const NATURES = ['Standard', 'Stage'];
const CAPACITES_DITES = CAPACITES.map((key) => ({ key, label: key.slice(-2).toUpperCase() }));
const field = 'mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600';
/**
 * MANDAT-33 (T1, Q-33-3) : une MODIFICATION part des valeurs LUES — avant, `coefficient || 2` et `nature ||
 * 'Standard'` (l'adaptateur ne les gardait pas) : renommer un module de coefficient 3, ou de nature « Stage »,
 * réécrivait 2 et « Standard », sans un mot. Une valeur absente au serveur reste absente (rien n'est supposé) ; les
 * défauts ne valent que pour une CRÉATION.
 */
const valeursDe = (initial) => ({
  course_name: initial?.label || '',
  custom_coefficient: initial ? (initial.coefficient ?? null) : 2,
  custom_module_nature: initial ? (initial.nature ?? null) : 'Standard',
  ...Object.fromEntries(CAPACITES.map((c) => [c, initial?.[c] ?? null])),
});
const form = reactive(valeursDe(props.initial));
// Un nombre effacé vaut `''` dans le champ : il part vide, pas en texte.
const saisie = () => ({ ...form, ...Object.fromEntries(CAPACITES.map((c) => [c, form[c] || null])) });
/**
 * MANDAT-33 (relecture G4, A1) : le module relu remet les champs à ses valeurs SANS remonter la fenêtre — remontée,
 * elle perdait le bouton où rendre le focus en se fermant. « Relire » disparaît avec le refus : le focus va au nom.
 */
watch(() => props.initial, (initial) => {
  Object.assign(form, valeursDe(initial));
  nextTick(() => { const el = document.getElementById('mod-name'); if (el) el.focus(); });
});
</script>

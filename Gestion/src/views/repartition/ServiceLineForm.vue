<template>
  <!-- Formulaire de ligne de service — création ET édition (le serveur ne
       connaît qu'un `upsert_service_line`). Rendu en modal : le tableau
       dessous ne doit pas paraître actionnable pendant la saisie. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="title" :aria-busy="busy || relecture ? 'true' : 'false'">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ title }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
          Une heure vaut une heure. L'enseignant peut être posé plus tard —
          il est exigé à la <b class="font-semibold">proposition</b>, pas ici.
        </p>
      </header>

      <div class="flex flex-col gap-4 p-5">
        <div>
          <label :for="'sl-course'" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Module <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <select id="sl-course" v-model="form.course"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
            <option value="" disabled>Choisir un module de la maquette…</option>
            <option v-for="c in courses" :key="c" :value="c">{{ c }}</option>
          </select>
          <p v-if="!courses.length" class="mt-1.5 text-caption text-ln-gray-500">
            Aucun module de cette filière n'a d'heures à répartir : donnez-lui ses heures (Structure) et son plan de groupes
            (Plans de groupes).
          </p>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label for="sl-activity" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Type d'activité <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <select id="sl-activity" v-model="form.activity_type"
                    class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>—</option>
              <option v-for="a in ACTIVITIES" :key="a.value" :value="a.value">{{ a.label }}</option>
            </select>
          </div>
          <div>
            <label for="sl-hours" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Heures <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <input id="sl-hours" v-model.number="form.hours" type="number" min="0" step="0.5"
                   class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
          </div>
        </div>

        <div>
          <label for="sl-teacher" class="text-body-sm font-semibold text-ln-gray-900">Enseignant</label>
          <select id="sl-teacher" v-model="form.instructor"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
            <option value="">À attribuer plus tard</option>
            <option v-for="t in teachers" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
          <p class="mt-1.5 text-caption text-ln-gray-500">
            La liste porte les enseignants actifs de l'établissement.
          </p>
        </div>

        <div>
          <label for="sl-group" class="text-body-sm font-semibold text-ln-gray-900">Groupe</label>
          <select id="sl-group" v-model="form.student_group"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
            <option value="">Promotion entière</option>
            <option v-for="g in groups" :key="g" :value="g">{{ g }}</option>
          </select>
        </div>
      </div>

      <!-- MANDAT-33 (C4) : le refus se dit DANS la fenêtre — avant, il s'affichait derrière le voile, sur la page. Une
           version périmée (409) offre « Relire » ; une ligne en double (417) offre « Ouvrir la ligne existante ». -->
      <!-- Relecture G4 (A4) : les boutons hors de l'alerte — un libellé qui change dans l'alerte la faisait relire. -->
      <div v-if="error" class="px-5">
        <StateBanner variant="error" :lead="error.lead || 'Non enregistrée.'" compact :text="error.message" />
        <div v-if="error.version || error.existante" class="mt-2 flex flex-wrap items-center gap-2">
          <button v-if="error.version" type="button" class="ln-btn-secondary" :disabled="busy || relecture"
                  @click="emit('relire')">Relire</button>
          <button v-if="error.existante" type="button" class="ln-btn-secondary" :disabled="busy || relecture"
                  @click="emit('ouvrir', error.existante.id)">Ouvrir la ligne existante</button>
        </div>
      </div>
      <!-- Relecture G4 (D2) : après une lecture neuve, les champs repartent de la version enregistrée — dit. -->
      <div v-else-if="note" class="px-5">
        <StateBanner variant="info" lead="Ligne relue." compact :text="note" />
      </div>
      <!-- Toujours montée : l'avancement d'une relecture s'annonce (A2). -->
      <p class="sr-only" role="status">{{ relecture ? 'Relecture de la ligne…' : '' }}</p>

      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">Enregistrée en <b class="font-semibold">Brouillon</b> — modifiable jusqu'à la proposition.</p>
        <!-- Relecture G4 (D5) : « Annuler » attend la réponse — fermé pendant l'envoi, le refus tombait dans le vide. -->
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <!-- MANDAT-33 (C4, Q-35-8 (a)) : inactif pendant l'envoi — un second clic enverrait la même ligne deux fois. -->
        <button type="button" class="ln-btn-primary" :disabled="!complete || busy || relecture" @click="submit">
          {{ busy ? 'Enregistrement…' : (relecture ? 'Relecture…' : (line ? 'Enregistrer' : 'Ajouter la ligne')) }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
/**
 * Formulaire de ligne de service (M2 g3) — LE FORMULAIRE que le concepteur
 * n'avait pas produit ; ses champs sont EXACTEMENT le contrat serveur
 * (`upsert_service_line` allowed : course, activity_type, hours, instructor,
 * student_group). Aucun identifiant inventé : module, enseignant et groupe se
 * choisissent dans des listes lues (les modules du plan, les enseignants
 * engagés, les groupes de la filière).
 */
import { computed, nextTick, reactive, watch } from 'vue';
import { StateBanner } from '../../components/index.js';

const props = defineProps({
  // édition : la ligne existante (id + valeurs + `modified`, LUE par `getServiceLine`) ; création : null.
  line: { type: Object, default: null },
  // Les listes de choix, LUES du plan (aucun identifiant inventé) :
  //   { courses: [libellés de module], teachers: [{id, name}], groups: [libellés] }
  options: { type: Object, default: () => ({ courses: [], teachers: [], groups: [] }) },
  // MANDAT-33 (C4) : l'envoi en cours (le drapeau de l'écran, tenu jusqu'à la fin de la relecture).
  busy: { type: Boolean, default: false },
  // MANDAT-33 (C4) : le refus du serveur, dit dans la fenêtre — { message, lead?, version?: true, existante?: { id } }.
  error: { type: Object, default: null },
  // MANDAT-33 (relecture G4, D4) : une lecture de ligne est en cours (« Relire », « Ouvrir la ligne existante »).
  relecture: { type: Boolean, default: false },
  // MANDAT-33 (relecture G4, D2) : la phrase d'après une lecture neuve — les champs viennent d'en repartir.
  note: { type: String, default: '' },
});
const courses = computed(() => props.options.courses || []);
const teachers = computed(() => props.options.teachers || []);
const groups = computed(() => props.options.groups || []);
const emit = defineEmits(['submit', 'cancel', 'relire', 'ouvrir']);

const ACTIVITIES = [
  { value: 'CM', label: 'CM — Cours magistral' },
  { value: 'TD', label: 'TD — Travaux dirigés' },
  { value: 'TP', label: 'TP — Travaux pratiques' },
  { value: 'PJ', label: 'PJ — Projet' },
];

const valeursDe = (line) => ({
  course: line?.course || '',
  activity_type: line ? (line.activity || '').toUpperCase() : '',
  hours: line?.hours ?? null,
  instructor: line?.teacher_id || line?.instructor || '',
  student_group: line?.group || '',
});
const form = reactive(valeursDe(props.line));
/**
 * MANDAT-33 (relecture G4, A1) : une ligne lue à neuf (« Relire », « Ouvrir la ligne existante ») remet les champs
 * à ses valeurs SANS remonter la fenêtre — remontée, elle perdait le bouton où rendre le focus en se fermant. Le
 * bouton cliqué disparaît avec le refus : le focus va au premier champ.
 */
watch(() => props.line, (line) => {
  Object.assign(form, valeursDe(line));
  nextTick(() => { const el = document.getElementById('sl-course'); if (el) el.focus(); });
});

const title = computed(() => (props.line ? 'Modifier la ligne de service' : 'Ajouter une ligne de service'));
const complete = computed(() =>
  !!form.course && !!form.activity_type && typeof form.hours === 'number' && form.hours > 0);

function submit() {
  if (!complete.value || props.busy || props.relecture) return;
  const values = {
    course: form.course,
    activity_type: form.activity_type,
    hours: form.hours,
  };
  // Relecture G4, constat 11 : le serveur pose chaque champ REÇU. À la création, un champ vide ne part pas ; à la
  // modification, il part vide — « À attribuer plus tard » ou « Promotion entière » effacent l'ancienne valeur (avant,
  // elle restait au serveur, sous un formulaire fermé comme un succès).
  if (form.instructor || props.line) values.instructor = form.instructor || '';
  if (form.student_group || props.line) values.student_group = form.student_group || '';
  emit('submit', values);
}
</script>

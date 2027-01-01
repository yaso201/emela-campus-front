<template>
  <!-- Formulaire de création de groupe (M2 g4) — champs = contrat serveur
       `create_group(values)` (GROUP_WRITE_FIELDS). Programme et année viennent
       du contexte ; le découpage est un Select fermé. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="editing ? 'Modifier le groupe' : 'Créer un groupe'">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ editing ? 'Modifier le groupe' : 'Créer un groupe' }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
          Filière <b class="font-semibold">{{ program }}</b> · année <b class="font-semibold">{{ yearLabel }}</b>
        </p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div>
          <label for="grp-name" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Nom du groupe <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <input id="grp-name" v-model="form.student_group_name" type="text"
                 class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                 placeholder="Ex. Promotion L1 — groupe A" />
        </div>
        <!-- S1 — MANDAT-40, lot 43 : le type et le module. Sans eux, « Par module » était refusé, et un TD restait vide. -->
        <div>
          <label for="grp-type" class="text-body-sm font-semibold text-ln-gray-900">Type</label>
          <select id="grp-type" v-model="form.custom_group_type" @change="deduireDecoupage"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
            <option value="">Sans type</option>
            <option v-for="t in TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </div>
        <div v-if="besoinModule">
          <label for="grp-module" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Module <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <select id="grp-module" v-model="form.course" :disabled="moduleFixe" :aria-describedby="aideModule ? 'grp-module-aide' : undefined"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600 disabled:bg-ln-gray-100 disabled:text-ln-gray-500">
            <option value="" disabled>—</option>
            <option v-for="m in choix" :key="m.course" :value="m.course">{{ m.label }}</option>
          </select>
          <p v-if="aideModule" id="grp-module-aide" class="mt-1.5 text-caption text-ln-gray-600">{{ aideModule }}</p>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label for="grp-basis" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Découpage <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <select id="grp-basis" v-model="form.group_based_on"
                    class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>—</option>
              <option v-for="b in BASES" :key="b.value" :value="b.value">{{ b.label }}</option>
            </select>
          </div>
          <div>
            <label for="grp-max" class="text-body-sm font-semibold text-ln-gray-900">Capacité</label>
            <input id="grp-max" v-model.number="form.max_strength" type="number" min="0"
                   class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
          </div>
        </div>
        <StateBanner v-if="error" variant="error" :lead="editing ? 'Modification refusée.' : 'Création refusée.'" :text="error" />
        <div v-if="error && perimee" class="flex">
          <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('relire')">Relire le groupe</button>
        </div>
        <StateBanner v-else-if="!error && relu" variant="info" lead="Groupe relu."
                     text="Version enregistrée relue : refaites votre modification." />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">Un groupe plein ne reçoit plus personne ; un retrait y libère une place.</p>
        <button type="button" class="ln-btn-secondary" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!complete || busy" @click="submit">{{ editing ? 'Enregistrer' : 'Créer le groupe' }}</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive } from 'vue';
import { StateBanner } from '../../components/index.js';

/**
 * Ce formulaire ne fabrique PAS les clés de contexte : il n'émet que les champs
 * qu'il possède (nom, type, module, découpage, capacité). C'est la vue-parente, seule
 * détentrice du contexte, qui ajoute `program` et `academic_year` avant l'appel.
 */
const props = defineProps({
  program: { type: String, default: '' },
  yearLabel: { type: String, default: '' },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  // Les modules de la filière (`list_group_plans`) ; `null` pendant la lecture ; `modulesErreur`, la phrase du refus.
  modules: { type: Array, default: null },   // [{ course, course_name, module_code }]
  modulesErreur: { type: String, default: '' },
  // MANDAT-12 (M1) : en modification, le formulaire part des valeurs du groupe ;
  // il n'émet que les champs qu'il possède (update_group(name, values)).
  initial: { type: Object, default: null },
  // Le refus est une version périmée (409) : « Relire » est offert ; relu, le formulaire le dit.
  perimee: { type: Boolean, default: false },
  relu: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit', 'relire']);
const editing = computed(() => !!props.initial);

const BASES = [
  { value: 'Batch', label: 'Par promotion' },
  { value: 'Course', label: 'Par module' },
  { value: 'Activity', label: 'Par activité' },
];
const TYPES = [
  { value: 'Promotion', label: 'Promotion' },
  { value: 'Section', label: 'Section' },
  { value: 'TD', label: 'TD' },
  { value: 'TP', label: 'TP' },
  { value: 'Cohorte', label: 'Cohorte (commune à plusieurs filières)' },
];
const form = reactive({
  student_group_name: props.initial?.student_group_name || '',
  group_based_on: props.initial?.group_based_on || '',
  custom_group_type: props.initial?.custom_group_type || '',
  course: props.initial?.course || '',
  max_strength: props.initial?.max_strength ?? null,
});
// La règle du serveur (`groups._valider_le_module`) : par module, TD ou TP. Un groupe ancien sans module se modifie encore.
const besoinModule = computed(() => form.group_based_on === 'Course' || ['TD', 'TP'].includes(form.custom_group_type));
const moduleFixe = computed(() => !!props.initial?.course && props.initial.active_count > 0);
const choix = computed(() => {
  const l = (props.modules || []).map((m) => ({ course: m.course, label: [m.module_code, m.course_name].filter(Boolean).join(' · ') }));
  return form.course && !l.some((m) => m.course === form.course) ? [{ course: form.course, label: form.course }, ...l] : l;
});
const aideModule = computed(() => {
  if (moduleFixe.value) return 'Ce groupe a des membres : son module ne change plus.';
  if (props.modulesErreur) return props.modulesErreur;
  if (!props.modules) return 'Lecture des modules de la filière…';
  return choix.value.length ? '' : 'Cette filière n’a pas encore de module : il se crée dans « Maquette ».';
});
const inchange = computed(() => editing.value && !props.initial.course && form.group_based_on === props.initial.group_based_on
  && form.custom_group_type === (props.initial.custom_group_type || ''));
const complete = computed(() => !!form.student_group_name.trim() && !!form.group_based_on
  && (!besoinModule.value || !!form.course || inchange.value));
/** Le type dit presque toujours le découpage : il le propose, sans remplacer un choix déjà fait. */
function deduireDecoupage() {
  if (form.group_based_on) return;
  form.group_based_on = { Promotion: 'Batch', Section: 'Batch', TD: 'Course', TP: 'Course' }[form.custom_group_type] || '';
}

function submit() {
  const values = {
    student_group_name: form.student_group_name.trim(),
    group_based_on: form.group_based_on,
    custom_group_type: form.custom_group_type || null,
    // Un groupe qui a des membres garde son module, même quand son nouveau type s'en passe : le serveur le fige.
    course: ((besoinModule.value || moduleFixe.value) && form.course) || null,
  };
  if (typeof form.max_strength === 'number') values.max_strength = form.max_strength;
  emit('submit', values);
}
</script>

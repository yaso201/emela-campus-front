<template>
  <!-- Ajouter une préconisation (M3 g8) — add_preconisation, garde DE. `kind` est un
       Select SERVEUR (VOCABULAIRES §5), jamais une clé de mon choix. Le contrat de
       remédiation porte en plus des objectifs et un plan d'accompagnement (Art. 30.1) ;
       les autres types n'en ont pas — l'écran ne montre ces champs que pour lui. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Ajouter une préconisation">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Ajouter une préconisation</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
          Le conseil préconise, il ne décide pas. La préconisation est lue par le jury —
          elle ne lui est pas envoyée.
          <template v-if="seance">Elle est rattachée à la séance du {{ seance }}.</template>
        </p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div class="grid grid-cols-2 gap-4">
          <!-- S2 — MANDAT-41 : l'étudiant se choisit par son nom ; il fallait taper son identifiant. Depuis la séance, c'est
               la personne examinée, et elle ne se change pas. -->
          <div>
            <template v-if="personne">
              <p class="text-body-sm font-semibold text-ln-gray-900">Étudiant</p>
              <p class="mt-2 text-body-sm text-ln-gray-900">{{ personne.student_name }}
                <span class="block font-mono text-[11.5px] text-ln-gray-500">{{ personne.student }}</span></p>
              <button v-if="!sujet" type="button" class="mt-1 text-caption font-semibold text-ln-blue-600" @click="choisi = null">Changer</button>
            </template>
            <PeopleSearch v-else id="pf-student" kind="student" label="Étudiant — obligatoire" @pick="choisi = $event" />
          </div>
          <div>
            <label for="pf-kind" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Type <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <select id="pf-kind" v-model="form.kind"
                    class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>—</option>
              <option v-for="k in KINDS" :key="k" :value="k">{{ k }}</option>
            </select>
            <p v-if="form.kind" class="mt-2 text-caption leading-relaxed text-ln-gray-600">{{ QUI_LA_LIT[form.kind] }}</p>
          </div>
        </div>
        <div>
          <label for="pf-details" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Détails <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <textarea id="pf-details" v-model="form.details" rows="3"
                    class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                    placeholder="Ce que le conseil préconise…"></textarea>
        </div>
        <!-- Le contrat de remédiation SEUL porte objectifs + accompagnement (Art. 30.1). -->
        <template v-if="form.kind === 'Contrat de remédiation'">
          <div>
            <label for="pf-obj" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Objectifs du contrat <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <textarea id="pf-obj" v-model="form.objectives" rows="2"
                      class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                      placeholder="Ce qui est attendu au semestre pair…"></textarea>
          </div>
          <div>
            <label for="pf-plan" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Plan d'accompagnement <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <textarea id="pf-plan" v-model="form.support_plan" rows="2"
                      class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                      placeholder="Le tutorat, le suivi prévus…"></textarea>
          </div>
        </template>
        <StateBanner v-if="error" variant="error" lead="L'ajout a échoué." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">Préconiser ≠ décider : le jury reste souverain.</p>
        <button type="button" class="ln-btn-secondary" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!complete || busy" @click="submit">Ajouter</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { PRECONISATION_KINDS } from '../../api/council.js';

/** Select serveur (Academic Preconisation.kind) — chaînes exactes, VOCABULAIRES §5. */
const KINDS = PRECONISATION_KINDS;

/** Qui lit la préconisation, et qui en est averti : deux types sur cinq partent en notification (`add_preconisation`) ; les
 *  autres se lisent au dossier, et le signalement ne s'adresse qu'au jury (Q-40-21). */
const AU_DOSSIER = 'L’étudiant la lit dans son dossier ; aucune notification ne part.';
const QUI_LA_LIT = {
  'Avertissement solennel': 'L’étudiant en reçoit la notification, et l’avertissement est inscrit à son dossier.',
  "Avertissement d'absences": 'L’étudiant en reçoit la notification, et l’avertissement est inscrit à son dossier.',
  'Contrat de remédiation': AU_DOSSIER,
  'Recommandation de réorientation': AU_DOSSIER,
  'Signalement au jury': 'Il s’adresse au jury : l’étudiant ne le voit pas.',
};

const props = defineProps({
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  /** La personne examinée à la séance ({ student, student_name }) : posée, elle ne se choisit plus. */
  sujet: { type: Object, default: null },
  /** La date de la séance, en clair, quand la préconisation vient d'elle. */
  seance: { type: String, default: '' },
});
const emit = defineEmits(['cancel', 'submit']);

const choisi = ref(null);
const personne = computed(() => props.sujet || choisi.value);
const form = reactive({ kind: '', details: '', objectives: '', support_plan: '' });
// Le serveur refuse un contrat sans objectifs ni accompagnement (Art. 32.3) : le formulaire les demande avant l'envoi.
const complete = computed(() => !!personne.value && !!form.kind && form.details.trim().length > 0
  && (form.kind !== 'Contrat de remédiation' || (form.objectives.trim().length > 0 && form.support_plan.trim().length > 0)));

function submit() {
  const payload = {
    student: personne.value.student, kind: form.kind, details: form.details.trim(),
  };
  if (form.kind === 'Contrat de remédiation') {
    payload.objectives = form.objectives.trim();
    payload.support_plan = form.support_plan.trim();
  }
  emit('submit', payload);
}
</script>

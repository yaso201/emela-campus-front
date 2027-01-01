<template>
  <!-- La clôture d'un jury de progression. S2 — MANDAT-41, lot 5 (DEC-392) : par sa présidence ; elle dit qui siégeait et émet le procès-verbal. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <form ref="cadre" tabindex="-1" class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated outline-none"
          role="dialog" aria-modal="true" aria-labelledby="cloture-titre" @submit.prevent="clore" @keydown.esc="quitter">
      <header class="border-b border-ln-gray-200 px-5 py-4">
        <h3 id="cloture-titre" class="text-h3 text-ln-gray-900">Clore la délibération</h3>
        <p class="mt-0.5 text-body-sm font-semibold text-ln-gray-700">{{ [dash.program_label || dash.program, dash.level_label, dash.academic_term].filter(Boolean).join(' · ') }}</p>
        <p class="mt-1 text-body-sm leading-relaxed text-ln-gray-500">
          La clôture porte les décisions aux dossiers des étudiants<template v-if="!dash.minutes_blocked"> et <b class="font-semibold">établit le procès-verbal</b></template>. Elle ferme aussi le <b class="font-semibold">rattrapage de toute l’année</b> pour cette promotion, qui précède le jury (Art. 31.1). Elle ne se défait pas.</p>
      </header>
      <div class="px-5 py-4">
        <p v-if="dash.minutes_blocked" class="mb-4 rounded-sm-ln bg-ln-warning-bg p-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
          <b class="font-semibold">Le procès-verbal ne s'établit pas encore.</b> {{ dash.minutes_blocked }} Son contenu est gardé à la clôture ; vous l'établirez ensuite.</p>
        <p v-if="delegation" class="mb-4 rounded-sm-ln bg-ln-gray-50 p-3 text-caption leading-relaxed text-ln-gray-700">
          Vous signez <b class="font-semibold">par délégation</b> du président, {{ jury.president?.person }}. Le procès-verbal le dira.</p>
        <p v-if="sansDecision.length" class="mb-4 rounded-sm-ln bg-ln-warning-bg p-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
          <b class="font-semibold">{{ sansDecision.length }} {{ sansDecision.length > 1 ? 'étudiants sont' : 'étudiant est' }} sans décision</b> :
          {{ sansDecision.map((r) => r.student_name).join(', ') }}. Le procès-verbal {{ sansDecision.length > 1 ? 'les' : 'le' }} nommera. Un jury clos ne se rouvre pas, et {{ sansDecision.length > 1 ? 'leurs' : 'ses' }} notes de ce semestre ne se saisissent plus : s’il en manque, attendez-les.</p>
        <SeanceDuJury :membres="jury.members" :v="v" />
        <div v-for="r in sansDerogation" :key="r.student" class="mt-4 rounded-md-ln border border-ln-warning bg-ln-warning-bg p-4">
          <label class="block text-body-sm font-semibold text-[var(--ln-warning-ink)]">{{ r.student_name }} passe malgré ses absences : le motif est obligatoire (Art. 9.2)
            <textarea v-model="derogations[r.student]" rows="2" class="mt-2 block w-full rounded-sm-ln border border-ln-gray-300 bg-white p-2.5 text-body-sm font-normal text-ln-gray-900" /></label>
        </div>
        <p v-if="erreur" class="mt-4 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
      </div>
      <footer v-if="sortie" class="flex flex-wrap items-center gap-3 border-t border-ln-gray-200 bg-ln-warning-bg px-5 py-3">
        <span class="text-caption text-[var(--ln-warning-ink)]" role="alert">Quitter efface ce que vous avez saisi. La délibération reste ouverte.</span>
        <span class="ml-auto flex flex-wrap gap-2">
          <button type="button" class="ln-btn-secondary" @click="emit('fermer')">Quitter sans clore</button>
          <button type="button" class="ln-btn-primary" @click="sortie = false">Reprendre la saisie</button>
        </span>
      </footer>
      <footer v-else class="flex flex-wrap items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-3">
        <span class="text-caption text-ln-gray-500">{{ reste || decides + (decides > 1 ? ' décisions seront portées aux dossiers.' : ' décision sera portée aux dossiers.') }}</span>
        <span class="ml-auto flex flex-wrap justify-end gap-2">
          <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="quitter">Annuler</button>
          <button type="submit" class="ln-btn-primary" :disabled="!!reste || occupe">{{ dash.minutes_blocked ? 'Clore la délibération' : 'Clore et établir le procès-verbal' }}</button>
        </span>
      </footer>
    </form>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import SeanceDuJury from '../../components/jury/SeanceDuJury.vue';
import { enSeance, manqueALaSeance, seanceVierge } from '../../components/jury/sieges.js';
import { useSession } from '../../composables/useSession.js';
import { closeDeliberation } from '../../api/grades.js';

/** Props : `dash` — le tableau de la délibération ; `rows` — tous les étudiants du jury. */
const props = defineProps({
  dash: { type: Object, required: true },
  rows: { type: Array, required: true },   // [{ student, student_name, decision, attendance_exceeded, attendance_derogation_reason }]
});
/** Événements : `fermer` ; `clos` — le serveur a clos la délibération. */
const emit = defineEmits(['fermer', 'clos']);
/** Une décision de passage, dans les codes du serveur (`Deliberation.PASSAGE_DECISIONS`). */
const PASSAGES = ['APD', 'PIN', 'PRE', 'PCO'];
const { person } = useSession();
const jury = computed(() => props.dash.jury);
const delegation = computed(() => !!jury.value.representative && jury.value.representative.user === person.value.email);
const v = reactive(seanceVierge(props.dash.session?.location));
v.observations = props.dash.session?.observations || '';
v.jour = props.dash.session?.date || '';
const derogations = reactive({});
const sansDecision = computed(() => props.rows.filter((r) => !r.decision && !r.earlier_decision)); // lot 44 : un jury clos a jugé les autres
const decides = computed(() => props.rows.filter((r) => r.decision).length);
const sansDerogation = computed(() => props.rows.filter((r) => r.attendance_exceeded && PASSAGES.includes(r.decision) && !r.attendance_derogation_reason));
const reste = computed(() => manqueALaSeance(jury.value.members, v)
  || (sansDerogation.value.some((r) => !(derogations[r.student] || '').trim()) ? 'Écrivez le motif de chaque dérogation.' : ''));
const erreur = ref('');
const occupe = ref(false);
async function clore() {
  if (reste.value || occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  try {
    await closeDeliberation({ name: props.dash.name, session_date: v.jour, ...enSeance(v),
      derogations: Object.fromEntries(sansDerogation.value.map((r) => [r.student, derogations[r.student].trim()])) });
    emit('clos');
  } catch (e) {
    erreur.value = e.message || 'La délibération n’a pas été close.';
    occupe.value = false;          // réussie, la clôture ne se rejoue pas : la fenêtre attend la relecture, son bouton éteint
  }
}
const depart = JSON.stringify([v, derogations]);
const sortie = ref(false);
/** Fermer par Échap ou « Annuler » : la saisie d'une séance ne s'efface pas sans le dire. */
function quitter() {
  if (occupe.value) return;
  if (sortie.value || JSON.stringify([v, derogations]) === depart) emit('fermer');
  else sortie.value = true;
}
const cadre = ref(null);
onMounted(() => cadre.value?.focus?.());
</script>

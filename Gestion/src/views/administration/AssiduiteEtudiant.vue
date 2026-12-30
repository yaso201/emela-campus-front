<template>
  <!-- S1 — MANDAT-39, lot 16 (T4-18, T4-19) : l'assiduité d'un étudiant sur le semestre choisi, et le calcul de son seuil de congés. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" :aria-label="'Assiduité' + (qui ? ' — ' + qui.student_name : ' d’un étudiant')">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ qui ? qui.student_name : 'Assiduité d’un étudiant' }}</h3>
        <p class="mt-1 text-body-sm text-ln-gray-600">{{ term ? term.label : 'Aucun semestre choisi' }}{{ qui ? ' · ' + qui.student : '' }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <PeopleSearch v-if="!student" id="assiduite-etudiant" kind="student" label="Étudiant" :selected="qui?.student || ''" @pick="choisir" />
        <p v-if="!term" class="text-body-sm text-ln-gray-700">Choisissez le semestre, en haut de la page.</p>
        <BlockState v-else-if="qui && state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="5" :row-height="28"
                    title="L’assiduité ne se lit pas" :message="error?.message || 'La lecture a échoué.'" @retry="relire" />
        <template v-else-if="qui && data">
          <p v-if="!data.total" class="text-body-sm text-ln-gray-700">Aucune présence dans les groupes de ce semestre.</p>
          <dl v-else class="divide-y divide-ln-gray-100 text-body-sm">
            <div v-for="[nom, valeur] in lignesDeSynthese(data)" :key="nom" class="flex justify-between gap-4 py-2">
              <dt class="text-ln-gray-600">{{ nom }}</dt><dd class="font-semibold text-ln-gray-900">{{ valeur }}</dd>
            </div>
          </dl>
          <StateBanner v-for="s in seuilsFranchis(data, rules)" :key="s" variant="warning" lead="Seuil franchi." :text="s" />
        </template>
        <div role="status" aria-live="polite">
          <StateBanner v-if="fait" variant="success" lead="Calcul fait." :text="fait" />
          <StateBanner v-if="refus" variant="error" lead="Calcul refusé." :text="refus" />
        </div>
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-600">{{ qui ? manqueAuCalcul(term) : 'Choisissez l’étudiant.' }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Fermer</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !qui || !!manqueAuCalcul(term)" @click="calculer">Calculer le seuil de congés</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { lignesDeSynthese, manqueAuCalcul, resultatDuCalcul, seuilsFranchis } from './seuil.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { computeThresholdReviews, getAttendanceSummary } from '../../api/socle.js';

const props = defineProps({
  student: { type: Object, default: null }, // { student, student_name } ; absent : on le cherche
  term: { type: Object, default: null },    // le semestre du bandeau : { id, label, start, end }
  rules: { type: Array, default: () => [] },  // [{ key, threshold, text }]
});
const emit = defineEmits(['cancel', 'change']);
const { state, data, error, load } = useResource(getAttendanceSummary, { isEmpty: () => false });
const { busy, jouer } = useActe();
const qui = ref(props.student);
const fait = ref('');
const refus = ref('');
const relire = () => (qui.value && props.term ? load({ student: qui.value.student, academic_term: props.term.id }) : undefined);
function choisir(s) { qui.value = s; fait.value = ''; refus.value = ''; relire(); }
async function calculer() {
  fait.value = ''; refus.value = '';
  try {
    await jouer(async () => {
      const out = await computeThresholdReviews({ student: qui.value.student, start_date: props.term.start, end_date: props.term.end });
      fait.value = resultatDuCalcul(out, qui.value.student_name);
      if (out.created) emit('change');
    }, relire);
  } catch (e) { refus.value = e.message || 'Refusé.'; }
}
onMounted(relire);
</script>

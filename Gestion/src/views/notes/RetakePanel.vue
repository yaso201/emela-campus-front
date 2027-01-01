<template>
  <div class="flex flex-col gap-4">
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="reload">
      <label class="flex flex-col gap-1 text-caption font-semibold text-ln-gray-700">Code du module
        <input v-model="course" type="text" class="h-9 w-[160px] rounded-sm-ln border border-ln-gray-300 px-2 font-mono text-body-sm" />
      </label>
      <p class="text-caption text-ln-gray-600">Semestre : <b class="font-semibold text-ln-gray-900">{{ data?.academic_term || term || '…' }}</b></p>
      <button type="submit" class="ln-btn-secondary" :disabled="!course.trim() || !term">Lire les candidats</button>
      <p v-if="data" class="ml-auto text-caption text-ln-gray-600">
        <template v-if="data.course_name">{{ data.course_name }} · </template>
        <b class="font-semibold text-ln-gray-900">{{ data.eligible_count }}</b>
        {{ data.eligible_count >= 2 ? 'éligibles' : 'éligible' }} sur {{ data.rows.length }}
      </p>
    </form>

    <!-- P21 (PC1B) : quand une même phrase ferme toutes les lignes (le jury clos), elle se dit UNE fois, ici. -->
    <StateBanner v-if="allBlocked" variant="warning" lead="Saisie fermée." :text="data.rows[0].blocked_reason" />
    <StateBanner v-if="done" variant="success" lead="Note enregistrée." :text="done" />
    <StateBanner v-if="actError" variant="warning" lead="Saisie refusée." :text="actError" />
    <!-- MANDAT-33 (relecture G4, constat 6) : le champ changé sans relecture — l'acte est gris, la raison dite. Hors
         de la chaîne d'états ci-dessous, et toujours montée pour s'annoncer. -->
    <p role="status" class="text-caption text-ln-gray-600"><template v-if="state === 'ready' && moduleLu && !listeDuChamp">
      La liste est celle du module <b class="font-semibold text-ln-gray-900">{{ moduleLu }}</b> : lisez les candidats
      du module saisi avant d’enregistrer une note.</template></p>

    <p v-if="!course.trim() && state !== 'ready'" class="text-caption text-ln-gray-500">
      Saisissez le code d’un module pour lire ses candidats au rattrapage.
    </p>
    <BlockState v-else-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Les candidats ne se lisent pas' : 'Aucun candidat'"
                :message="state === 'error' ? erreur : 'Aucun résultat d’UE ne porte ce module pour ce semestre.'"
                :rows="5" :row-height="44" @retry="reload" />
    <div v-else class="overflow-x-auto rounded-md-ln border border-ln-gray-200">
      <table class="w-full border-collapse text-body-sm">
        <thead>
          <tr>
            <th :class="headTh" class="!text-left">Étudiant</th>
            <th :class="headTh">Module (session principale)</th>
            <th :class="headTh">UE</th>
            <th :class="headTh" class="!text-left">Rattrapage</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in data.rows" :key="r.ue_result" class="align-top" :class="r.eligible ? '' : 'bg-ln-gray-50'">
            <td :class="bodyTd" class="!text-left">
              <b class="font-semibold text-ln-gray-900">{{ r.student_name }}</b>
              <span class="block font-mono text-[11.5px] text-ln-gray-500">{{ r.student }}</span>
            </td>
            <td :class="bodyTd">
              {{ num(r.retake_posted ? r.original_grade : r.module_average) }}
              <span v-if="r.retake_posted" class="block text-caption text-ln-gray-500">après rattrapage : {{ num(r.module_average) }}</span>
            </td>
            <td :class="bodyTd">
              {{ num(r.ue_average) }}
              <span class="block text-caption text-ln-gray-500">{{ r.ue_name || r.course_ue }} · {{ r.ue_validated ? 'validée' : 'non validée' }}</span>
            </td>
            <td :class="bodyTd" class="max-w-[420px] !whitespace-normal !text-left">
              <template v-if="r.eligible && can('control:grades')">
                <div class="flex items-center gap-2">
                  <input v-model="grades[r.ue_result]" type="number" min="0" max="20" step="any" placeholder="/20"
                         :aria-label="'Note de rattrapage — ' + r.student_name"
                         class="h-9 w-[90px] rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm" />
                  <button v-if="confirmer !== r.ue_result" type="button" class="ln-btn-primary"
                          :disabled="busy || !listeDuChamp || grades[r.ue_result] === undefined || grades[r.ue_result] === ''"
                          @click="demanderConfirmation(r)">Enregistrer…</button>
                </div>
                <div v-if="confirmer === r.ue_result" class="mt-2 rounded-sm-ln border border-ln-blue-200 bg-ln-blue-50 p-2"
                     role="group" :aria-label="'Confirmer la note de rattrapage de ' + r.student_name">
                  <p class="text-caption text-ln-gray-900">
                    <b class="font-semibold">{{ num(grades[r.ue_result]) }}/20</b> au rattrapage pour {{ r.student_name }},
                    module <b class="font-semibold">{{ moduleLu }}</b> :
                    la note est définitive (une seule session, Art. 26.1) ; la meilleure des deux est retenue (Art. 29.1), et l’UE est recalculée.
                  </p>
                  <div class="mt-2 flex flex-wrap justify-end gap-2">
                    <button type="button" class="ln-btn-secondary" @click="confirmer = ''">Revenir</button>
                    <button type="button" class="ln-btn-primary" :disabled="busy || !listeDuChamp" @click="record(r)">Confirmer la note</button>
                  </div>
                </div>
                <p v-else class="mt-1 text-caption text-ln-gray-500">Une seule session (Art. 26.1). La meilleure des deux notes est retenue (Art. 29.1).</p>
              </template>
              <p v-else-if="r.eligible" class="text-caption text-ln-gray-600">Éligible — la saisie revient au responsable de la scolarité.</p>
              <p v-else-if="allBlocked" class="text-caption text-ln-gray-500">Fermée (voir ci-dessus).</p>
              <!-- La phrase de la garde de la saisie, telle que le serveur la rend : jamais une règle redite à l'écran. -->
              <p v-else class="text-caption leading-relaxed text-ln-gray-600">{{ r.blocked_reason }}</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
/**
 * MANDAT-14 (G-M3, C6 ; étape 11) — saisir les notes de rattrapage d'un module. Les candidats et la raison de chaque
 * refus viennent du serveur (`list_retake_candidates`, la règle même de la saisie) ; « jury clos » est SA phrase.
 * Le semestre est celui du contexte ; `?module=` ouvre un module donné.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { StateBanner, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { listRetakeCandidates, recordRetakeGrade } from '../../api/retake.js';

const { can } = useSession();
const { params } = useAcademicContext();
const res = useResource(listRetakeCandidates, { isEmpty: (d) => !d?.rows?.length });
const state = res.state;
// Conception (lot 7 bis) : en erreur, le bloc dit l'erreur et la phrase du serveur — pas la phrase de l'état vide.
const erreur = computed(() => res.error.value?.message || 'La lecture a échoué.');

const data = computed(() => res.data.value);
const course = ref(new URLSearchParams(location.search).get('module') || '');
// Le semestre du contexte : `params.term` (l'identifiant de l'Academic Term), jamais une clé fabriquée.
const term = computed(() => params.value?.term || '');
/**
 * MANDAT-33 (relecture G4 des lots B et C, constat 6) : la note part sur le module de la liste LUE, jamais sur le champ
 * vivant — modifié sans relire, il envoyait une note définitive (une seule session) sur un autre module, que le serveur
 * accepte pour la même UE. Le champ modifié sans relecture grise l'acte, et la confirmation nomme le module.
 */
const moduleLu = computed(() => res.dataParams.value?.course || '');
const listeDuChamp = computed(() => memeContexte(res.dataParams.value, { course: course.value.trim(), academic_term: term.value }));
const grades = reactive({});
const busy = ref(false);
const done = ref('');
const actError = ref('');
const allBlocked = computed(() => data.value?.rows?.length && data.value.rows.every((r) => !r.eligible)
  && new Set(data.value.rows.map((r) => r.blocked_reason)).size === 1);
// P16 : la virgule décimale.
// S2 — MANDAT-41, lot 23 (DEC-358) : une note se lit à deux décimales, celles du seuil.
const num = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : aucun appel sans semestre — à froid, il partait sans, et le serveur
// répondait « Semestre inconnu » jusqu'à un geste.
function reload() {
  if (!course.value.trim() || !term.value) return undefined;
  return res.load({ course: course.value.trim(), academic_term: term.value });
}
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : un changement de semestre relit les candidats de ce semestre, et ferme
// une confirmation ouverte sur l'autre.
watch(term, () => { confirmer.value = ''; done.value = ''; actError.value = ''; reload(); });
// Conception (lot 7 bis, D-2 ; écart E-3.8 du rapport) : la note est contrôlée AVANT l'envoi (0 à 20, au quart de point,
// comme le champ le dit), puis l'acte, irréversible à l'écran (une session unique, Art. 26.1), passe par une
// confirmation qui dit l'effet. Le serveur reste le juge : sa phrase s'affiche s'il refuse.
const confirmer = ref('');
function noteValide(v) {
  if (v === undefined || v === null || v === '') return false;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 20 && Math.round(n * 4) === n * 4;
}
function demanderConfirmation(r) {
  actError.value = ''; done.value = '';
  if (!noteValide(grades[r.ue_result])) {
    actError.value = 'La note de rattrapage va de 0 à 20, au quart de point près.';
    return;
  }
  confirmer.value = r.ue_result;
}
const { jouer } = useActe(busy);
async function record(r) {
  confirmer.value = '';
  done.value = ''; actError.value = '';
  if (!listeDuChamp.value) return;
  const module = moduleLu.value;
  try {
    await jouer(async () => {
      await recordRetakeGrade({ ue_result: r.ue_result, course: module, retake_grade: grades[r.ue_result] });
      done.value = `${r.student_name} : ${num(grades[r.ue_result])}/20 au rattrapage — le module et l’UE sont recalculés.`;
      delete grades[r.ue_result];
    }, reload);
  } catch (e) { actError.value = e.message; }
}
onMounted(reload);
</script>

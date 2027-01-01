<template>
  <section v-if="state !== 'denied'" class="mb-5 overflow-hidden rounded-md-ln border border-ln-gray-200" aria-label="Résultats d'une cohorte">
    <header class="flex flex-wrap items-end gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <div class="mr-auto">
        <h2 class="text-h2 text-ln-gray-900">Résultats d’une cohorte, avant le jury</h2>
        <p class="mt-0.5 text-caption text-ln-gray-500">
          Le moteur calcule les résultats de semestre de la cohorte ; le jury délibère ensuite sur eux.
        </p>
      </div>
      <label class="flex min-w-0 max-w-full flex-col gap-1 text-caption font-semibold text-ln-gray-700">Filière
        <select v-model="program" class="h-9 max-w-full rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm">
          <option v-for="p in programs" :key="p.name" :value="p.name">{{ p.program_name || p.name }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1 text-caption font-semibold text-ln-gray-700">Niveau
        <select v-model="level" class="h-9 rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm">
          <option v-if="!levels.length" value="">Aucun niveau</option>
          <option v-for="l in levels" :key="l.name" :value="l.name">{{ l.level_name || l.name }}</option>
        </select>
      </label>
      <p v-if="data?.academic_term" class="text-caption text-ln-gray-600">Semestre : <b class="font-semibold text-ln-gray-900">{{ data.academic_term }}</b></p>
      <!-- Règle 3 : le calcul n'est offert qu'à qui le porte (`deliberate` et `can_compute` du serveur). -->
      <button v-if="can('deliberate') && data?.can_compute && cohorteDuContexte" type="button" class="ln-btn-primary" :disabled="busy" @click="compute">
        {{ busy ? 'Calcul…' : data.counts.recompute ? 'Recalculer les résultats' : 'Calculer les résultats' }}
      </button>
    </header>

    <StateBanner v-if="done" variant="success" lead="Calcul fait." :text="done" class="m-4" />
    <StateBanner v-if="actError" variant="warning" lead="Calcul refusé." :text="actError" class="m-4" />
    <StateBanner v-if="sansSemestre" variant="info" lead="Choisissez un semestre." text="Les résultats d’une cohorte se lisent semestre par semestre : prenez-le dans le bandeau." class="m-4" />
    <StateBanner v-else-if="manque" variant="info" lead="Rien à calculer." :text="manque" class="m-4" />
    <BlockState v-else-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Les résultats ne se lisent pas' : 'Aucun étudiant dans la cohorte'"
                :message="state === 'error' ? erreur : 'Personne n’a de résultat d’UE de ce programme, à ce niveau, ce semestre.'"
                :rows="4" :row-height="44" @retry="reload" />
    <template v-else>
      <!-- S2 — MANDAT-41, lot 26 : ce qui manque avant le jury, nommé. -->
      <StateBanner v-if="manques" variant="warning" :lead="manques.lead" :text="manques.text" class="m-4" />
      <StateBanner v-if="absents" variant="warning" :lead="absents.lead" :text="absents.text" class="m-4" />
      <!-- P16 : des pluriels accordés ; Q18 : la filière et le niveau par leur libellé. -->
      <p class="px-4 py-2 text-caption text-ln-gray-700">
        {{ data.program_label }} · {{ data.academic_level_label || data.academic_level }} · {{ nb(data.cohort_size, 'étudiant') }} :
        <b class="font-semibold">{{ data.counts.create }}</b> à créer,
        <b class="font-semibold">{{ data.counts.recompute }}</b> à recalculer,
        <b class="font-semibold">{{ data.counts.skip }}</b> {{ data.counts.skip >= 2 ? 'écartés' : 'écarté' }}.
        <span v-for="d in data.deliberations" :key="d.name"> Délibération {{ d.name }} ({{ d.academic_term }}) : {{ d.status }}.</span>
      </p>
      <div v-if="data.rows.length" class="overflow-x-auto">
        <table class="w-full border-collapse text-body-sm">
          <thead>
            <tr>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh">Crédits du semestre</th>
              <th :class="headTh">Cumul (programme)</th>
              <th :class="headTh">MHC</th>
              <th :class="headTh">Semestre</th>
              <th :class="headTh" class="!text-left">Au calcul</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in data.rows" :key="r.student" :class="r.on_compute === 'skip' ? 'bg-ln-gray-50 text-ln-gray-500' : ''">
              <td :class="bodyTd" class="!text-left">
                <b class="font-semibold" :class="r.on_compute === 'skip' ? '' : 'text-ln-gray-900'">{{ r.student_name }}</b>
                <span class="block text-[11.5px] text-ln-gray-500"><span class="font-mono">{{ r.student }}</span> · {{ r.academic_level_label || r.academic_level }}</span>
                <span v-if="direLesManques(r)" class="block max-w-[360px] whitespace-normal text-[11.5px] leading-snug text-[var(--ln-warning-ink)]">{{ direLesManques(r) }}</span>
              </td>
              <td :class="bodyTd">{{ r.total_ects_earned === null ? '—' : credits(r.total_ects_earned) + ' / ' + credits(r.total_ects_possible) }}</td>
              <td :class="bodyTd">{{ credits(r.cumulative_ects) }}</td>
              <td :class="bodyTd">{{ r.all_mhc_validated === null ? '—' : r.all_mhc_validated ? 'validés' : 'à valider' }}</td>
              <td :class="bodyTd">
                <StatusPill v-if="r.semester_validated !== null && r.missing_grades?.length" status="incomplete" label="notes à compléter" />
                <StatusPill v-else-if="r.semester_validated !== null" :status="r.semester_validated ? 'valide' : 'incomplete'"
                            :label="r.semester_validated ? 'validé' : 'non validé'" />
                <span v-else>—</span>
              </td>
              <td :class="bodyTd" class="max-w-[320px] !whitespace-normal !text-left">
                <span v-if="r.on_compute === 'skip'" class="text-caption">Écarté — {{ r.skip_reason }}</span>
                <span v-else class="text-caption">{{ r.on_compute === 'create' ? 'Créé au calcul' : 'Recalculé' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
/**
 * MANDAT-14 (G-M2, C5 ; étape 11) — l'état d'une cohorte avant le jury, et le calcul de ses résultats de semestre.
 * La cohorte est la règle du serveur (`_cohort`, la même que le calcul) ; ce que le calcul fera de chaque ligne
 * (`on_compute`) et pourquoi il écarte (`skip_reason`) sont dits par lui. L'écran ne recompte rien : après l'acte,
 * il relit l'état.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { computeSemesterResults, listSemesterResults } from '../../api/cohort.js';
import { listPrograms, getProgram } from '../../api/structure.js';
import { credits } from './credits.js';
import { bilanDesAbsents, bilanDesManques, direLesManques } from './notesManquantes.js';

const { can } = useSession();
const { params } = useAcademicContext();
// R-1 (lot 7 bis) : le panneau est l'en-tête de la page du jury, que le RF lit (liste des jurys) sans lire les résultats
// d'une cohorte : son refus reste LOCAL, et le panneau ne s'affiche pas — la page du jury reste la sienne.
const res = useResource(listSemesterResults, { isEmpty: (d) => !d?.rows?.length && !d?.without_result?.length, localDenial: true });
const state = res.state;
// Conception (lot 7 bis) : en erreur, le bloc dit l'erreur et la phrase du serveur — pas la phrase de l'état vide.
const erreur = computed(() => res.error.value?.message || 'La lecture a échoué.');

const data = computed(() => res.data.value);
const manques = computed(() => bilanDesManques(data.value?.rows));
const absents = computed(() => bilanDesAbsents(data.value?.without_result,
  ['Aucune de ses moyennes n’est validée ce semestre : ce dossier reste hors du calcul.', 'Aucune de leurs moyennes n’est validée ce semestre : ces dossiers restent hors du calcul.']));
const programs = ref([]);
const levels = ref([]);
const program = ref('');
const level = ref('');
const busy = ref(false);
const done = ref('');
const actError = ref('');
// Conception (lot 7 bis) : sans filière lisible ni niveau, le calcul n'est jamais chargé — l'écran le DIT au lieu d'un
// squelette sans fin.
const manque = ref('');
// S1 — MANDAT-40, lot 42 : sans semestre au bandeau, la lecture partait quand même et le serveur refusait « Le semestre None ».
const sansSemestre = computed(() => !params.value?.term);
const nb = (n, mot) => `${n} ${n >= 2 ? mot + 's' : mot}`;

async function loadLevels() {
  if (!program.value) { levels.value = []; level.value = ''; return; }
  try { levels.value = (await getProgram(program.value))?.levels || []; } catch (e) {
    levels.value = [];
    manque.value = `La filière ne se lit pas : ${e.message}`;
    return;
  }
  if (!levels.value.some((l) => l.name === level.value)) level.value = levels.value[0]?.name || '';
  manque.value = levels.value.length ? '' : 'Cette filière n’a pas de niveau : aucune cohorte à calculer.';
}
function reload() {
  // Le contexte rend `{academic_year, term}` (`useAcademicContext`) : le semestre est `term`.
  if (!level.value || sansSemestre.value) return undefined;
  return res.load({ academic_level: level.value, academic_term: params.value?.term,
    academic_year: params.value?.academic_year });
}
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : « Recalculer » ne vise que la cohorte MONTRÉE, et seulement si elle est
// celle du niveau choisi et du contexte du bandeau. Avant, il envoyait l'année du contexte vivant avec le semestre de
// la cohorte lue — deux années différentes après un changement de contexte, que l'écran ne relisait pas.
const cohorteDuContexte = computed(() => memeContexte(res.dataParams.value, {
  academic_level: level.value, academic_term: params.value?.term, academic_year: params.value?.academic_year,
}));
const { jouer } = useActe(busy);
async function compute() {
  done.value = ''; actError.value = '';
  if (!cohorteDuContexte.value) return;
  const lue = res.dataParams.value;
  const semestreLu = data.value?.academic_term || lue.academic_term;
  // Le calcul porte sur la cohorte LUE (même niveau, même semestre) ; son année est celle du contexte, que
  // `cohorteDuContexte` vient de vérifier égale à celle de la lecture (la clé de contexte vient de `params`).
  const envoi = { academic_level: lue.academic_level, academic_term: semestreLu,
    academic_year: params.value?.academic_year };
  try {
    await jouer(async () => {
      const out = await computeSemesterResults(envoi);
      done.value = `${nb(out.created || 0, 'résultat')} ${out.created >= 2 ? 'créés' : 'créé'}, `
        + `${out.recomputed || 0} ${out.recomputed >= 2 ? 'recalculés' : 'recalculé'} ; `
        + `${nb((out.skipped || []).length, 'étudiant')} ${(out.skipped || []).length >= 2 ? 'écartés' : 'écarté'}.`;
    }, reload);
  } catch (e) { actError.value = e.message; }
}
watch(program, async () => { await loadLevels(); reload(); });
watch(level, reload);
// MANDAT-33 : le panneau relit au changement d'année ou de semestre (il ne le faisait pas).
watch(params, () => { done.value = ''; actError.value = ''; reload(); });
onMounted(async () => {
  try { programs.value = (await listPrograms({}))?.filter?.((p) => p.custom_is_active !== 0) || []; } catch (e) {
    programs.value = [];
    manque.value = `Les filières ne se lisent pas : ${e.message}`;
    return;
  }
  program.value = programs.value[0]?.name || '';
  if (!program.value) manque.value = 'Aucune filière active : aucune cohorte à calculer.';
});
</script>

<template>
  <!-- S1 — MANDAT-39, lot 7 : valider les moyennes de module. La proposition, l'absence et son règlement viennent du
       serveur ; la personne coche, ajuste s'il le faut avec un motif, et valide. Rien ne part sans une case cochée. -->
  <div>
    <StateBanner v-if="fait" variant="success" lead="Moyennes enregistrées." :text="fait" />
    <StateBanner v-if="reste" variant="info" lead="Sans effet." :text="reste" />
    <StateBanner v-if="actError" variant="error" lead="Rien n’a été enregistré." :text="actError" />

    <!-- S2 — MANDAT-41, lot 8 (D14) : avant le jury, relire tout ce qui s'écarte du calcul. -->
    <div class="mb-3 inline-flex overflow-hidden rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Moyennes montrées">
      <button v-for="o in [{ v: false, l: 'À valider, par module' }, { v: true, l: 'Ajustées à la main' }]" :key="o.l" type="button" :aria-pressed="ajustees === o.v" :disabled="busy"
              class="h-[32px] px-3 text-caption font-semibold" :class="ajustees === o.v ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'" @click="ajustees = o.v">{{ o.l }}</button>
    </div>
    <MoyennesAjustees v-if="ajustees" />
    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_1fr]">
      <div>
      <label for="moyennes-recherche" class="text-body-sm font-semibold text-ln-gray-900">Module ou groupe</label>
      <input id="moyennes-recherche" v-model="texte" type="search" autocomplete="off" :disabled="busy"
             class="mb-1 mt-1 h-9 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" @input="programmer" />
      <p class="mb-2 text-caption text-ln-gray-600" role="status">{{ liste.data.value?.truncated ? 'Les ' + file.length + ' plus récents seulement : cherchez un module ou un groupe pour voir les autres.' : '' }}</p>
      <WorkQueue title="Modules aux notes intégrées" :items="file" :selected-id="choisi"
                 :total="file.length" :state="liste.state.value === 'denied' ? 'loading' : liste.state.value"
                 :state-title="liste.state.value === 'error' ? 'Les modules ne se lisent pas' : texte.trim() ? 'Aucun module ne porte ce nom' : 'Aucun module à valider'"
                 :state-message="liste.state.value === 'error' ? erreurDe(liste) : 'Une moyenne se propose dès qu’une première composante est intégrée, à l’onglet du contrôle.'"
                 @select="choisi = $event" @retry="relireListe" />
      </div>

      <section v-if="module && lu" :aria-label="'Moyennes de ' + lu.course_name">
        <div class="mb-3">
          <h2 class="text-h3 text-ln-gray-900">{{ (module.module_code || module.course) + ' — ' + lu.course_name }}</h2>
          <p class="mt-1 text-caption text-ln-gray-600">{{ sousTitre }}</p>
        </div>
        <StateBanner v-if="lu.waiting.length" variant="warning" lead="Des notes attendent encore au contrôle."
                     :text="lu.waiting.map(composante).join(', ') + ' : intégrez-les d’abord, la proposition en tiendra compte.'" />
        <StateBanner v-else-if="sansNote.length" variant="warning" lead="Une composante n’a aucune note dans ce groupe."
                     :text="sansNote.join(', ') + ' : la proposition reste incomplète pour tous tant qu’elle n’est pas intégrée.'" />
        <StateBanner v-if="lu.duplicated_components.length" variant="warning" lead="Deux soumissions intégrées pour une même composante."
                     :text="lu.duplicated_components.map(composante).join(', ') + ' : le calcul l’écarte et la proposition reste incomplète. Tranchez, avec un motif.'" />
        <StateBanner v-if="toutFerme" variant="info" lead="Validation fermée." :text="toutFerme" />

        <BlockState v-if="!lu.rows.length" state="empty" title="Aucun étudiant dans ce groupe" message="Le groupe n’a plus d’étudiant actif." />
        <div v-else class="overflow-x-auto rounded-md-ln border border-ln-gray-200">
          <table class="w-full border-collapse text-body-sm">
            <thead>
              <tr>
                <th :class="headTh" class="!text-left"><span class="sr-only">À valider</span></th>
                <th :class="headTh" class="!text-left">Étudiant</th>
                <th :class="headTh">Proposée</th>
                <th :class="headTh" class="!text-left">À valider</th>
                <th :class="headTh" class="!text-left">En place</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in lignes" :key="r.student" class="align-top" :class="r.locked_reason ? 'bg-ln-gray-50' : ''">
                <td :class="bodyTd" class="!py-2 !text-left">
                  <input v-if="!r.locked_reason && peut" v-model="saisies[r.student].choisi" type="checkbox" class="mt-1 h-4 w-4" :disabled="busy"
                         :aria-label="'Valider la moyenne de ' + r.student_name" />
                </td>
                <td :class="bodyTd" class="!py-2 !text-left">
                  <b class="font-semibold text-ln-gray-900">{{ r.student_name }}</b>
                  <span class="block text-caption text-ln-gray-500"><span class="font-mono text-[11.5px]">{{ r.student }}</span>{{ r.academic_status && r.academic_status !== 'ACT' ? ' · ' + r.academic_status_label : '' }}</span>
                </td>
                <td :class="bodyTd" class="!py-2 max-w-[260px] !whitespace-normal">
                  <template v-if="r.status === 'complete'">{{ num(r.proposed_average) }}</template>
                  <template v-else>
                    <StatusPill status="incomplete" label="Incomplète" />
                    <span class="mt-1 block text-left text-caption text-ln-gray-600">Manque : {{ r.missing.map(manquante).join(', ') }}. {{ variantes(r) }}</span>
                  </template>
                </td>
                <td :class="bodyTd" class="!py-2 min-w-[230px] !whitespace-normal !text-left">
                  <p v-if="r.locked_reason" class="text-caption text-ln-gray-600">{{ toutFerme ? 'Fermée (voir ci-dessus).' : r.locked_reason }}</p>
                  <template v-else-if="peut">
                    <input v-model="saisies[r.student].moyenne" type="text" inputmode="decimal" placeholder="/20" :disabled="busy"
                           :aria-label="'Moyenne à valider — ' + r.student_name" :aria-invalid="saisies[r.student].choisi && !moyenneValable(saisies[r.student].moyenne)"
                           class="h-9 w-[90px] rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm" @input="saisies[r.student].choisi = true" />
                    <input v-if="motifRequis(r, saisies[r.student].moyenne)" v-model="saisies[r.student].motif" type="text" :disabled="busy"
                           placeholder="Motif, obligatoire" :aria-label="'Motif — ' + r.student_name"
                           class="mt-2 block h-9 w-full rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm" />
                    <!-- S2 — MANDAT-41, lot 33 : la correction accordée à l'enseignant ; le calcul ne la porte pas, la personne la reprend. -->
                    <p v-if="r.corrections?.length" class="mt-2 text-caption text-ln-gray-900"><b class="font-semibold">Correction accordée</b> : {{ corrections(r) }}.
                      <template v-if="r.corrected_average != null"> Avec elle, {{ num(r.corrected_average) }}.</template>
                      <button type="button" class="ml-1 font-semibold text-ln-blue-700 underline" :disabled="busy" @click="saisies[r.student] = reprendre(r, saisies[r.student])">Reprendre</button></p>
                    <p v-if="saisies[r.student].choisi && manque(r, saisies[r.student])" class="mt-1 text-caption font-semibold text-ln-error">Il manque {{ manque(r, saisies[r.student]) }}.</p>
                  </template>
                </td>
                <td :class="bodyTd" class="!py-2 max-w-[240px] !whitespace-normal !text-left">
                  <template v-if="r.current">
                    <b class="font-semibold text-ln-gray-900">{{ num(r.current.module_average) }}</b>{{ r.current.is_retake_result ? ' au rattrapage' : r.current.is_adjusted ? ', ajustée' : '' }}
                    <span class="block text-caption text-ln-gray-600">{{ trace(r.current) }}</span>
                  </template>
                  <span v-else class="text-ln-gray-500">Pas encore validée</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="peut && !toutFerme && lu.rows.length" class="mt-3 flex flex-wrap items-center gap-3">
          <button v-if="attendues.length" type="button" class="ln-btn-secondary" :disabled="busy" @click="cocherTout">Cocher les propositions complètes ({{ attendues.length }})</button>
          <p class="ml-auto text-caption text-ln-gray-600" role="status">{{ bloquees ? bloquees + (bloquees > 1 ? ' lignes cochées à compléter.' : ' ligne cochée à compléter.') : '' }}</p>
          <button type="button" class="ln-btn-primary" :disabled="busy || !aEnvoyer.length || bloquees > 0" @click="valider">
            {{ aEnvoyer.length > 1 ? 'Valider ' + aEnvoyer.length + ' moyennes' : 'Valider la moyenne' }}
          </button>
        </div>
      </section>

      <BlockState v-else-if="module" :state="detail.state.value === 'error' ? 'error' : 'loading'" title="Les moyennes ne se lisent pas"
                  :message="erreurDe(detail)" :rows="6" :row-height="48" @retry="relireDetail" />
      <section v-else-if="liste.state.value === 'ready'" class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez un module</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">Chaque ligne est un module et un groupe.</p>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-39, lot 7. `get_module_averages` propose, `validate_module_average` écrit (DEC-299) : le motif est dû
 * dès que la moyenne s'écarte de la proposition ou que celle-ci est incomplète. Le lot part entier ou pas du tout : le
 * serveur annule tout au premier refus. La validation vise le module LU (`detail.dataParams`), jamais la sélection vivante.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { WorkQueue, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import MoyennesAjustees from './MoyennesAjustees.vue';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { lienDirect } from '../../composables/useFiche.js';
import { listModuleAverages, getModuleAverages, validateModuleAverage } from '../../api/grades.js';
import {
  aCocher, composante, corrections, decisions, etatModule, incompletes, jamaisNotees, manquante, manque, motifRequis, moyenneValable, num, phraseValidation, reprendre, saisiesInitiales, variantes,
} from './moyennes.js';

const { can } = useSession();
const { params } = useAcademicContext();
const peut = computed(() => can('control:grades'));
const liste = useResource(listModuleAverages);
const detail = useResource(getModuleAverages, { isEmpty: (d) => !d });
const erreurDe = (res) => res.error.value?.message || 'La lecture a échoué.';

const cle = (m) => m.course + '|' + m.student_group;
const choisi = ref(null);
const ajustees = ref(false);
const modules = computed(() => liste.data.value?.items || []);
const module = computed(() => modules.value.find((m) => cle(m) === choisi.value) || null);
const cible = computed(() => (module.value ? { course: module.value.course, student_group: module.value.student_group } : {}));
// Une relecture en échec garde la donnée d'avant (`useResource`) : elle ne se montre pas, l'erreur se dit.
const lu = computed(() => (detail.state.value === 'ready' && memeContexte(detail.dataParams.value, cible.value) ? detail.data.value : null));

const file = computed(() => modules.value.map((m) => ({
  id: cle(m), title: (m.module_code || m.course) + ' — ' + m.course_name,
  subtitle: m.student_group + ' · ' + m.integrated.join(', ') + ' intégré' + (m.integrated.length > 1 ? 's' : '')
    + (m.waiting.length ? ' · ' + m.waiting.join(', ') + ' au contrôle' : ''),
  ...etatModule(m),
})));

const saisies = ref({});
// Les lignes montrées sont celles dont la saisie existe : la donnée et sa saisie arrivent ensemble.
const lignes = computed(() => (lu.value?.rows || []).filter((r) => saisies.value[r.student]));
watch(lu, (d) => { saisies.value = saisiesInitiales(d?.rows); }, { immediate: true, flush: 'sync' });
const attendues = computed(() => aCocher(lu.value?.rows).filter((r) => !saisies.value[r.student]?.choisi));
const aEnvoyer = computed(() => decisions(lignes.value, saisies.value));
const bloquees = computed(() => incompletes(lignes.value, saisies.value).length);
function cocherTout() { for (const r of attendues.value) saisies.value[r.student].choisi = true; }

const sansNote = computed(() => jamaisNotees(lu.value?.rows).filter(() => !lu.value.duplicated_components.length));

// Une même raison sur toutes les lignes (le jury clos) se dit une fois.
const toutFerme = computed(() => {
  const raisons = new Set((lu.value?.rows || []).map((r) => r.locked_reason || ''));
  return raisons.size === 1 ? [...raisons][0] : '';
});
const sousTitre = computed(() => [module.value.student_group, lu.value.academic_term,
  lu.value.rows.filter((r) => r.current).length + ' sur ' + lu.value.rows.length + ' en place'].filter(Boolean).join(' · '));
const trace = (c) => [c.validated_by && 'par ' + c.validated_by, c.validated_at && 'le ' + c.validated_at.slice(0, 10).split('-').reverse().join('/'),
  c.adjustment_reason && 'motif : ' + c.adjustment_reason].filter(Boolean).join(', ');

const { busy, jouer } = useActe();
const fait = ref('');
const reste = ref('');
const actError = ref('');
function taire() { fait.value = ''; reste.value = ''; actError.value = ''; }

const texte = ref('');
let minuteur = null;
const relireListe = () => (params.value.academic_year
  ? liste.load({ academic_year: params.value.academic_year, query: texte.value.trim() }) : undefined);
function programmer() { clearTimeout(minuteur); minuteur = setTimeout(relireListe, 250); }
onBeforeUnmount(() => clearTimeout(minuteur));
const relireDetail = () => (module.value ? detail.load({ ...cible.value }) : undefined);

async function valider() {
  if (!lu.value || !aEnvoyer.value.length || bloquees.value) return;
  taire();
  const vise = { ...cible.value };
  const envoi = JSON.stringify(aEnvoyer.value);
  const noms = Object.fromEntries(lu.value.rows.map((r) => [r.student, r.student_name]));
  try {
    await jouer(() => validateModuleAverage({ ...vise, decisions: envoi }), async (out) => {
      await Promise.all([relireDetail(), relireListe()]);
      if (!memeContexte(vise, cible.value)) return;
      const p = phraseValidation(out, (s) => noms[s] || s);
      fait.value = p.fait; reste.value = p.reste;
    });
  } catch (e) { actError.value = e.message || 'Validation refusée.'; }
}

// S2 — MANDAT-41, lot 33 : « À traiter », ou la demande qu'on vient d'accepter, désigne une correction ; son module s'ouvre.
const demandee = String(lienDirect().numero || '');
onMounted(async () => {
  await relireListe();
  const m = demandee && modules.value.find((x) => x.corrections?.includes(demandee));
  if (m) choisi.value = cle(m);
});
watch(() => params.value.academic_year, () => { choisi.value = null; texte.value = ''; taire(); relireListe(); });
watch(choisi, () => { taire(); relireDetail(); });
</script>

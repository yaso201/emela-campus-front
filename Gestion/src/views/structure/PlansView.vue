<template>
  <div>
    <StructureTabs />
    <header class="mb-4 flex flex-wrap items-start gap-4">
      <div class="mr-auto">
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Plans de groupes</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Plans de groupes</h1>
        <p class="mt-1 max-w-3xl text-body-sm text-ln-gray-500">
          Pour l’effectif attendu, les groupes et les séances que chaque module demande. Sans plan, un module n’entre pas dans la couverture du service de la filière.
        </p>
      </div>
      <ProgramPicker />
    </header>

    <div v-if="fait" ref="message" class="scroll-mt-24">
      <StateBanner :variant="fait.ok ? 'success' : 'warning'" :lead="fait.lead" :text="fait.texte" />
    </div>
    <p v-if="etat === 'ready'" class="mb-3 text-body-sm text-ln-gray-700">
      <template v-if="sansPlan"><b class="font-semibold">{{ sansPlan }}</b> module{{ sansPlan > 1 ? 's' : '' }} sans plan sur {{ modules.length }}.</template>
      <template v-else>Tous les modules ont leur plan.</template>
      <template v-if="depasses"> {{ depasses }} plan{{ depasses > 1 ? 's' : '' }} à recalculer : la maquette a changé depuis.</template>
    </p>

    <DenseTable :state="etat" :row-height="44" max-height="none"
                :state-title="etat === 'error' ? 'Les plans ne se lisent pas' : 'Aucun module'"
                :state-message="etat === 'error' ? lecture.error.value?.message : 'Les unités de cette filière n’ont pas encore de module.'"
                @retry="lire">
      <template #head>
        <tr>
          <th :class="[headTh, stuckTh]" class="!text-left">Module</th>
          <th :class="headTh">Effectif</th>
          <th v-for="t in types" :key="t.key" :class="headTh">{{ t.label }}</th>
          <th :class="headTh">Service</th>
          <th :class="headTh" class="!text-left">État</th>
          <th :class="headTh"><span class="sr-only">Actes</span></th>
        </tr>
      </template>
      <template #body>
        <template v-for="l in lignes" :key="l.key">
        <tr>
          <td :class="[bodyTd, stuckTd]" class="!whitespace-normal py-1.5 !text-left">
            <span class="font-mono text-[11.5px] text-ln-gray-500">{{ l.m.module_code }}</span> {{ l.m.course_name }}
            <span class="block text-caption text-ln-gray-500">{{ l.m.ue_name }}</span>
          </td>
          <td :class="bodyTd">
            {{ l.plan ? l.plan.student_count : '—' }}
            <span v-if="l.m.enrolled !== null && l.m.enrolled !== l.plan?.student_count" class="block text-caption text-ln-gray-500">{{ inscrits(l.m.enrolled) }}</span>
          </td>
          <td v-for="t in types" :key="t.key" :class="bodyTd">
            <template v-if="l.plan?.counts[t.key].groups && prevu(l.m, l.plan, t)">
              {{ pluriel(l.plan.counts[t.key].groups, 'groupe') }}
              <span class="block text-caption text-ln-gray-500">{{ pluriel(l.plan.counts[t.key].sessions, 'séance') }}</span>
            </template>
            <span v-else class="text-ln-gray-400">—</span>
          </td>
          <td :class="bodyTd">
            <template v-if="l.m.service?.expected_hours">
              <b class="font-semibold">{{ h(l.m.service.expected_hours) }}</b>
              <span class="block text-caption text-ln-gray-500">{{ h(l.m.service.planned_hours) }} placées</span>
            </template>
            <span v-else class="text-ln-gray-400">—</span>
          </td>
          <td :class="bodyTd" class="!text-left">
            <span class="flex flex-wrap gap-1.5"><StatusPill v-for="p in pastilles(l)" :key="p.label" v-bind="p" /></span>
          </td>
          <td :class="bodyTd">
            <span class="inline-flex gap-1.5">
              <button v-if="l.m.tracking?.length" type="button" :class="petit" :aria-expanded="ouvert === l.key" :aria-label="'Suivi des groupes de ' + l.m.course_name" @click="ouvert = ouvert === l.key ? '' : l.key">{{ ouvert === l.key ? 'Fermer' : 'Groupes' }}</button>
              <button v-if="ecrit && l.plan?.outdated" type="button" :class="petit" :disabled="busy" :aria-label="'Recalculer le plan de ' + l.m.course_name" @click="recalculer(l)">Recalculer</button>
              <button v-if="ecrit" type="button" :class="petit" :disabled="busy" :aria-label="(l.plan ? 'Modifier' : 'Créer') + ' le plan de ' + l.m.course_name" @click="ouvrir(l)">{{ l.plan ? 'Modifier…' : 'Créer le plan…' }}</button>
            </span>
          </td>
        </tr>
        <!-- S2 — MANDAT-41, lot 2 (DEC-389, R7) : placé, prévu, reste, par groupe. -->
        <tr v-if="ouvert === l.key">
          <td :colspan="types.length + 5" class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div class="sticky left-4 flex w-fit max-w-[calc(100vw-7rem)] flex-wrap items-start gap-x-8 gap-y-4" data-plans="suivi">
              <section v-for="t in l.m.tracking" :key="t.session_type" class="min-w-[17rem]">
                <h3 class="text-body-sm font-semibold text-ln-gray-900">{{ t.session_type }} · {{ h(t.allocated_hours) }} par étudiant</h3>
                <p class="mb-1.5 text-caption text-ln-gray-500">{{ servis(t) }}</p>
                <ul class="text-body-sm tabular-nums text-ln-gray-900">
                  <li v-for="g in t.groups" :key="g.student_group" class="flex justify-between gap-4 border-t border-ln-gray-200 py-1">
                    <span>{{ g.student_group_name }}<span v-if="!g.group_type" class="text-caption text-ln-warning"> · sans type</span></span>
                    <span class="whitespace-nowrap text-ln-gray-700">placé {{ h(g.placed_hours) }} · prévu {{ h(g.allocated_hours) }} · <b class="font-semibold" :class="g.remaining_hours ? 'text-ln-gray-900' : 'text-ln-gray-500'">reste {{ h(g.remaining_hours) }}</b></span>
                  </li>
                  <li v-if="!t.groups.length" class="border-t border-ln-gray-200 py-1 text-ln-gray-500">Aucun groupe n’a encore de séance.</li>
                </ul>
              </section>
            </div>
          </td>
        </tr>
        </template>
      </template>
      <template #legend>
        <span>Groupes = effectif ÷ capacité du type. Les capacités et les volumes sont ceux de la fiche du module ; le TA prend la capacité du TD.</span>
        <span>Service = heures par étudiant × groupes : ce que les enseignants du module donnent dans l’année.</span>
      </template>
    </DenseTable>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" name="plan" :title="fenetre.title" :subtitle="fenetre.l.m.course_name" :fields="fenetre.fields"
                   :footnote="fenetre.footnote" :modification="!!fenetre.l.plan" :confirm-label="fenetre.l.plan ? 'Enregistrer' : 'Créer'"
                   :refusal-lead="fenetre.l.plan ? 'Modification refusée.' : 'Création refusée.'"
                   :error="erreur" :busy="busy" @cancel="fermer" @submit="enregistrer" />
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 11 — le plan de groupes d'un module (`Module Group Plan`), qui ne se créait qu'au Desk. Le serveur
 * calcule ; l'écran dit ce qui manque au calcul et ce que la relecture rend. Le droit d'écrire vient du serveur
 * (`can_write`) : aucune clé de la matrice ne dit exactement ces rôles, et une clé voisine montrerait un bouton refusé.
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, bodyTd, headTh, stuckTd, stuckTh } from '../../components/index.js';
import ProgramPicker from '../planning/ProgramPicker.vue';
import CharpenteForm from './CharpenteForm.vue';
import StructureTabs from './StructureTabs.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useProgramScope } from '../../composables/useProgramScope.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { createGroupPlan, listGroupPlans, updateGroupPlan } from '../../api/structure.js';

const TYPES = [{ key: 'cm', label: 'CM' }, { key: 'ta', label: 'TA' }, { key: 'td', label: 'TD' }, { key: 'tp', label: 'TP' }, { key: 'pj', label: 'PJ' }];
const petit = 'h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400';

const { params } = useAcademicContext();
const { program, load: loadProgram } = useProgramScope();
const lecture = useResource(listGroupPlans, { isEmpty: (d) => !d?.modules?.length });
const lire = () => lecture.load({ program: program.value, academic_year: params.value.academic_year });
// Un refus de lecture se dit comme une erreur, jamais comme une attente.
const etat = computed(() => (lecture.state.value === 'denied' ? 'error' : lecture.state.value));

const modules = computed(() => lecture.data.value?.modules || []);
const ecrit = computed(() => !!lecture.data.value?.can_write);
// Le modèle n'interdit pas deux plans d'un même module (le Desk a pu en faire) : chacun a sa ligne.
const lignes = computed(() => modules.value.flatMap((m) => (m.plans.length ? m.plans : [null]).map((plan) => ({ key: m.course + '|' + (plan?.name || ''), m, plan }))));
// Le modèle compte des groupes pour tout type qui a une capacité, même sans une heure prévue : ceux-là ne se montrent pas.
const prevu = (m, plan, t) => m.activities.includes(t.label) || !!plan?.counts[t.key].sessions;
const types = computed(() => TYPES.filter((t) => lignes.value.some((l) => prevu(l.m, l.plan, t))));
const sansPlan = computed(() => modules.value.filter((m) => !m.plans.length).length);
const depasses = computed(() => lignes.value.filter((l) => l.plan?.outdated).length);

// S2 — MANDAT-41, lot 2 : le suivi d'un module à la fois.
const ouvert = ref('');
const h = (n) => String(Math.round(n * 100) / 100).replace('.', ',') + ' h';
const servis = (t) => (t.expected_groups ? pluriel(t.served_groups, 'groupe') + ' sur ' + t.expected_groups + (t.served_groups > 1 ? ' ont' : ' a') + ' des séances' : pluriel(t.served_groups, 'groupe') + ', sans nombre attendu');
const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const inscrits = (n) => pluriel(n, 'inscrit');
function pastilles({ m, plan }) {
  const dites = [];
  if (!plan) dites.push({ status: 'incomplete', label: 'Sans plan' });
  else dites.push(plan.outdated ? { status: 'modifiee', label: 'À recalculer' } : { status: 'valide', label: 'À jour' });
  if (!m.activities.length) dites.push({ status: 'incomplete', label: 'Aucun volume horaire' });
  else if (m.missing_capacity.length) dites.push({ status: 'incomplete', label: 'Capacité ' + m.missing_capacity.join(', ') + ' à renseigner' });
  return dites;
}

const fait = ref(null);
const message = ref(null);
const fenetre = shallowRef(null);   // { key, title, fields, footnote, l }
const erreur = ref('');
const { busy, jouer } = useActe();
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
function fermer() { fenetre.value = null; erreur.value = ''; }

function ouvrir(l) {
  fait.value = null;
  erreur.value = '';
  const { m, plan } = l;
  const annee = params.value.academic_year;
  fenetre.value = {
    l, key: l.key, title: plan ? 'Modifier le plan de groupes' : 'Créer le plan de groupes',
    footnote: m.missing_capacity.length ? 'Sans capacité ' + m.missing_capacity.join(', ') + ', ce type compte zéro groupe.' : 'Les groupes et les séances se calculent à l’enregistrement.',
    fields: [
      { key: 'student_count', label: 'Effectif attendu', type: 'number', min: 1, required: true, initial: plan ? plan.student_count : (m.enrolled || undefined),
        hint: m.enrolled === null ? '' : inscrits(m.enrolled) + ' en ' + annee + ' au niveau de l’unité, filières partagées comprises.' },
      { key: 'notes', label: 'Note', initial: plan?.notes || undefined },
    ],
  };
}

/** Ce que la relecture rend, jamais ce qui a été envoyé. */
function dire(m, nom, attendu) {
  const lu = lecture.state.value === 'ready' && modules.value.find((x) => x.course === m.course)?.plans.find((p) => p.name === nom);
  if (!lu || lu.outdated || (attendu !== undefined && lu.student_count !== attendu)) {
    return { ok: false, lead: 'À vérifier.', texte: 'Le serveur a accepté l’acte, mais la relecture ne le montre pas. Relisez la liste avant de recommencer.' };
  }
  const detail = TYPES.filter((t) => lu.counts[t.key].groups && prevu(m, lu, t)).map((t) => pluriel(lu.counts[t.key].groups, 'groupe') + ' ' + t.label + ' (' + pluriel(lu.counts[t.key].sessions, 'séance') + ')');
  return { ok: true, lead: 'Enregistré.', texte: m.course_name + ', ' + pluriel(lu.student_count, 'étudiant') + ' : ' + (detail.join(', ') || 'aucune séance à prévoir, faute de volumes ou de capacités à la fiche du module') + '.' };
}
async function enregistrer(values) {
  const { l } = fenetre.value;
  erreur.value = '';
  try {
    await jouer(async () => {
      const rendu = await (l.plan ? updateGroupPlan({ plan: l.plan.name, values, modified: l.plan.modified }) : createGroupPlan({ course: l.m.course, values }));
      fermer();
      return rendu;
    }, async (rendu) => { await lire(); fait.value = dire(l.m, rendu?.name, values.student_count); });
  } catch (err) { erreur.value = err.message || 'L’enregistrement a échoué.'; }
}
async function recalculer(l) {
  fait.value = null;
  try {
    await jouer(() => updateGroupPlan({ plan: l.plan.name, values: {}, modified: l.plan.modified }),
      async (rendu) => { await lire(); fait.value = dire(l.m, rendu?.name); });
  } catch (err) { fait.value = { ok: false, lead: 'Recalcul refusé.', texte: err.message || 'Le recalcul a échoué.' }; }
}

watch([program, () => params.value.academic_year], ([p, annee]) => {
  fait.value = null;
  fermer();
  if (p && annee) lire();
}, { immediate: true });
onMounted(loadProgram);
</script>

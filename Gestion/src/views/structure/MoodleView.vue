<template>
  <div>
    <StructureTabs />
    <header class="mb-4 flex flex-wrap items-start gap-4">
      <div class="mr-auto">
        <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Espaces Moodle</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Espaces Moodle</h1>
        <p class="mt-1 max-w-3xl text-body-sm text-ln-gray-500">
          L’espace de cours que chaque module ouvre dans Moodle. Sans lui, les inscrits et l’enseignant n’y entrent pas.
        </p>
      </div>
      <ProgramPicker />
    </header>

    <div v-if="fait" ref="message" class="scroll-mt-24">
      <StateBanner :variant="fait.ok ? 'success' : 'warning'" :lead="fait.lead" :text="fait.texte" />
    </div>
    <p v-if="etat === 'ready'" class="mb-3 text-body-sm text-ln-gray-700">{{ bilan }}</p>

    <DenseTable :state="etat" :row-height="44" max-height="none"
                :state-title="etat === 'error' ? 'Les espaces ne se lisent pas' : 'Aucun module'"
                :state-message="etat === 'error' ? lecture.error.value?.message : 'Les unités de cette filière n’ont pas encore de module.'"
                @retry="lire">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Module</th>
          <th :class="headTh">Inscrits</th>
          <th :class="headTh" class="!text-left">Espace Moodle</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="ecrit" :class="headTh"><span class="sr-only">Actes</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="m in modules" :key="m.course">
          <td :class="bodyTd" class="!text-left">
            <span class="font-mono text-[11.5px] text-ln-gray-500">{{ m.module_code }}</span> {{ m.course_name }}
            <span class="block text-caption text-ln-gray-500">{{ m.ue_name }}</span>
          </td>
          <td :class="bodyTd">{{ m.students }}</td>
          <td :class="bodyTd" class="!text-left">
            <template v-if="m.space">
              <span class="font-mono text-[11.5px]">{{ m.space.moodle_course_id }}</span> · {{ m.space.shortname }}
              <span v-if="m.space.fullname" class="block text-caption text-ln-gray-500">{{ m.space.fullname }}</span>
            </template>
            <span v-else class="text-ln-gray-400">—</span>
          </td>
          <td :class="bodyTd" class="!text-left"><StatusPill v-bind="pastille(m)" /></td>
          <td v-if="ecrit" :class="bodyTd">
            <span class="inline-flex gap-1.5">
              <button v-if="m.space?.is_active" type="button" :class="petit" :disabled="busy" :aria-label="'Arrêter l’espace Moodle de ' + m.course_name" @click="ouvrir(m, true)">Arrêter…</button>
              <button type="button" :class="petit" :disabled="busy" :aria-label="(m.space ? 'Modifier' : 'Relier') + ' l’espace Moodle de ' + m.course_name" @click="ouvrir(m)">{{ m.space ? 'Modifier…' : 'Relier…' }}</button>
            </span>
          </td>
        </tr>
      </template>
    </DenseTable>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" name="moodle" :title="fenetre.title" :subtitle="fenetre.m.course_name" :fields="fenetre.fields"
                   :footnote="fenetre.footnote" :confirm-label="fenetre.confirmer" refusal-lead="Rien n’est enregistré."
                   :error="erreur" :busy="busy" @cancel="fermer" @submit="enregistrer" />
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 22 — l'espace Moodle d'un module (`Moodle Course Mapping`), qui ne se créait qu'au Desk. Le serveur
 * vérifie le numéro auprès de Moodle et fait entrer ceux qui sont déjà au module ; l'écran dit ce que la relecture rend.
 * Le droit d'écrire vient du serveur (`can_write`), comme aux plans de groupes.
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, bodyTd, headTh } from '../../components/index.js';
import ProgramPicker from '../planning/ProgramPicker.vue';
import CharpenteForm from './CharpenteForm.vue';
import StructureTabs from './StructureTabs.vue';
import { useProgramScope } from '../../composables/useProgramScope.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { linkMoodleSpace, listMoodleSpaces, unlinkMoodleSpace } from '../../api/structure.js';

const petit = 'h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400';
const { program, load: loadProgram } = useProgramScope();
const lecture = useResource(listMoodleSpaces, { isEmpty: (d) => !d?.modules?.length });
const lire = () => lecture.load({ program: program.value });
// Un refus de lecture se dit comme une erreur, jamais comme une attente.
const etat = computed(() => (lecture.state.value === 'denied' ? 'error' : lecture.state.value));
const modules = computed(() => lecture.data.value?.modules || []);
const ecrit = computed(() => !!lecture.data.value?.can_write);

const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const bilan = computed(() => {
  const sans = modules.value.filter((m) => !m.space?.is_active);
  if (!sans.length) return 'Tous les modules ont leur espace.';
  const prives = sans.filter((m) => m.students).length;
  return pluriel(sans.length, 'module') + ' sans espace ouvert sur ' + modules.value.length
    + (prives ? ', dont ' + prives + ' avec des inscrits.' : '.');
});
function pastille({ space }) {
  if (!space) return { status: 'incomplete', label: 'Sans espace' };
  if (!space.is_active) return { status: 'propose', label: 'Arrêté' };
  return space.verified ? { status: 'valide', label: 'Relié' } : { status: 'modifiee', label: 'À vérifier' };
}

const fait = ref(null);
const message = ref(null);
const fenetre = shallowRef(null);   // { key, title, fields, footnote, confirmer, m, arret }
const erreur = ref('');
const { busy, jouer } = useActe();
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
function fermer() { fenetre.value = null; erreur.value = ''; }

const NOTE = {
  relier: 'Les inscrits et l’enseignant déjà affectés entrent dans l’espace après l’enregistrement.',
  changer: 'Si le numéro change, les inscrits entrent dans le nouvel espace ; ils gardent leur accès à l’ancien.',
  arreter: 'Les prochains inscrits n’y entreront plus. Ceux qui y sont gardent leur accès et leurs notes.',
};
function ouvrir(m, arret = false) {
  fait.value = null;
  erreur.value = '';
  const s = m.space;
  fenetre.value = {
    m, arret, key: m.course + arret,
    title: arret ? 'Arrêter l’espace Moodle' : (s ? 'Modifier l’espace Moodle' : 'Relier à un espace Moodle'),
    confirmer: arret ? 'Arrêter' : (s && !s.is_active ? 'Relier de nouveau' : (s ? 'Enregistrer' : 'Relier')),
    footnote: arret ? NOTE.arreter : (s?.is_active ? NOTE.changer : NOTE.relier),
    fields: arret ? [] : [
      { key: 'moodle_course_id', label: 'Numéro de l’espace', type: 'number', min: 2, required: true, initial: s?.moodle_course_id,
        hint: 'Dans l’adresse du cours Moodle, après « id= ».' },
      { key: 'shortname', label: 'Nom abrégé', initial: s && !s.verified ? s.shortname : undefined, hint: 'Seulement si Moodle ne répond pas ; sinon il est lu dans Moodle.' },
    ],
  };
}

/** Ce que la relecture rend, jamais ce qui a été envoyé. */
function dire(m, rendu, arret) {
  const s = lecture.state.value === 'ready' ? modules.value.find((x) => x.course === m.course)?.space : null;
  if (!s || !!s.is_active === arret) return { ok: false, lead: 'À vérifier.', texte: 'Le serveur a accepté l’acte, mais la relecture ne le montre pas. Relisez la liste avant de recommencer.' };
  if (arret) return { ok: true, lead: 'Arrêté.', texte: m.course_name + ' n’ouvre plus d’espace aux prochains inscrits.' };
  if (!s.verified) return { ok: false, lead: 'Enregistré, à vérifier.', texte: 'Moodle ne répond pas : personne n’entre encore dans l’espace ' + s.moodle_course_id + '. Enregistrez de nouveau quand Moodle répondra.' };
  const entrants = [rendu?.students && pluriel(rendu.students, 'inscrit'), rendu?.instructors && pluriel(rendu.instructors, 'enseignant')].filter(Boolean).join(' et ');
  return { ok: true, lead: 'Relié.', texte: m.course_name + ' ouvre « ' + s.shortname + ' ».' + (entrants ? ' Entrée demandée pour ' + entrants + ' ; elle se fait en quelques minutes.' : '') };
}
async function enregistrer(values) {
  const { m, arret } = fenetre.value;
  const version = m.space ? { modified: m.space.modified } : {};
  erreur.value = '';
  try {
    await jouer(async () => {
      const rendu = await (arret ? unlinkMoodleSpace({ course: m.course, ...version }) : linkMoodleSpace({ course: m.course, ...values, ...version }));
      fermer();
      return rendu;
    }, async (rendu) => { await lire(); fait.value = dire(m, rendu, arret); });
  } catch (err) { erreur.value = err.message || 'L’enregistrement a échoué.'; }
}

watch(program, (p) => { fait.value = null; fermer(); if (p) lire(); }, { immediate: true });
onMounted(loadProgram);
</script>

<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Étudiants hors admission</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Étudiants hors admission</h1>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Un étudiant entre par l’admission. Ici, la scolarité crée celui qui n’a pas de candidature, et dit pourquoi.</p>
      </div>
      <button type="button" class="ln-btn-primary" :disabled="state !== 'ready' || busy" @click="ouvrir">+ Créer un étudiant</button>
    </header>

    <div role="status" aria-live="polite">
      <StateBanner v-if="message" :variant="message.variant" :lead="message.lead" :text="message.text" />
    </div>
    <StateBanner v-if="refus" variant="error" lead="Le formulaire ne s’ouvre pas." :text="refus" />

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="4" :row-height="64" title="La liste ne se lit pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <section v-else aria-labelledby="hors-liste">
      <h2 id="hors-liste" class="text-[15px] font-semibold text-ln-gray-900">{{ sousTitre(data.items.length) }}</h2>
      <ul v-if="data.items.length" class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
        <li v-for="e in data.items" :key="e.student" class="px-4 py-3">
          <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ e.student_name }}</b> · {{ e.student }}</p>
          <p class="text-body-sm text-ln-gray-700">{{ [e.program_name, e.academic_year].filter(Boolean).join(' · ') }}</p>
          <p class="break-words text-caption text-ln-gray-600">{{ e.reason }} Créé le {{ dateDite(e.created_on) }}{{ e.created_by ? ' par ' + e.created_by : '' }}.</p>
        </li>
      </ul>
    </section>

    <QuiEstCe v-if="proches" :nom="saisie.first_name + ' ' + saisie.last_name" :proches="proches" :error="erreur" :busy="busy"
              @choisir="creer({ ...saisie, ...$event })" @revenir="revenir" />
    <CharpenteForm v-else-if="choix" name="hors-admission" title="Créer un étudiant" subtitle="Il reçoit son matricule, son inscription et l’invitation à ouvrir son compte."
                   :fields="fields" confirm-label="Créer l’étudiant" :error="erreur" :busy="busy"
                   footnote="Les frais partent au plein tarif : une bourse se règle à la gestion."
                   @saisie="suivre" @cancel="fermer" @submit="creer" />
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 7 (DEC-394, C-10) — la clé `write:charpente` est la garde des deux points d'entrée. */
import { computed, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import QuiEstCe from './QuiEstCe.vue';
import { anneeDeDepart, champs, dateDite, ditCree, empeche, ouvertes, sousTitre } from './horsAdmission.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { getAcademicCalendar, getProgramDetail } from '../../api/charpente.js';
import { listPrograms } from '../../api/structure.js';
import { createStudentOutsideAdmission, listStudentsOutsideAdmission } from '../../api/students.js';

const { params } = useAcademicContext();
const { state, data, error, load } = useResource(listStudentsOutsideAdmission, { isEmpty: () => false });
const { busy, jouer } = useActe();
const choix = ref(null);        // ce que le formulaire propose : filières, années ouvertes
const niveaux = ref({});        // filière → ses niveaux
const saisie = ref({});         // gardée quand le serveur demande « qui est-ce ? »
const proches = ref(null);
const erreur = ref('');
const refus = ref('');
const message = ref(null);
const fields = computed(() => champs({ ...choix.value, genres: data.value?.genders || [], niveaux: niveaux.value }, saisie.value));

async function ouvrir() {
  message.value = null; refus.value = ''; erreur.value = ''; saisie.value = {};
  try {
    await jouer(async () => {
      const [filieres, calendrier] = await Promise.all([listPrograms({}), getAcademicCalendar({})]);
      const annees = (calendrier?.years || []).filter((a) => !a.closed);
      const lu = { filieres: ouvertes(filieres), annees, annee: anneeDeDepart(annees, params.value?.academic_year) };
      refus.value = empeche(lu);
      if (!refus.value) choix.value = lu;
    });
  } catch (e) { refus.value = e.message || 'Les filières et les années ne se lisent pas.'; }
}
async function suivre(form) {
  erreur.value = '';
  if (!form.program || niveaux.value[form.program]) return;
  try {
    const lus = (await getProgramDetail({ program: form.program }))?.levels || [];
    niveaux.value = { ...niveaux.value, [form.program]: lus.map((n) => ({ value: n.name, label: n.level_name })) };
  } catch (e) { erreur.value = 'Les niveaux de cette filière ne se lisent pas : ' + (e.message || 'réessayez.'); }
}
function fermer() { choix.value = null; proches.value = null; erreur.value = ''; saisie.value = {}; }
function revenir() { proches.value = null; erreur.value = ''; }

async function creer(valeurs) {
  erreur.value = '';
  const { person, distinct, ...tape } = valeurs;
  try {
    await jouer(async () => {
      const lu = await createStudentOutsideAdmission(valeurs);
      saisie.value = tape;
      if (lu.outcome === 'a_verifier') { proches.value = lu.proches; return; }
      fermer();
      message.value = ditCree(lu);
    }, load);
  } catch (e) { erreur.value = e.message || 'La demande n’a pas abouti.'; }
}
onMounted(load);
</script>

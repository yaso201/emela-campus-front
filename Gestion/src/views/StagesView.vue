<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Étudiants · <b class="font-semibold text-ln-gray-900">Stages</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Stages</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ resume }}</p>
      </div>
      <div class="inline-flex rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Stages à afficher">
        <button v-for="o in ONGLETS" :key="o.label" type="button" class="h-10 px-4 text-body-sm font-semibold"
                :class="clos === o.clos ? 'bg-ln-blue-900 text-white' : 'text-ln-gray-700'" :aria-pressed="clos === o.clos" @click="montrer(o.clos)">{{ o.label }}</button>
      </div>
    </header>

    <div ref="annonce" class="scroll-mt-24"><StateBanner v-if="message" variant="success" lead="Enregistré." :text="message" /></div>
    <StateBanner v-if="data.count > stages.length && etat === 'ready'" variant="warning" lead="Liste incomplète."
                 :text="stages.length + ' stages sont affichés, sur ' + data.count + '.'" />

    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'Lecture impossible' : clos ? 'Aucun stage clos' : 'Aucun stage en cours'"
                :message="etat === 'error' ? lecture.error.value?.message : (clos ? 'Un stage noté, refusé ou annulé se retrouve ici.' : 'L’étudiant déclare son stage depuis son espace.')"
                :rows="4" :row-height="56" :skeleton-widths="[180, 240, 120]" @retry="lire" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <WorkQueue title="Stages" :items="file" :selected-id="choisi" :total="data.count" state="ready" @select="choisir" />

      <div ref="panneau" class="scroll-mt-24">
        <ObjectPanel v-if="stage" :title="stage.student_name || stage.student" :subtitle="stage.mission_title || stage.name" state="ready">
          <template #header-right><StatusPill :status="suite.pill" :label="stage.status" /></template>
          <p class="mb-4 text-body-sm text-ln-gray-900" data-stage="attente">{{ suite.texte }}</p>
          <dl class="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            <div v-for="f in faits" :key="f.label">
              <dt class="text-caption text-ln-gray-500">{{ f.label }}</dt>
              <dd class="break-words text-body-sm text-ln-gray-900">{{ f.valeur }}</dd>
            </div>
          </dl>
          <section v-if="releves.length" class="mt-4" aria-label="Présences dans l’entreprise">
            <h3 class="text-caption text-ln-gray-500">Présences dans l’entreprise</h3>
            <p v-for="r in releves" :key="r.mois" class="text-body-sm text-ln-gray-900"><b class="inline-block font-semibold first-letter:uppercase">{{ r.mois }}</b> : {{ r.texte }}</p>
          </section>
          <p v-if="pieces.length" class="mt-4 flex flex-wrap gap-4 text-body-sm">
            <a v-for="p in pieces" :key="p.url" :href="p.url" target="_blank" rel="noopener" class="font-semibold text-ln-blue-600 underline">{{ p.label }}</a>
          </p>
          <ActeStage v-if="acte" :key="stage.name + acte" :acte="acte" :stage="stage" @fermer="acte = null" @fait="fait" />
          <template #actions>
            <ActionBar v-if="actions.length" :actions="actions" @act="ouvrir" />
          </template>
        </ObjectPanel>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 26 — les stages, que la scolarité mène à leur terme : relancer l'entreprise, planifier la soutenance, demander
 * l'évaluation, enregistrer la note, annuler. Ces actes n'avaient aucun écran. Le serveur dit ceux du lecteur (`acts`).
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, StatusPill, WorkQueue } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useResource } from '../composables/useResource.js';
import { listInternships } from '../api/stages.js';
import ActeStage from './stages/ActeStage.vue';
import { ACTES, attente, jour, note, releve } from './stages/actes.js';

const ONGLETS = [{ clos: false, label: 'En cours' }, { clos: true, label: 'Clos' }];
const lecture = useResource(listInternships, { isEmpty: (d) => !d?.internships?.length });
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const data = computed(() => lecture.data.value || { internships: [], count: 0 });
const stages = computed(() => data.value.internships);
const clos = ref(false);
const choisi = ref(null);
const acte = ref(null);
const message = ref('');
const annonce = ref(null);
const panneau = ref(null);
const stage = computed(() => stages.value.find((s) => s.name === choisi.value) || null);
const suite = computed(() => attente(stage.value));

// « Annuler » reste toujours possible : ce n'est pas un geste attendu.
const attendu = (s) => attente(s).bloque || s.acts.some((a) => a !== 'cancel' && a !== 'record_report' && (a !== 'resend_link' || attente(s).echu)
  && (a !== 'request_evaluation' || !s.link_sent_at || attente(s).echu));
const resume = computed(() => {
  if (etat.value === 'empty') return clos.value ? 'Aucun stage clos' : 'Aucun stage en cours';
  if (etat.value === 'error') return 'Lecture impossible';
  if (etat.value !== 'ready') return etat.value === 'loading' ? 'Chargement des stages' : '';
  const n = stages.value.filter(attendu).length;
  return data.value.count + (clos.value ? ' stage' + (data.value.count > 1 ? 's' : '') + ' clos' : ' en cours · ' + (n ? n + ' à traiter' : 'rien à traiter'));
});
const file = computed(() => stages.value.map((s) => ({
  id: s.name, title: s.student_name || s.student, subtitle: s.company_name + ' · du ' + jour(s.start_date) + ' au ' + jour(s.end_date),
  status: attente(s).pill, statusLabel: s.status, due: attendu(s) ? 'À traiter' : (s.status === 'Noté' ? note(s.final_grade_capped) + ' sur 20' : ''), overdue: attendu(s),
})));

const faits = computed(() => {
  const s = stage.value;
  return [
    ['Filière', s.program_label || s.program], ['Entreprise', [s.company_name, s.company_city].filter(Boolean).join(', ')],
    ['Tuteur dans l’entreprise', [s.company_supervisor_name, s.company_supervisor_email, s.company_supervisor_phone].filter(Boolean).join(' · ')],
    ['Tuteur académique', s.academic_tutor_name + (s.tutor_can_sign === false ? ' (pas de compte actif : ne pourra pas signer)' : '')], ['Période', 'du ' + jour(s.start_date) + ' au ' + jour(s.end_date)],
    ['Rapport remis le', s.final_report_submitted_at && jour(s.final_report_submitted_at)],
    ['Soutenance', s.defense_date && jour(s.defense_date) + (s.defense_location ? ', ' + s.defense_location : '')],
    ['Absences non justifiées', s.absence_rate_unjustified ? note(s.absence_rate_unjustified) + ' %' : ''],
    ['Note de l’entreprise', s.company_grade != null && note(s.company_grade) + ' sur 20'], ['Avis de l’entreprise', s.company_comment],
    ['Rapport et soutenance', s.status === 'Noté' && note(s.grade_report) + ' et ' + note(s.grade_oral) + ' sur 20'],
    ['Note finale', s.status === 'Noté' && note(s.final_grade_capped) + ' sur 20' + (s.grade_cap_applied !== 'Aucun' ? ' (' + (s.grade_cap_applied === 'Invalidé' ? 'invalidé' : 'plafond ' + s.grade_cap_applied) + ')' : '')],
    ['Motif', s.rejection_reason || s.cancellation_reason],
  ].filter(([, v]) => v).map(([label, valeur]) => ({ label, valeur }));
});
const releves = computed(() => (stage.value.monthly_reports || []).map(releve));
const pieces = computed(() => [['Convention (PDF)', stage.value.convention_url], ['Rapport (PDF)', stage.value.report_url]]
  .filter(([, url]) => url).map(([label, url]) => ({ label, url })));
const actions = computed(() => (acte.value ? [] : stage.value.acts.filter((k) => ACTES[k]).map((k, i) => ({
  key: k, label: ACTES[k].label + '…', kind: ACTES[k].danger ? 'danger' : (i === 0 ? 'primary' : 'secondary') }))));

async function lire() {
  await lecture.load({ closed: clos.value });
  if (!stage.value) choisi.value = (stages.value.find(attendu) || stages.value[0])?.name || null;
}
async function choisir(name) {
  choisi.value = name; acte.value = null; message.value = '';
  await nextTick();
  panneau.value?.scrollIntoView?.({ block: 'nearest' });
}
function montrer(c) { if (clos.value === c) return; clos.value = c; acte.value = null; message.value = ''; lire(); }
function ouvrir(k) { acte.value = k; message.value = ''; }
async function fait(phrase) {
  acte.value = null;
  await lire();
  message.value = phrase;
  await nextTick();
  annonce.value?.scrollIntoView?.({ block: 'nearest' });
}
onMounted(lire);
</script>

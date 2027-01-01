<template>
  <!-- S1 — MANDAT-39, lot 8 : décider une demande de modification de note. La décision est définitive, elle prévient
       l'enseignant, et elle n'écrit aucune note : l'écran le dit avant l'acte. -->
  <div>
    <StateBanner v-if="fait" variant="success" lead="Décision enregistrée.">
      {{ fait }} <button v-if="accordee && can('control:grades')" type="button" class="font-semibold text-ln-blue-700 underline" @click="versLaMoyenne(accordee)">Ajuster la moyenne du module</button>
    </StateBanner>
    <StateBanner v-if="actError" variant="error" lead="Rien n’a été enregistré." :text="actError" />

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_1fr]">
      <div>
        <div class="mb-2 inline-flex overflow-hidden rounded-sm-ln border border-ln-gray-300" role="group" aria-label="Demandes montrées">
          <button v-for="o in [{ v: false, l: 'À décider' }, { v: true, l: 'Décidées' }]" :key="o.l" type="button" :aria-pressed="decidees === o.v" :disabled="busy"
                  class="h-[32px] px-3 text-caption font-semibold" :class="decidees === o.v ? 'bg-ln-blue-900 text-white' : 'bg-white text-ln-gray-700'"
                  @click="decidees = o.v">{{ o.l }}</button>
        </div>
        <p class="mb-2 text-caption text-ln-gray-600" role="status">{{ lues?.truncated ? 'Les ' + rows.length + ' premières seulement.' : '' }}</p>
        <WorkQueue title="Demandes" :items="enFile(rows)" :selected-id="choisie" :total="rows.length" :state="etat"
                   :state-title="etat === 'error' ? 'Les demandes ne se lisent pas' : decidees ? 'Aucune demande décidée' : 'Aucune demande à décider'"
                   :state-message="etat === 'error' ? (liste.error.value?.message || 'La lecture a échoué.') : decidees ? '' : 'Aucun enseignant n’attend de réponse.'"
                   @select="choisie = $event" @retry="relire" />
      </div>

      <section v-if="r" :aria-label="'Demande pour ' + r.student_name" class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
        <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
          <h2 class="text-h3 text-ln-gray-900">{{ r.student_name }}</h2>
          <p class="mt-1 text-caption text-ln-gray-600"><span class="font-mono text-[11.5px]">{{ r.student }}</span>{{ r.academic_status && r.academic_status !== 'ACT' ? ' · ' + r.academic_status_label : '' }}</p>
        </header>
        <StateBanner v-if="r.jury_already_passed" class="mx-5 mt-4" variant="warning" :lead="r.is_urgent ? 'Urgente.' : 'Semestre clos.'"
                     :text="r.locked_reason || ''" />
        <dl class="px-5 py-3">
          <div v-for="l in details" :key="l.k" class="flex items-baseline gap-3 border-b border-ln-gray-100 py-2 last:border-b-0">
            <dt class="w-[152px] flex-shrink-0 text-caption text-ln-gray-500">{{ l.k }}</dt>
            <dd class="min-w-0 whitespace-pre-line break-words text-body-sm text-ln-gray-900"><StatusPill v-if="l.pastille" :status="l.pastille" :label="l.v" /><template v-else>{{ l.v }}</template></dd>
          </div>
        </dl>

        <div v-if="r.to_apply && can('control:grades')" class="border-t border-ln-gray-200 px-5 py-4 text-right">
          <button type="button" class="ln-btn-primary" @click="versLaMoyenne(r.name)">Corriger la moyenne</button>
        </div>
        <div v-if="peut && actes.length" class="border-t border-ln-gray-200 px-5 py-4">
          <div v-if="!decision" class="flex flex-wrap items-center justify-end gap-2">
            <button v-if="actes.includes('En traitement')" type="button" class="ln-btn-secondary mr-auto" :disabled="busy" @click="decider('En traitement')">Prendre en traitement</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="ouvrir('Rejetée')">Refuser…</button>
            <button type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrir('Acceptée')">Accepter…</button>
          </div>
          <div v-else role="group" :aria-label="decision === 'Acceptée' ? 'Accepter la demande' : 'Refuser la demande'">
            <p v-if="decision === 'Acceptée'" class="mb-3 text-body-sm text-ln-gray-700">{{ effetAcceptation(r, can('control:grades')) }}</p>
            <label for="demande-motif" class="text-body-sm font-semibold text-ln-gray-900">{{ decision === 'Acceptée' ? 'Motif (facultatif)' : 'Motif du refus' }}
              <span v-if="decision === 'Rejetée'" class="font-bold text-ln-error">obligatoire</span></label>
            <textarea id="demande-motif" v-model="motif" rows="3" :disabled="busy"
                      class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm leading-normal text-ln-gray-900 outline-none focus:border-ln-blue-600" />
            <p class="mt-1 text-caption text-ln-gray-500">L’enseignant reçoit la décision et le motif. La décision est définitive.</p>
            <div class="mt-3 flex justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="decision = ''; motif = ''">Revenir</button>
              <button type="button" :class="decision === 'Rejetée' ? 'ln-btn-danger' : 'ln-btn-primary'"
                      :disabled="busy || (decision === 'Rejetée' && !motif.trim())" @click="decider(decision)">{{ decision === 'Acceptée' ? 'Accepter la demande' : 'Refuser la demande' }}</button>
            </div>
          </div>
        </div>
      </section>
      <section v-else-if="etat === 'ready'" class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez une demande</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">La plus ancienne vient en premier.</p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { WorkQueue, StateBanner, StatusPill } from '../../components/index.js';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { decideModification, listModificationRequests } from '../../api/grades.js';
import { actesDe, COMPOSANTES, effetAcceptation, enFile, jour, phraseDecision } from './demande.js';
import { num } from './moyennes.js';

const emit = defineEmits(['moyennes']);
// S2 — MANDAT-41, lot 8 : la demande que « À traiter » désigne.
const props = defineProps({
  demandee: { type: String, default: '' },
});
const { can } = useSession();
const peut = computed(() => can('decide:grade_changes')); // Q-39-16 : le Program Manager aussi, dans ses filières
const liste = useResource(listModificationRequests);
const decidees = ref(false);
const choisie = ref(props.demandee || null);

const etat = computed(() => (liste.state.value === 'denied' ? 'loading' : liste.state.value));
// La liste montrée est celle de l'onglet choisi, lue avec succès : jamais celle d'avant.
const lues = computed(() => (etat.value === 'ready' && memeContexte(liste.dataParams.value, { decided: decidees.value }) ? liste.data.value : null));
const rows = computed(() => lues.value?.items || []);
const r = computed(() => rows.value.find((x) => x.name === choisie.value) || null);
const actes = computed(() => actesDe(r.value?.status));
const details = computed(() => {
  const d = r.value;
  return [
    { k: 'Module', v: (d.module_code || d.course) + ' — ' + (d.course_name || '') },
    { k: 'Composante', v: COMPOSANTES[d.evaluation_component] || d.evaluation_component },
    { k: 'Note en place', v: num(d.current_grade) + ' / 20, selon l’enseignant' },
    { k: 'Note demandée', v: num(d.requested_grade) + ' / 20' },
    { k: 'Cas', v: d.case_type },
    { k: 'Raison', v: d.reason },
    { k: 'Demandée par', v: (d.instructor_name || '—') + ', le ' + jour(d.submitted_at) },
    { k: 'État', v: d.status, pastille: enFile([d])[0].status },
    ...(d.decision_at ? [{ k: 'Décidée par', v: (d.decision_by || '—') + ', le ' + jour(d.decision_at) }, { k: 'Motif', v: d.decision_reason || '—' }] : []),
    // Lot 33 : accepter n'écrit aucune note ; ce qui reste à faire se relit ici.
    ...(d.to_apply ? [{ k: 'Moyenne', v: 'La correction n’est pas encore reportée dans la moyenne du module.' }] : []),
  ];
});

const decision = ref('');
const motif = ref('');
const { busy, jouer } = useActe();
const fait = ref('');
const accordee = ref(''); // la demande acceptée dont la moyenne reste à corriger
const actError = ref('');
function taire() { fait.value = ''; accordee.value = ''; actError.value = ''; }
function ouvrir(d) { taire(); motif.value = ''; decision.value = d; }
const relire = () => liste.load({ decided: decidees.value });
// L'onglet des moyennes lit à l'adresse la correction à ouvrir, comme depuis « À traiter ».
const router = useRouter();
async function versLaMoyenne(name) {
  await router?.replace({ query: { onglet: 'moyennes', numero: name } });
  emit('moyennes');
}

async function decider(d) {
  const cible = r.value;
  if (!cible) return;
  taire();
  try {
    await jouer(async () => {
      const out = await decideModification({ name: cible.name, decision: d, reason: (d !== 'En traitement' && motif.value.trim()) || null });
      decision.value = ''; motif.value = '';
      return out;
    }, async (out) => {
      await relire();
      fait.value = phraseDecision(out, cible);
      accordee.value = out.status === 'Acceptée' && !cible.locked_reason ? cible.name : '';
    });
  } catch (e) { actError.value = e.message || 'Décision refusée.'; }
}

onMounted(relire);
watch(decidees, () => { choisie.value = null; taire(); relire(); });
watch(choisie, () => { decision.value = ''; motif.value = ''; if (choisie.value) taire(); });
</script>

<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Étudiants · <b class="font-semibold text-ln-gray-900">Blocages financiers</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Blocages financiers</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500">{{ resume }}</p>
    </header>

    <div ref="annonce" class="scroll-mt-24">
      <StateBanner v-if="fait.phrase" variant="success" lead="Enregistré." :text="fait.phrase" />
      <StateBanner v-if="fait.suite" variant="warning" lead="À suivre." :text="fait.suite" />
    </div>
    <StateBanner v-if="etat === 'ready' && data.count > lignes.length" variant="warning" lead="Liste incomplète."
                 :text="lignes.length + ' étudiants sont affichés, sur ' + data.count + ' : les blocages les plus anciens.'" />

    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'Lecture impossible' : 'Aucun blocage financier'"
                :message="etat === 'error' ? lecture.error.value?.message : 'Aucun étudiant n’est bloqué pour ses frais.'"
                :rows="4" :row-height="56" :skeleton-widths="[180, 240, 120]" @retry="lire" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <div>
        <label for="blocages-cherche" class="block text-caption font-semibold text-ln-gray-700">Nom, matricule ou filière</label>
        <input id="blocages-cherche" v-model="mots" type="search" autocomplete="off"
               class="mb-3 mt-1 block h-10 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm" />
        <WorkQueue title="Étudiants bloqués" :items="file" :selected-id="choisi" :state="file.length ? 'ready' : 'empty'"
                   state-title="Aucun étudiant" state-message="Aucun étudiant bloqué ne correspond." @select="choisir" />
      </div>

      <div ref="panneau" class="scroll-mt-24">
        <ObjectPanel v-if="ligne" :title="ligne.student_name" :subtitle="ligne.student" state="ready">
          <dl class="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            <div v-for="f in faits" :key="f.label">
              <dt class="text-caption text-ln-gray-500">{{ f.label }}</dt>
              <dd class="break-words text-body-sm text-ln-gray-900">{{ f.valeur }}</dd>
            </div>
          </dl>
          <h4 class="mt-5 text-[14px] font-semibold text-ln-gray-900">{{ ligne.blocks.length > 1 ? ligne.blocks.length + ' blocages actifs' : 'Le blocage' }}</h4>
          <ul class="mt-1 divide-y divide-ln-gray-100">
            <li v-for="b in ligne.blocks" :key="b.name" class="py-2 text-body-sm text-ln-gray-900">
              {{ b.reason }}<span class="block text-caption text-ln-gray-500">Depuis le {{ jour(b.since) }}</span>
            </li>
          </ul>

          <form v-if="saisie" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="lever">
            <h4 class="text-[14px] font-semibold text-ln-gray-900">Lever par dérogation</h4>
            <p id="blocage-effet" class="mt-1 text-body-sm text-ln-gray-700">
              {{ effetMoodle(ligne) }} Les frais restent dus. Jusqu’à la date choisie, un nouvel envoi de la gestion ne bloque plus ; après elle,
              le blocage revient si le retard court encore.
            </p>
            <label for="blocage-fin" class="mt-3 block text-caption font-semibold text-ln-gray-700">Jusqu’au — obligatoire, un an au plus</label>
            <input id="blocage-fin" ref="champ" v-model="fin" type="date" :min="limites.min" :max="limites.max" :disabled="busy"
                   aria-describedby="blocage-effet blocage-fin-erreur" class="mt-1 block h-10 rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900" />
            <p id="blocage-fin-erreur" class="mt-1 text-caption text-ln-error" aria-live="polite">{{ fin ? erreurDate(fin) : '' }}</p>
            <label for="blocage-motif" class="mt-3 block text-caption font-semibold text-ln-gray-700">Motif — obligatoire, envoyé à l’étudiant</label>
            <textarea id="blocage-motif" v-model="motif" rows="3" :disabled="busy" aria-describedby="blocage-effet"
                      class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900" />
            <StateBanner v-if="refus" class="mt-3" variant="error" lead="Levée refusée." :text="refus" />
            <div class="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="fermer">Annuler</button>
              <button type="submit" class="ln-btn-primary" :disabled="busy || !motif.trim() || !!erreurDate(fin)">{{ busy ? 'Envoi…' : verbe }}</button>
            </div>
          </form>
          <template #actions>
            <ActionBar v-if="!saisie" :actions="[{ key: 'lever', label: verbe + '…', kind: 'primary' }]" @act="ouvrir" />
          </template>
        </ObjectPanel>
      </div>
    </div>

    <!-- S2 — MANDAT-42, lot 7 (DEC-394, Q-40-23) : les dérogations qui courent, sous les étudiants bloqués, ou seules. -->
    <section v-if="etat !== 'loading' && etat !== 'error' && derogations.length" class="mt-6" aria-labelledby="derogations-titre">
      <h2 id="derogations-titre" class="text-h3 text-ln-gray-900">Dérogations en cours</h2>
      <p class="mt-1 text-body-sm text-ln-gray-500">Jusqu’à leur date, un envoi de la gestion ne bloque pas ces étudiants.</p>
      <ul class="mt-3 divide-y divide-ln-gray-100 rounded-md-ln border border-ln-gray-200 bg-white">
        <li v-for="d in derogations" :key="d.student" class="px-4 py-3">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-body-sm font-semibold text-ln-gray-900">{{ d.student_name }}
                <span class="font-normal text-ln-gray-500">· {{ d.student }}</span></p>
              <p class="text-body-sm text-ln-gray-700">Jusqu’au {{ jour(d.until) }}<template v-if="d.reason"> · {{ d.reason }}</template></p>
              <p class="text-caption text-ln-gray-500">{{ [d.program_label, d.by && 'accordée par ' + d.by, d.on && 'le ' + jour(d.on)].filter(Boolean).join(' · ') }}</p>
            </div>
            <button v-if="derogation !== d.student" type="button" class="ln-btn-secondary" :disabled="busy"
                    :aria-label="'Changer la date de la dérogation de ' + d.student_name" @click="ouvrirDerogation(d)">Changer la date…</button>
          </div>
          <form v-if="derogation === d.student" class="mt-3 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="changer(d)">
            <label for="derogation-fin" class="block text-caption font-semibold text-ln-gray-700">Nouvelle date de fin — un an au plus</label>
            <input id="derogation-fin" v-model="fin" type="date" :min="limites.min" :max="limites.max" :disabled="busy" aria-describedby="derogation-fin-erreur"
                   class="mt-1 block h-10 rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900" />
            <p id="derogation-fin-erreur" class="mt-1 text-caption text-ln-error" aria-live="polite">{{ fin ? erreurDate(fin) : '' }}</p>
            <label for="derogation-motif" class="mt-3 block text-caption font-semibold text-ln-gray-700">Motif — obligatoire, envoyé à l’étudiant</label>
            <textarea id="derogation-motif" v-model="motif" rows="2" :disabled="busy"
                      class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900" />
            <StateBanner v-if="refus" class="mt-3" variant="error" lead="Date inchangée." :text="refus" />
            <div class="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="fermer">Annuler</button>
              <button type="submit" class="ln-btn-primary" :disabled="busy || !motif.trim() || !!erreurDate(fin)">{{ busy ? 'Envoi…' : 'Changer la date' }}</button>
            </div>
          </form>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 32 (E-20) — lever un blocage financier. L'acte existait au serveur, réservé à la comptabilité et au
 * Director ; aucun écran ne le portait, et le Desk ne le permettait pas. La dérogation lève tous les blocages de l'étudiant.
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, WorkQueue } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useActe } from '../composables/useActe.js';
import { useResource } from '../composables/useResource.js';
import { liftFinancialBlocks, listFinancialBlocks } from '../api/blocages.js';
import { bornes, dateChangee, effetMoodle, erreurDate, filtrer, jour, montant, resultat } from './blocages/blocages.js';

const RIEN = { phrase: '', suite: '' };
const lecture = useResource(listFinancialBlocks, { isEmpty: (d) => !d?.students?.length });
const { busy, jouer } = useActe();
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const data = computed(() => lecture.data.value || { count: 0, students: [] });
const lignes = computed(() => data.value.students);
const derogations = computed(() => data.value.derogations || []);
const mots = ref('');
const choisi = ref(null);
const saisie = ref(false);
const motif = ref('');
const fin = ref('');
const derogation = ref(null);
const limites = bornes();
const refus = ref('');
const fait = ref(RIEN);
const annonce = ref(null);
const panneau = ref(null);
const champ = ref(null);

const resume = computed(() => ({ ready: data.value.count + (data.value.count > 1 ? ' étudiants bloqués' : ' étudiant bloqué') + ' pour des frais impayés',
  empty: 'Aucun étudiant bloqué', error: 'Lecture impossible' }[etat.value] || 'Chargement des blocages'));
const file = computed(() => filtrer(lignes.value, mots.value).map((l) => ({
  id: l.student, title: l.student_name, subtitle: l.program_label || l.student,
  status: 'suspendue', statusLabel: l.moodle_closed ? 'Portail et Moodle' : 'Portail', due: 'depuis le ' + jour(l.since) })));
const ligne = computed(() => lignes.value.find((l) => l.student === choisi.value) || null);
const verbe = computed(() => (ligne.value?.blocks.length > 1 ? 'Lever les ' + ligne.value.blocks.length + ' blocages' : 'Lever le blocage'));
const faits = computed(() => [['Filière', ligne.value.program_label], ['Statut', ligne.value.academic_status_label],
  ['Reste dû', montant(ligne.value.outstanding_amount)], ['Dernier envoi de la gestion', ligne.value.synced_at && jour(ligne.value.synced_at)],
].filter(([, v]) => v).map(([label, valeur]) => ({ label, valeur })));

async function lire() {
  await lecture.load();
  if (!ligne.value) choisi.value = lignes.value[0]?.student || null;
}
function fermer() { saisie.value = false; derogation.value = null; motif.value = ''; fin.value = ''; refus.value = ''; }
async function choisir(etudiant) {
  if (busy.value) return;
  choisi.value = etudiant; fermer(); fait.value = RIEN;
  await nextTick();
  panneau.value?.scrollIntoView?.({ block: 'nearest' });
}
async function ouvrir() { fermer(); saisie.value = true; fait.value = RIEN; await nextTick(); champ.value?.focus?.(); }
async function lever() {
  if (!motif.value.trim() || erreurDate(fin.value)) return;
  refus.value = '';
  const l = ligne.value;
  try {
    await jouer(async () => {
      const out = await liftFinancialBlocks({ student_id: l.student, reason: motif.value.trim(), until: fin.value });
      fait.value = resultat(l, out);
      fermer();
    }, lire);
    await nextTick();
    if (fait.value.phrase) annonce.value?.scrollIntoView?.({ block: 'nearest' });
  } catch (err) { refus.value = err.message || 'Le blocage tient toujours.'; }
}
function ouvrirDerogation(d) { fermer(); fait.value = RIEN; derogation.value = d.student; fin.value = d.until; }
async function changer(d) {
  if (!motif.value.trim() || erreurDate(fin.value)) return;
  refus.value = '';
  try {
    await jouer(async () => {
      fait.value = dateChangee(d, await liftFinancialBlocks({ student_id: d.student, reason: motif.value.trim(), until: fin.value }));
      fermer();
    }, lire);
    await nextTick();
    if (fait.value.phrase) annonce.value?.scrollIntoView?.({ block: 'nearest' });
  } catch (err) { refus.value = err.message || 'La date n’a pas changé.'; }
}
onMounted(lire);
</script>

<template>
  <!-- S2 — MANDAT-41, lot 5 (DEC-392) : le jury de cette délibération : qui siège, qui préside, ce qui manque, et le procès-verbal. -->
  <section class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200" aria-labelledby="jury-titre">
    <header class="flex flex-wrap items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <h2 id="jury-titre" class="text-[14px] font-semibold text-ln-gray-900">Le jury ({{ jury.article }})</h2>
      <StatusPill :status="clos || !jury.missing.length ? 'valide' : 'incomplete'" :label="clos ? 'Jury clos' : jury.missing.length ? 'Jury incomplet' : 'Jury complet'" />
      <span v-if="!formulaire && !perime" class="ml-auto flex flex-wrap gap-2">
        <button v-if="dash.can_compose" type="button" class="ln-btn-secondary" @click="ouvrir('composer')">Modifier le jury…</button>
        <button v-if="jury.can_designate" type="button" class="ln-btn-secondary" @click="ouvrir('representant')">{{ jury.representative ? 'Changer de représentant…' : 'Désigner un représentant…' }}</button>
        <button v-if="dash.status === 'Préparation' && dash.can_compose && !jury.missing.length" type="button" class="ln-btn-primary" :disabled="occupe" @click="demarrer">Démarrer la délibération</button>
        <button v-if="dash.can_issue_minutes" type="button" class="ln-btn-primary" :disabled="occupe" @click="etablir">Établir le procès-verbal</button>
      </span>
    </header>
    <div class="px-4 py-3">
      <dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div v-for="m in jury.members" :key="m.seat + m.user" class="flex items-baseline gap-3">
          <dt class="w-[190px] flex-shrink-0 text-caption text-ln-gray-500">{{ m.seat }}</dt>
          <dd class="text-body-sm text-ln-gray-900">{{ m.person }}</dd>
        </div>
      </dl>
      <p v-if="!clos && jury.missing.length" class="mt-3 text-caption text-[var(--ln-warning-ink)]">Il manque {{ enumerer(jury.missing) }}. Le jury ne peut pas être clos sans eux.</p>
      <p v-if="dash.close_blocked && !jury.missing.length" class="mt-3 text-caption text-[var(--ln-warning-ink)]">{{ dash.close_blocked }}</p>
      <p v-if="jury.representative" class="mt-3 text-caption text-ln-gray-700">
        <b class="font-semibold">{{ jury.representative.person }}</b>, {{ jury.representative.quality }}, représente le président pour ce jury<template v-if="jury.representative.designated_on">, depuis le {{ enClair(jury.representative.designated_on) }}</template>.</p>
      <p v-if="dash.minutes" class="mt-3 text-caption text-ln-gray-700">Procès-verbal <b class="font-mono font-semibold">{{ dash.minutes.document_number }}</b>, établi le {{ enClair(dash.minutes.issue_date) }}<template v-if="dash.minutes.specimen"> (spécimen sans valeur)</template>.
        Signé : {{ dash.minutes.signatory_name }}. <a :href="lienProcesVerbal(dash.minutes.name)" target="_blank" rel="noopener" class="font-semibold text-ln-blue-600 underline">Ouvrir le PDF</a></p>
      <p v-else-if="clos" class="mt-3 text-caption text-ln-gray-700">{{ dash.minutes_blocked || (dash.can_issue_minutes ? 'Le procès-verbal officiel reste à établir.' : 'Le procès-verbal officiel reste à établir par la présidence du jury.') }}</p>

      <form v-if="formulaire === 'composer'" ref="cadre" tabindex="-1" class="mt-4 rounded-md-ln border border-ln-blue-900 p-4 outline-none" @submit.prevent="recomposer">
        <SiegesDuJury v-model:rangs="rangs" kind="deliberation" :program="dash.program" :membres="jury.members" id="recomposer" @manque="manque = $event" />
        <p v-if="jury.representative" class="mt-3 text-caption text-ln-gray-600">Si le président change, la désignation de {{ jury.representative.person }} tombe.</p>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
          <span v-if="manque" class="mr-auto text-caption text-ln-gray-500">{{ manque }}</span>
          <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="fermer">Annuler</button>
          <button type="submit" class="ln-btn-primary" :disabled="!!manque || occupe">Enregistrer le jury</button>
        </div>
      </form>
      <RepresentantDuJury v-if="formulaire === 'representant'" class="mt-4" kind="deliberation" :name="dash.name" :program="dash.program"
                          :president="jury.president?.user || ''" :actuel="jury.representative" @fermer="fermer" @fait="fait" />
      <p v-if="erreur" class="mt-3 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
      <p v-if="message" class="mt-3 rounded-sm-ln bg-ln-success-bg p-3 text-caption text-ln-success" role="status">{{ message }}</p>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';
import { StatusPill } from '../../components/index.js';
import SiegesDuJury from '../../components/jury/SiegesDuJury.vue';
import RepresentantDuJury from '../../components/jury/RepresentantDuJury.vue';
import { enClair } from '../structure/dates.js';
import { issueDeliberationMinutes, lienProcesVerbal, setJury } from '../../api/jury.js';
import { startDeliberation } from '../../api/grades.js';

/** Props : `dash` — le tableau de la délibération, rendu par le serveur ; `relire` — la relecture de l'écran, attendue avant de dire le succès (elle
 *  rend faux si elle a échoué) ; `perime` — la dernière lecture a échoué : ce jury est celui d'avant, il n'offre plus d'acte. */
const props = defineProps({
  dash: { type: Object, required: true },
  relire: { type: Function, required: true },
  perime: { type: Boolean, default: false },
});
const jury = computed(() => props.dash.jury);
const clos = computed(() => props.dash.status === 'Clôturée');
const formulaire = ref('');
const rangs = ref([]);
const manque = ref('');
const erreur = ref('');
const message = ref('');
const occupe = ref(false);
const enumerer = (mots) => (mots.length < 2 ? mots.join('') : mots.slice(0, -1).join(', ') + ' et ' + mots.at(-1));
const cadre = ref(null);
let declencheur = null;
async function ouvrir(f) {
  declencheur = globalThis.document?.activeElement || null;
  rangs.value = [];
  manque.value = 'Les sièges se lisent encore.';
  formulaire.value = f; erreur.value = ''; message.value = '';
  await nextTick();
  cadre.value?.focus?.();
}
// Le bouton d'origine a quitté la page pendant le formulaire : le focus revient au même libellé quand la barre se recompose.
async function fermer() {
  const libelle = declencheur?.textContent?.trim();
  formulaire.value = '';
  await nextTick();
  [...(globalThis.document?.querySelectorAll?.('[aria-labelledby="jury-titre"] header button') || [])].find((b) => b.textContent.trim() === libelle)?.focus();
}
async function fait(phrase) {
  formulaire.value = '';
  const relu = await props.relire();
  message.value = relu === false ? phrase + ' L’écran, lui, n’a pas pu être relu : rechargez-le avant de continuer.' : phrase;
}
async function jouer(acte, phrase) {
  if (occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  message.value = '';
  try {
    await acte();
    await fait(phrase);
  } catch (e) {
    erreur.value = e.message || 'L’acte n’a pas été enregistré.';
  } finally {
    occupe.value = false;
  }
}
const recomposer = () => jouer(() => setJury({ deliberation: props.dash.name, jury_members: rangs.value.map((r) => ({ member_role: r.seat, user: r.user })) }), 'Le jury est enregistré.');
const demarrer = () => jouer(() => startDeliberation({ name: props.dash.name }), 'La délibération est ouverte.');
const etablir = () => jouer(() => issueDeliberationMinutes({ deliberation: props.dash.name }), 'Le procès-verbal est établi.');
</script>

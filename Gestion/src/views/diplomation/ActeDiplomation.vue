<template>
  <!-- S1 — MANDAT-40, lot 19 (T4-30) : un acte de diplomation, ce qu'il demande et ce qu'il produit, avant de l'enregistrer. -->
  <form ref="cadre" tabindex="-1" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4 outline-none" data-diplomation="acte" @submit.prevent="enregistrer">
    <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ def.label(dossier) }}</h4>
    <p class="mt-1 text-caption leading-relaxed text-ln-gray-600">{{ def.texte(dossier) }}</p>

    <SiegesDuJury v-if="COMPOSE.includes(acte)" v-model:rangs="v.rangs" class="mt-3" kind="graduation" :program="dossier.program" :membres="dossier.jury?.members || []"
                  id="diplomation-jury" @manque="v.manque = $event" />

    <template v-if="acte === 'issue_graduation_minutes'">
      <BlockState v-if="lecture.state.value !== 'ready'" class="mt-3" :state="lecture.state.value === 'denied' ? 'error' : lecture.state.value" title="Séance illisible"
                  :message="lecture.error.value?.message || 'La séance n’a pas pu être lue. Réessayez.'" :rows="3" :row-height="40" @retry="lireLaSeance" />
      <template v-else-if="v.seance">
        <p v-if="v.bloque" class="mt-3 rounded-sm-ln bg-ln-warning-bg p-3 text-caption text-[var(--ln-warning-ink)]">{{ v.bloque }}</p>
        <p class="mt-3 text-caption font-semibold text-ln-gray-700">Séance du {{ enClair(seance.session_date) }}, {{ seance.program_label }} :</p>
        <ul class="mt-1 text-body-sm text-ln-gray-900"><li v-for="x in seance.dossiers" :key="x.name">{{ x.student_name }} · {{ x.decision }}</li></ul>
        <p v-if="seance.still_open" class="mt-2 text-caption text-[var(--ln-warning-ink)]">
          {{ seance.still_open }} {{ seance.still_open > 1 ? 'dossiers attendent' : 'dossier attend' }} encore la décision de ce jury. Décidez d'abord : ce procès-verbal ne se complète pas.</p>
        <SeanceDuJury class="mt-4" :membres="dossier.jury.members" :v="v.seance" />
      </template>
    </template>

    <template v-if="acte === 'decide_graduation'">
      <fieldset class="mt-3">
        <legend class="text-caption font-semibold text-ln-gray-700">Décision du jury</legend>
        <label v-for="o in issues" :key="o.decision" class="mt-2 flex items-start gap-2 text-body-sm text-ln-gray-900">
          <input v-model="v.decision" type="radio" name="diplomation-decision" :value="o.decision" class="mt-1 accent-ln-blue-900" />
          <span>{{ o.label }}<span class="block text-caption text-ln-gray-500">{{ o.note }}</span></span>
        </label>
      </fieldset>
      <p v-if="v.decision === 'Diplômé'" class="mt-3 rounded-sm-ln bg-ln-warning-bg p-3 text-caption text-[var(--ln-warning-ink)]">
        Décision sans retour : l’étudiant prend le statut « Diplômé » et son espace se réduit à son dossier.</p>
      <div v-if="issue?.needs_deadline" class="mt-3">
        <label for="diplomation-delai" class="block text-caption font-semibold text-ln-gray-700">Complément attendu au plus tard le</label>
        <input id="diplomation-delai" v-model="v.delai" type="date" class="mt-1 block h-10 rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm" />
      </div>
      <div v-if="issue" class="mt-3">
        <label for="diplomation-motif" class="block text-caption font-semibold text-ln-gray-700">Motif{{ motifDu(issue, dossier) ? ' — obligatoire' : '' }}</label>
        <textarea id="diplomation-motif" v-model="v.motif" rows="3" class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-2 text-body-sm" />
      </div>
    </template>

    <!-- S2 — MANDAT-41, lot 11 (DEC-395) : la pièce porte le nom de qui la signe. -->
    <ChoixSignataire v-if="acte === 'issue_graduation_document'" id="diplomation-signataire" class="mt-3" :document-type="prochainDocument(dossier).type" :busy="occupe"
                     @choix="v.signature = $event" />

    <template v-if="acte === 'revoke_graduation_document'">
      <fieldset class="mt-3">
        <legend class="text-caption font-semibold text-ln-gray-700">Document à révoquer</legend>
        <label v-for="p in enVigueur(dossier)" :key="p.registry" class="mt-2 flex items-start gap-2 text-body-sm text-ln-gray-900">
          <input v-model="v.piece" type="radio" name="diplomation-piece" :value="p.type" class="mt-1 accent-ln-blue-900" />
          <span>{{ p.kind }}<span class="block text-caption text-ln-gray-600">N° {{ p.number || p.registry }}, émis le {{ enClair(p.issued_on) }}</span></span>
        </label>
      </fieldset>
      <label for="diplomation-revocation" class="mt-3 block text-caption font-semibold text-ln-gray-700">Motif, que l’étudiant lira — obligatoire</label>
      <textarea id="diplomation-revocation" v-model="v.motif" rows="3" class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-2 text-body-sm" />
    </template>

    <p v-if="erreur" class="mt-3 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
    <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
      <span v-if="reste" class="mr-auto text-caption text-ln-gray-500">{{ reste }}</span>
      <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="emit('fermer')">Annuler</button>
      <button type="submit" :class="acte === 'revoke_graduation_document' ? 'ln-btn-danger' : 'ln-btn-primary'" :disabled="!!reste || occupe">{{ def.label(dossier, v) }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import BlockState from '../../components/internal/BlockState.vue';
import SiegesDuJury from '../../components/jury/SiegesDuJury.vue';
import SeanceDuJury from '../../components/jury/SeanceDuJury.vue';
import { seanceVierge } from '../../components/jury/sieges.js';
import { useResource } from '../../composables/useResource.js';
import { getGraduationSession } from '../../api/jury.js';
import { enClair } from '../structure/dates.js';
import ChoixSignataire from '../documents/ChoixSignataire.vue';
import { ACTES, COMPOSE, enVigueur, manque, motifDu, prochainDocument } from './actes.js';

/** Props : `acte` — la clé rendue par le serveur ; `dossier` — la ligne lue ; `issues` — les trois décisions du serveur. */
const props = defineProps({
  acte: { type: String, required: true },
  dossier: { type: Object, required: true },
  issues: { type: Array, default: () => [] },   // [{ decision, label, note, needs_reason, needs_deadline }]
});
/** Événements : `fermer` ; `occupe(oui)` — l'acte est parti, ou refusé ; `fait(phrase)` — l'acte est enregistré. */
const emit = defineEmits(['fermer', 'fait', 'occupe']);
const def = computed(() => ACTES[props.acte]);
const v = reactive({ rangs: [], manque: 'Les sièges se lisent encore.', decision: '', motif: '', delai: '', seance: null, bloque: '', piece: '', signature: null });
// S2 — MANDAT-41, lot 5 : le procès-verbal réunit la séance ; l'écran montre lesquels avant de l'établir.
const lecture = useResource(getGraduationSession, { isEmpty: (d) => !d?.dossiers?.length, localDenial: true });
const seance = computed(() => lecture.data.value || {});
async function lireLaSeance() {
  await lecture.load({ name: props.dossier.name });
  v.bloque = seance.value.blocked_reason || '';
  v.seance = lecture.state.value === 'ready' ? seanceVierge() : null;
}
const issue = computed(() => props.issues.find((o) => o.decision === v.decision) || null);
const reste = computed(() => manque(props.acte, props.dossier, v, props.issues));
const erreur = ref('');
const occupe = ref(false);
async function enregistrer() {
  if (reste.value || occupe.value) return;
  occupe.value = true;
  emit('occupe', true);
  erreur.value = '';
  try {
    // Un délai saisi pour « Ajourné » ne part pas avec une autre décision.
    const r = await def.value.jouer(props.dossier, { ...v, delai: issue.value?.needs_deadline ? v.delai : '' });
    emit('fait', def.value.fait(props.dossier, r || {}));
  } catch (e) {
    erreur.value = e.message || 'L’acte n’a pas été enregistré.';
    emit('occupe', false);
  } finally {
    occupe.value = false;
  }
}
const cadre = ref(null);
onMounted(() => { if (enVigueur(props.dossier).length === 1) v.piece = enVigueur(props.dossier)[0].type; if (props.acte === 'issue_graduation_minutes') lireLaSeance(); cadre.value?.scrollIntoView?.({ block: 'nearest' }); cadre.value?.focus?.({ preventScroll: true }); });
</script>

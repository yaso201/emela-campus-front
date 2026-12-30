<template>
  <!-- S1 — MANDAT-40, lot 19 (T4-30) : un acte de diplomation, ce qu'il demande et ce qu'il produit, avant de l'enregistrer. -->
  <form ref="cadre" tabindex="-1" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4 outline-none" data-diplomation="acte" @submit.prevent="enregistrer">
    <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ def.label(dossier) }}</h4>
    <p class="mt-1 text-caption leading-relaxed text-ln-gray-600">{{ def.texte(dossier) }}</p>

    <template v-if="acte === 'open_graduation_jury'">
      <div v-for="(s, i) in v.sieges" :key="i" class="mt-3">
        <PeopleSearch :id="'jury-' + i" kind="staff" :label="s.seat" :selected="s.user" placeholder="Nom ou courriel"
                      @pick="s.user = $event.user; s.nom = $event.full_name" />
        <p v-if="s.user" class="mt-1 text-caption text-ln-gray-700">Retenu : <b class="font-semibold">{{ s.nom || s.user }}</b></p>
        <button v-if="i > 2" type="button" class="mt-1 text-caption font-semibold text-ln-blue-600" @click="v.sieges.splice(i, 1)">Retirer ce siège</button>
      </div>
      <button type="button" class="mt-3 text-caption font-semibold text-ln-blue-600" @click="v.sieges.push(siege(SIEGES[2]))">Ajouter un responsable de formation</button>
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

    <p v-if="erreur" class="mt-3 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
    <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
      <span v-if="reste" class="mr-auto text-caption text-ln-gray-500">{{ reste }}</span>
      <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="emit('fermer')">Annuler</button>
      <button type="submit" class="ln-btn-primary" :disabled="!!reste || occupe">{{ def.label(dossier) }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { ACTES, SIEGES, manque, motifDu } from './actes.js';

/** Props : `acte` — la clé rendue par le serveur ; `dossier` — la ligne lue ; `issues` — les trois décisions du serveur. */
const props = defineProps({
  acte: { type: String, required: true },
  dossier: { type: Object, required: true },
  issues: { type: Array, default: () => [] },   // [{ decision, label, note, needs_reason, needs_deadline }]
});
/** Événements : `fermer` ; `fait(phrase)` — l'acte est enregistré. */
const emit = defineEmits(['fermer', 'fait']);
const def = computed(() => ACTES[props.acte]);
const siege = (seat) => ({ seat, user: '', nom: '' });
const v = reactive({ sieges: SIEGES.map(siege), decision: '', motif: '', delai: '' });
const issue = computed(() => props.issues.find((o) => o.decision === v.decision) || null);
const reste = computed(() => manque(props.acte, props.dossier, v, props.issues));
const erreur = ref('');
const occupe = ref(false);
async function enregistrer() {
  if (reste.value || occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  try {
    // Un délai saisi pour « Ajourné » ne part pas avec une autre décision.
    const r = await def.value.jouer(props.dossier, { ...v, delai: issue.value?.needs_deadline ? v.delai : '' });
    emit('fait', def.value.fait(props.dossier, r || {}));
  } catch (e) {
    erreur.value = e.message || 'L’acte n’a pas été enregistré.';
  } finally {
    occupe.value = false;
  }
}
const cadre = ref(null);
onMounted(() => { cadre.value?.scrollIntoView?.({ block: 'nearest' }); cadre.value?.focus?.({ preventScroll: true }); });
</script>

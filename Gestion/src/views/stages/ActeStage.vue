<template>
  <!-- S1 — MANDAT-40, lot 26 : un acte sur un stage, ce qu'il demande et ce qu'il produit, avant de l'enregistrer. -->
  <form ref="cadre" tabindex="-1" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4 outline-none" data-stage="acte" @submit.prevent="enregistrer">
    <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ def.label }}</h4>
    <p class="mt-1 text-caption leading-relaxed text-ln-gray-600">{{ def.texte(stage) }}</p>

    <div v-if="acte === 'schedule_defense'" class="mt-3 flex flex-wrap gap-4">
      <div>
        <label for="stage-date" class="block text-caption font-semibold text-ln-gray-700">Date — obligatoire</label>
        <input id="stage-date" v-model="v.date" type="date" :min="demain" :class="champ" />
      </div>
      <div class="min-w-[200px] flex-1">
        <label for="stage-lieu" class="block text-caption font-semibold text-ln-gray-700">Lieu</label>
        <input id="stage-lieu" v-model="v.lieu" type="text" :class="champ" class="w-full" />
      </div>
    </div>

    <template v-if="acte === 'grade'">
      <div class="mt-3 flex flex-wrap gap-4">
        <div v-for="n in NOTES" :key="n.cle">
          <label :for="'stage-' + n.cle" class="block text-caption font-semibold text-ln-gray-700">{{ n.label }} — sur 20</label>
          <input :id="'stage-' + n.cle" v-model="v[n.cle]" type="text" inputmode="decimal" autocomplete="off" :class="champ" class="w-28" @change="calculer" />
        </div>
      </div>
      <p v-if="apercu" class="mt-3 rounded-sm-ln bg-ln-gray-50 p-3 text-caption text-ln-gray-700" role="status" data-stage="apercu">
        Note finale : <b class="text-body-sm font-semibold text-ln-gray-900">{{ note(apercu.final_grade) }} sur 20</b>. {{ lireApercu(apercu) }}</p>
    </template>

    <div v-if="acte === 'cancel'" class="mt-3">
      <label for="stage-motif" class="block text-caption font-semibold text-ln-gray-700">Motif — obligatoire</label>
      <textarea id="stage-motif" v-model="v.motif" rows="3" class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-2 text-body-sm" />
    </div>

    <p v-if="erreur" class="mt-3 rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
    <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
      <span v-if="reste" class="mr-auto text-caption text-ln-gray-500">{{ reste }}</span>
      <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="emit('fermer')">Revenir</button>
      <button type="submit" class="ln-btn-primary" :disabled="!!reste || occupe">{{ def.label }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { previewInternshipGrade } from '../../api/stages.js';
import { ACTES, lireApercu, lireNote, manque, note } from './actes.js';

/** Props : `acte` — la clé rendue par le serveur ; `stage` — la ligne lue. */
const props = defineProps({
  acte: { type: String, required: true },
  stage: { type: Object, required: true },
});
/** Événements : `fermer` ; `fait(phrase)` — l'acte est enregistré. */
const emit = defineEmits(['fermer', 'fait']);
const champ = 'mt-1 block h-10 rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm';
const NOTES = [{ cle: 'rapport', label: 'Rapport' }, { cle: 'oral', label: 'Soutenance' }];
const def = computed(() => ACTES[props.acte]);
const v = reactive({ date: '', lieu: '', rapport: '', oral: '', motif: '' });
const apercu = ref(null);
const erreur = ref('');
const occupe = ref(false);
const reste = computed(() => manque(props.acte, v, apercu.value));
const d = new Date(Date.now() + 86400000);
const demain = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

// La note est définitive : elle ne s'enregistre que telle que le serveur vient de la calculer. Changer une saisie l'efface.
let demande = 0;
async function calculer() {
  const [r, o] = [lireNote(v.rapport), lireNote(v.oral)];
  if (props.acte !== 'grade' || apercu.value || r == null || o == null) return;
  const moi = ++demande;
  erreur.value = '';
  try {
    const lu = await previewInternshipGrade({ internship_name: props.stage.name, grade_report: r, grade_oral: o });
    if (moi === demande) apercu.value = lu;
  } catch (e) {
    if (moi === demande) erreur.value = e.message || 'La note n’a pas pu être calculée.';
  }
}
let attenteSaisie = null;
watch(() => [v.rapport, v.oral], () => {
  demande += 1;
  apercu.value = null;
  clearTimeout(attenteSaisie);
  attenteSaisie = setTimeout(calculer, 500);
});

async function enregistrer() {
  if (reste.value || occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  try {
    const r = await def.value.jouer(props.stage, v);
    emit('fait', def.value.fait(props.stage, v, r || {}));
  } catch (e) {
    erreur.value = e.message || 'L’acte n’a pas été enregistré.';
  } finally {
    occupe.value = false;
  }
}
const cadre = ref(null);
onMounted(() => { cadre.value?.scrollIntoView?.({ block: 'nearest' }); cadre.value?.focus?.({ preventScroll: true }); });
</script>

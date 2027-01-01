<template>
  <!-- S2 — MANDAT-41, lot 6 (DEC-394, Q-40-15) : la scolarité écrit le quiz avec le texte ; deux questions sont tirées au sort par lecteur. -->
  <section class="mt-5" aria-labelledby="quiz-titre">
    <h4 id="quiz-titre" class="text-[14px] font-semibold text-ln-gray-900">Quiz · {{ questions.length }} question{{ questions.length > 1 ? 's' : '' }}</h4>
    <p class="mt-0.5 text-caption text-ln-gray-600">Chaque lecteur en reçoit deux, au hasard. Il doit réussir les deux.</p>

    <ol v-if="!ouvert && questions.length" class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200">
      <li v-for="(q, i) in questions" :key="q.name" class="px-4 py-3 text-body-sm text-ln-gray-900">
        <p class="font-semibold">{{ i + 1 }}. {{ q.question_text }}<span v-if="q.section" class="ml-1.5 text-caption font-normal text-ln-gray-600">{{ q.section }}</span></p>
        <ul class="mt-1">
          <li v-for="(c, n) in q.choices" :key="n" :class="LETTRES[n] === q.correct ? 'font-semibold text-ln-success' : 'text-ln-gray-700'">{{ LETTRES[n] }}. {{ c }}<span v-if="LETTRES[n] === q.correct"> · bonne réponse</span></li>
        </ul>
      </li>
    </ol>
    <button v-if="!ouvert && modifiable" type="button" class="ln-btn-secondary mt-3" @click="ouvrir">{{ questions.length ? 'Modifier le quiz…' : 'Écrire le quiz…' }}</button>

    <form v-if="ouvert" class="mt-3 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="garder">
      <fieldset v-for="(b, i) in brouillon" :key="b.cle" class="mb-5 border-b border-ln-gray-200 pb-5" :disabled="busy">
        <legend class="flex w-full items-center text-body-sm font-semibold text-ln-gray-900">Question {{ i + 1 }}
          <button type="button" class="ln-btn-secondary ml-auto" :aria-label="(aRetirer === b.cle ? 'Confirmer : retirer la question ' : 'Retirer la question ') + (i + 1)" @click="retirer(b, i)">{{ aRetirer === b.cle ? 'Confirmer le retrait' : 'Retirer' }}</button></legend>
        <label :for="'quiz-q' + b.cle" class="mt-2 block text-caption font-semibold text-ln-gray-700">Énoncé</label>
        <textarea :id="'quiz-q' + b.cle" v-model="b.question_text" rows="2" maxlength="500" class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-2 text-body-sm text-ln-gray-900" />
        <p :id="'quiz-c' + b.cle" class="mt-2 text-caption font-semibold text-ln-gray-700">Réponses : cochez la bonne</p>
        <div v-for="(l, n) in LETTRES" :key="l" class="mt-1.5 flex items-center gap-2" role="group" :aria-labelledby="'quiz-c' + b.cle">
          <input v-model="b.correct" type="radio" :name="'quiz-bonne-' + b.cle" :value="l" :aria-label="'La réponse ' + l + ' est la bonne'" class="h-4 w-4 accent-ln-blue-900" />
          <input v-model="b.choices[n]" type="text" maxlength="140" :aria-label="'Réponse ' + l" class="h-10 min-w-0 flex-1 rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm text-ln-gray-900" />
        </div>
        <label :for="'quiz-s' + b.cle" class="mt-2 block text-caption font-semibold text-ln-gray-700">Article (facultatif)</label>
        <input :id="'quiz-s' + b.cle" v-model="b.section" type="text" maxlength="140" placeholder="Art. 28" class="mt-1 h-10 w-full max-w-[240px] rounded-sm-ln border border-ln-gray-300 px-2 text-body-sm text-ln-gray-900" />
      </fieldset>
      <button v-if="brouillon.length < maximum" type="button" class="ln-btn-secondary" :disabled="busy" @click="ajouter">+ Ajouter une question</button>
      <StateBanner v-if="refus" class="mt-3" variant="error" lead="Refusé." :text="refus" />
      <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
        <span v-if="reste || manquePourPublier" class="mr-auto text-caption text-ln-gray-600" role="status">{{ reste || manquePourPublier }}</span>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="ouvert = false">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="busy || !!reste">{{ busy ? 'Enregistrement…' : 'Enregistrer le quiz' }}</button>
      </div>
    </form>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { saveMandatoryDocumentQuiz } from '../../api/referentiel.js';
import { LETTRES, aEnvoyer, manqueAuQuiz } from './obligatoires.js';

const props = defineProps({
  document: { type: String, required: true },
  version: { type: String, default: '' },          // la version lue : un second éditeur est refusé
  questions: { type: Array, default: () => [] },   // [{ name, question_text, choices, correct, section }]
  minimum: { type: Number, default: 2 },
  maximum: { type: Number, default: 30 },
  modifiable: { type: Boolean, default: false },
});
/** `garde(phrase)` : le quiz est enregistré, la page relit le document ; `ouvert(oui)` : une saisie est en cours, la page ne la perd pas. */
const emit = defineEmits(['garde', 'ouvert']);
const ouvert = ref(false);
const brouillon = ref([]);
const refus = ref('');
const { busy, jouer } = useActe();
watch(ouvert, (oui) => emit('ouvert', oui), { flush: 'sync' });
const aRetirer = ref(0);
let cle = 0;
const vierge = () => ({ cle: (cle += 1), question_text: '', choices: ['', '', '', ''], correct: '', section: '' });
const reste = computed(() => manqueAuQuiz(brouillon.value));
// Un quiz court se garde et se reprend : il ne se publie pas encore, et l'écran le dit avant l'enregistrement.
const manquePourPublier = computed(() => { const n = props.minimum - brouillon.value.length; return n > 0 ? 'Il manquera ' + (n > 1 ? n + ' questions' : 'une question') + ' pour publier ce document.' : ''; });
/** Une question écrite ne part pas d'un seul clic. */
function retirer(b, i) {
  if (aRetirer.value !== b.cle && [b.question_text, ...b.choices].some((t) => t.trim())) { aRetirer.value = b.cle; return; }
  brouillon.value.splice(i, 1); aRetirer.value = 0;
}
function ajouter() { brouillon.value.push(vierge()); }
function ouvrir() {
  refus.value = ''; aRetirer.value = 0;
  brouillon.value = props.questions.map((q) => ({ ...q, cle: (cle += 1), choices: [...q.choices] }));
  while (brouillon.value.length < props.minimum) ajouter();
  ouvert.value = true;
}
async function garder() {
  refus.value = '';
  try {
    await jouer(async () => {
      const out = await saveMandatoryDocumentQuiz({ name: props.document, modified: props.version, questions: aEnvoyer(brouillon.value) });
      ouvert.value = false;
      emit('garde', 'Le quiz compte ' + out.questions.length + ' question' + (out.questions.length > 1 ? 's' : '') + '.');
    });
  } catch (e) { refus.value = e.message || 'Le quiz n’est pas gardé.'; }
}
</script>

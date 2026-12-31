<template>
  <div>
    <header class="mb-4 flex flex-wrap items-end gap-3">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Qualité · <b class="font-semibold text-ln-gray-900">Questionnaires d’évaluation</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Questionnaires d’évaluation</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Les questions posées aux étudiants sur chaque enseignement. Un seul questionnaire sert à la fois.</p>
      </div>
      <button v-if="lu.can_create && !saisie" type="button" class="ln-btn-primary ml-auto" :disabled="busy" @click="rediger(null)">+ Rédiger un questionnaire</button>
    </header>

    <div ref="annonce" class="scroll-mt-24">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
      <StateBanner v-if="etat !== 'loading' && etat !== 'error' && !sert" variant="warning" lead="Aucun questionnaire ne sert." text="Les évaluations des enseignements ne s’ouvrent pas aux étudiants." />
    </div>

    <form v-if="saisie" class="mt-4 rounded-md-ln border border-ln-blue-900 p-5" @submit.prevent="enregistrer">
      <h2 class="text-[17px] font-semibold text-ln-gray-900">{{ saisie.name ? 'Modifier le questionnaire' : 'Rédiger un questionnaire' }}</h2>
      <label for="questionnaire-nom" class="mt-4 block text-body-sm font-semibold text-ln-gray-900">Nom</label>
      <input id="questionnaire-nom" v-model="saisie.nom" type="text" maxlength="140" :disabled="busy" placeholder="Évaluation des enseignements 2026-2027" :class="CHAMP" />
      <ol class="mt-5 flex flex-col gap-4">
        <li v-for="(q, i) in saisie.lignes" :key="q.cle" class="rounded-md-ln border border-ln-gray-200 p-4">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="mr-auto text-body-sm font-semibold text-ln-gray-900">Question {{ i + 1 }}</h3>
            <button type="button" class="ln-btn-secondary" :disabled="busy || i === 0" :aria-label="'Monter la question ' + (i + 1)" @click="deplacer(i, -1)">↑</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy || i === saisie.lignes.length - 1" :aria-label="'Descendre la question ' + (i + 1)" @click="deplacer(i, 1)">↓</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy || saisie.lignes.length === 1" :aria-label="'Retirer la question ' + (i + 1)" @click="saisie.lignes.splice(i, 1)">Retirer</button>
          </div>
          <label :for="'q-texte-' + q.cle" class="mt-3 block text-caption font-semibold text-ln-gray-700">Texte de la question</label>
          <input :id="'q-texte-' + q.cle" v-model="q.question_text" type="text" maxlength="500" :disabled="busy" :class="CHAMP" />
          <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label :for="'q-forme-' + q.cle" class="block text-caption font-semibold text-ln-gray-700">Réponse attendue</label>
              <select :id="'q-forme-' + q.cle" v-model="q.question_type" :disabled="busy" :class="CHAMP">
                <option v-for="t in lu.types" :key="t" :value="t">{{ FORMES[t] || t }}</option>
              </select>
            </div>
            <div>
              <label :for="'q-categorie-' + q.cle" class="block text-caption font-semibold text-ln-gray-700">Catégorie, dans les résultats</label>
              <select :id="'q-categorie-' + q.cle" v-model="q.category" :disabled="busy" :class="CHAMP">
                <option value="" disabled>—</option>
                <option v-for="c in lu.categories" :key="c" :value="c">{{ CATEGORIES[c] || c }}</option>
              </select>
            </div>
          </div>
          <template v-if="aChoix(q)">
            <label :for="'q-choix-' + q.cle" class="mt-3 block text-caption font-semibold text-ln-gray-700">Réponses proposées, une par ligne</label>
            <textarea :id="'q-choix-' + q.cle" v-model="q.choix" rows="4" :disabled="busy" class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900" />
          </template>
          <label class="mt-3 flex items-center gap-2 text-body-sm text-ln-gray-900">
            <input v-model="q.is_mandatory" type="checkbox" class="h-4 w-4" :disabled="busy" /> L’étudiant doit y répondre
          </label>
        </li>
      </ol>
      <button type="button" class="ln-btn-secondary mt-4" :disabled="busy || saisie.lignes.length >= 40" @click="saisie.lignes.push(ligne())">+ Ajouter une question</button>
      <StateBanner v-if="erreur" class="mt-4" variant="error" lead="Refusé." :text="erreur" />
      <div class="mt-5 flex flex-wrap items-center justify-end gap-2">
        <p v-if="reste" class="mr-auto text-body-sm text-ln-gray-500">{{ reste }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="saisie = null">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="busy || !!reste">{{ busy ? 'Envoi…' : 'Enregistrer' }}</button>
      </div>
    </form>

    <BlockState v-else-if="etat !== 'ready'" class="mt-4" :state="etat" :title="etat === 'error' ? 'Lecture impossible' : 'Aucun questionnaire'"
                :message="etat === 'error' ? lecture.error.value?.message : lu.can_create ? 'Rédigez le premier, puis mettez-le en service.' : 'Le responsable qualité rédige le premier.'"
                :rows="3" :row-height="56" :skeleton-widths="[220, 160, 120]" @retry="lecture.load" />

    <div v-else class="mt-4 grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <WorkQueue title="Questionnaires" :items="file" :selected-id="choisi" state="ready" @select="choisir" />
      <div ref="panneau" class="scroll-mt-24">
        <ObjectPanel v-if="doc" :title="doc.questionnaire_name" :subtitle="nombre(doc)" state="ready">
          <p v-if="doc.campaigns" class="text-body-sm text-ln-gray-700">Des campagnes l’emploient déjà : ses questions ne changent plus. Pour les changer, partez de lui pour en rédiger un autre.</p>
          <p v-else-if="doc.has_sections" class="text-body-sm text-ln-gray-700">Rédigé par sections au Desk : ses questions se lisent et se changent là-bas.</p>
          <ol class="mt-3 flex list-decimal flex-col gap-3 pl-5">
            <li v-for="q in doc.questions" :key="q.name" class="text-body-sm text-ln-gray-900">
              <span class="font-semibold">{{ q.question_text }}</span>
              <span class="block text-caption text-ln-gray-500">{{ CATEGORIES[q.category] || q.category }} · {{ FORMES[q.question_type] || q.question_type }}{{ q.is_mandatory ? '' : ' · facultative' }}</span>
              <span v-if="q.options.length" class="block text-caption text-ln-gray-700">{{ q.options.join(' · ') }}</span>
            </li>
          </ol>
          <form v-if="acte" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="servir">
            <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ libelle }}</h4>
            <p class="mt-1 text-body-sm text-ln-gray-700">{{ effet(doc, lu.questionnaires) }}</p>
            <StateBanner v-if="erreur" class="mt-3" variant="error" lead="Refusé." :text="erreur" />
            <div class="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="acte = false">Annuler</button>
              <button type="submit" class="ln-btn-primary" :disabled="busy">{{ busy ? 'Envoi…' : libelle }}</button>
            </div>
          </form>
          <template #actions><ActionBar v-if="!acte" :actions="boutons" @act="agir" /></template>
        </ObjectPanel>
      </div>
    </div>
  </div>
</template>

<script setup>
/** S1 — MANDAT-40, lot 48 (T2-05, T2-06) — les questionnaires d'évaluation des enseignements. Qui rédige : le serveur le dit (`can_create`, `can_edit`). */
import { computed, nextTick, onMounted, ref } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, WorkQueue } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { listEvaluationQuestionnaires, saveEvaluationQuestionnaire, useEvaluationQuestionnaire } from '../../api/referentiel.js';
import { CATEGORIES, FORMES, aChoix, effet, envoi, ligne, manque, nombre } from './questionnaires.js';

const CHAMP = 'mt-1 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900';
const lecture = useResource(listEvaluationQuestionnaires, { isEmpty: (d) => !d?.questionnaires?.length });
const { busy, jouer } = useActe();
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const lu = computed(() => lecture.data.value || { can_create: false, questionnaires: [], types: [], categories: [] });
const choisi = ref(null);
const saisie = ref(null);
const acte = ref(false);
const erreur = ref('');
const fait = ref('');
const annonce = ref(null);
const panneau = ref(null);

const sert = computed(() => lu.value.questionnaires.some((d) => d.is_active));
const doc = computed(() => lu.value.questionnaires.find((d) => d.name === choisi.value) || lu.value.questionnaires[0] || null);
const file = computed(() => lu.value.questionnaires.map((d) => ({ id: d.name, title: d.questionnaire_name, subtitle: nombre(d),
  status: d.is_active ? 'publiee' : 'brouillon', statusLabel: d.is_active ? 'Sert' : 'Ne sert pas' })));
const libelle = computed(() => (doc.value?.is_active ? 'Retirer du service' : 'Mettre en service'));
const reste = computed(() => (saisie.value ? manque(saisie.value.nom, saisie.value.lignes) : ''));
const boutons = computed(() => [
  ...(doc.value.can_edit ? [{ key: 'modifier', label: 'Modifier…', kind: 'secondary' }] : []),
  ...(lu.value.can_create && doc.value.questions.length ? [{ key: 'copier', label: 'En rédiger un autre à partir de lui…', kind: 'secondary' }] : []),
  { key: 'servir', label: libelle.value + '…', kind: doc.value.is_active ? 'secondary' : 'primary' },
]);

async function choisir(nom) {
  if (busy.value) return;
  choisi.value = nom; acte.value = false; erreur.value = ''; fait.value = '';
  await nextTick();
  panneau.value?.scrollIntoView?.({ block: 'nearest' });
}
function agir(cle) {
  fait.value = ''; erreur.value = '';
  if (cle === 'servir') { choisi.value = doc.value.name; acte.value = true; } else rediger(doc.value, cle === 'copier');
}
function rediger(d, copie = false) {
  fait.value = ''; erreur.value = '';
  saisie.value = { name: copie ? null : d?.name || null, modified: copie ? null : d?.modified || null, nom: copie || !d ? '' : d.questionnaire_name,
    lignes: d ? d.questions.map((q) => ligne(q)) : [ligne()] };
}
function deplacer(i, pas) {
  const l = saisie.value.lignes;
  l.splice(i + pas, 0, ...l.splice(i, 1));
}
const montrer = async () => { await nextTick(); annonce.value?.scrollIntoView?.({ block: 'nearest' }); };

async function enregistrer() {
  const s = saisie.value;
  if (reste.value) return;
  erreur.value = '';
  try {
    await jouer(async () => {
      const out = await saveEvaluationQuestionnaire({ name: s.name || undefined, modified: s.modified || undefined, values: { questionnaire_name: s.nom.trim(), questions: s.lignes.map(envoi) } });
      const servait = lu.value.questionnaires.find((d) => d.name === out.name)?.is_active;
      choisi.value = out.name; saisie.value = null; acte.value = false;
      fait.value = '« ' + s.nom.trim() + ' » est gardé.' + (servait ? '' : ' Mettez-le en service pour que les prochaines évaluations l’emploient.');
    }, lecture.load);
    if (fait.value) await montrer();
  } catch (e) { erreur.value = e.message || 'Le questionnaire n’est pas gardé.'; }
}
async function servir() {
  const d = doc.value;
  erreur.value = '';
  try {
    await jouer(async () => {
      const out = await useEvaluationQuestionnaire({ name: d.name, is_active: d.is_active ? 0 : 1, modified: d.modified });
      acte.value = false;
      fait.value = '« ' + d.questionnaire_name + ' » ' + (out.is_active ? 'sert désormais.' : 'ne sert plus.') + (out.stopped.length ? ' ' + out.stopped.map((t) => '« ' + t + ' »').join(', ') + (out.stopped.length > 1 ? ' ne servent plus.' : ' ne sert plus.') : '');
    }, lecture.load);
    if (fait.value) await montrer();
  } catch (e) { erreur.value = e.message || 'Rien n’a changé.'; }
}
onMounted(lecture.load);
</script>

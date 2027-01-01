<template>
  <!-- S1 — MANDAT-40, lot 23 (T4-33) — les suspensions en cours, et les accès Moodle restés fermés après leur terme : aucune
       tâche ne les rouvre, seul un geste le fait. Rien à dire : rien à l'écran. -->
  <section v-if="erreur || fermes.length || actives.length" class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200" aria-labelledby="suspensions-titre">
    <header class="flex flex-wrap items-baseline gap-x-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <h2 id="suspensions-titre" class="text-[14px] font-semibold text-ln-gray-900">Suspensions disciplinaires</h2>
      <p class="text-caption text-ln-gray-500">{{ resume }}</p>
    </header>
    <div v-if="erreur" class="flex flex-wrap items-center gap-3 px-4 py-3 text-body-sm text-ln-gray-700" role="alert">
      {{ erreur }} <button type="button" class="ln-btn-secondary" @click="lire">Réessayer</button>
    </div>
    <StateBanner v-if="message" :variant="message.ok ? 'success' : 'error'" :lead="message.ok ? 'Demandé.' : 'Refusé.'" :text="message.texte" />
    <ul v-if="fermes.length">
      <li v-for="s in fermes" :key="s.name" class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ln-gray-100 px-4 py-2.5 last:border-b-0">
        <span class="min-w-0 flex-1 text-body-sm text-ln-gray-900">
          <b class="font-semibold">{{ s.qui }}</b> · <button type="button" class="font-mono text-caption text-ln-blue-600 underline-offset-2 hover:underline" @click="emit('ouvrir', s.name)">{{ s.name }}</button>
          <span class="block text-caption text-ln-gray-600">{{ s.pourquoi }}</span>
        </span>
        <span class="inline-flex gap-2">
          <button v-if="aConfirmer === s.name" type="button" class="ln-btn-secondary" :disabled="busy" @click="aConfirmer = ''">Annuler</button>
          <button type="button" :class="aConfirmer === s.name ? 'ln-btn-primary' : 'ln-btn-secondary'" :disabled="busy" @click="rouvrir(s)">
            {{ aConfirmer === s.name ? 'Confirmer la réouverture' : 'Rouvrir l’accès Moodle…' }}
          </button>
        </span>
      </li>
    </ul>
    <details v-if="actives.length" class="border-t border-ln-gray-200 px-4 py-2.5" :open="!fermes.length && actives.length < 4">
      <summary class="cursor-pointer text-body-sm font-semibold text-ln-gray-700">En cours : {{ actives.length }}</summary>
      <ul class="mt-1">
        <li v-for="s in actives" :key="s.name" class="py-1 text-body-sm text-ln-gray-900">
          {{ s.qui }} · <button type="button" class="font-mono text-caption text-ln-blue-600 underline-offset-2 hover:underline" @click="emit('ouvrir', s.name)">{{ s.name }}</button>
          <span class="text-caption text-ln-gray-600"> · {{ s.pourquoi }}</span>
        </li>
      </ul>
    </details>
  </section>
</template>

<script setup>
/**
 * Les deux lectures et le geste sont ceux du serveur (`discipline.py`), réservés au personnel de la discipline : un lecteur
 * refusé ne voit pas le panneau, et la page reste. D'où ce chargement à part — `useResource` ferait du refus celui de la page.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import { isDenied } from '../../api/client.js';
import { listActiveSuspensions, listSuspensionsNeedingReactivation } from '../../api/dossiers-read.js';
import { reactivateMoodleAfterExpiry } from '../../api/dossiers.js';
import { ligneActive, ligneFermee } from './suspensions.js';

const emit = defineEmits(['ouvrir']);
// S2 — MANDAT-41, lot 30 : un acte posé sur la page (appel jugé, suspension levée) change ces lignes ; elles restaient celles d'avant.
const props = defineProps({ acteEnCours: { type: Boolean, default: false } });
watch(() => props.acteEnCours, (v) => { if (!v) lire(); });
const lues = ref({ actives: [], fermes: [] });
const erreur = ref('');
const message = ref(null);
const aConfirmer = ref('');
const busy = ref(false);
const actives = computed(() => lues.value.actives.map(ligneActive));
const fermes = computed(() => lues.value.fermes.map(ligneFermee));
const resume = computed(() => (erreur.value ? 'Lecture impossible' : fermes.value.length
  ? fermes.value.length + ' accès Moodle à rouvrir : la période est finie, ou un appel la suspend.'
  : 'Aucun accès Moodle à rouvrir.'));

async function lire() {
  erreur.value = '';
  try {
    const [a, f] = await Promise.all([listActiveSuspensions(), listSuspensionsNeedingReactivation()]);
    lues.value = { actives: a?.active || [], fermes: f?.needing_reactivation || [] };
  } catch (err) {
    lues.value = { actives: [], fermes: [] };
    if (!isDenied(err)) erreur.value = 'Les suspensions ne se lisent pas : ' + (err.message || 'réessayez.');
  }
}
async function rouvrir(s) {
  if (aConfirmer.value !== s.name) { aConfirmer.value = s.name; message.value = null; return; }
  busy.value = true;
  try {
    await reactivateMoodleAfterExpiry({ name: s.name });
    message.value = { ok: true, texte: 'L’accès Moodle se rouvre en quelques minutes : ' + s.qui + '.' };
  } catch (err) {
    message.value = { ok: false, texte: err.message || 'La réouverture a échoué.' };
  } finally {
    aConfirmer.value = '';
    await lire();
    busy.value = false;
  }
}
onMounted(lire);
</script>

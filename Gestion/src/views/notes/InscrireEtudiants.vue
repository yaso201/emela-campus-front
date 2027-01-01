<template>
  <!-- S1 — MANDAT-39, lot 7 : inscrire des étudiants à une épreuve. La liste vient du serveur, à la règle même de l'acte ;
       une case cochée le reste quand la recherche change. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Inscrire des étudiants">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Inscrire des étudiants</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">{{ titre }}. Seuls les inscrits à la filière {{ filiere }} se proposent. Inscrire ne prévient personne.</p>
      </header>
      <div class="p-5">
        <label for="inscrire-recherche" class="text-body-sm font-semibold text-ln-gray-900">Nom ou matricule</label>
        <input id="inscrire-recherche" v-model="texte" type="search" autocomplete="off"
               class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
               @input="programmer" />
        <p class="mt-1 text-caption text-ln-gray-500" role="status">{{ etat }}</p>
        <StateBanner v-if="echec" class="mt-3" variant="error" lead="La liste ne se lit pas." :text="echec" />
        <ul v-if="lignes.length" class="mt-3 max-h-[320px] divide-y divide-ln-gray-100 overflow-y-auto rounded-sm-ln border border-ln-gray-200">
          <li v-for="c in lignes" :key="c.student">
            <label class="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ln-gray-50">
              <input type="checkbox" class="h-4 w-4" :checked="choisis.has(c.student)" :disabled="busy" @change="basculer(c)" />
              <span class="min-w-0 flex-1">
                <b class="block text-body-sm font-semibold text-ln-gray-900">{{ c.student_name }}</b>
                <span class="block text-caption text-ln-gray-600">{{ precisionsCandidat(c) }}</span>
              </span>
            </label>
          </li>
        </ul>
        <StateBanner v-if="error" class="mt-3" variant="error" lead="Inscription refusée." :text="error" />
      </div>
      <footer class="flex flex-wrap items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">{{ horsListe }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!choisis.size || busy" @click="emit('submit', [...choisis.values()])">
          {{ choisis.size > 1 ? 'Inscrire ' + choisis.size + ' étudiants' : 'Inscrire' }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { listExamCandidates } from '../../api/exams.js';
import { precisionsCandidat } from './epreuve.js';

const props = defineProps({
  epreuve: { type: String, required: true },
  titre: { type: String, required: true },
  filiere: { type: String, default: '' },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);

const texte = ref('');
const rendu = ref(null);
const cherche = ref(true);
const echec = ref('');
const choisis = ref(new Map());
let minuteur = null;
let tour = 0;

const lignes = computed(() => rendu.value?.items || []);
const etat = computed(() => {
  if (echec.value) return '';
  if (cherche.value || !rendu.value) return 'Lecture…';
  if (!lignes.value.length) return texte.value.trim() ? 'Aucun étudiant à inscrire ne porte ce nom.' : 'Tous les inscrits de la filière figurent déjà à l’épreuve.';
  return rendu.value.truncated ? 'Les ' + lignes.value.length + ' premiers : précisez la recherche pour voir les autres.' : lignes.value.length + (lignes.value.length > 1 ? ' étudiants' : ' étudiant');
});
// Une case cochée puis sortie de la liste par la recherche part quand même : elle se dit.
const horsListe = computed(() => {
  const caches = [...choisis.value.values()].filter((c) => !lignes.value.some((l) => l.student === c.student));
  return caches.length ? 'Aussi choisis : ' + caches.map((c) => c.student_name).join(', ') + '.' : '';
});

function basculer(c) {
  const m = new Map(choisis.value);
  if (!m.delete(c.student)) m.set(c.student, c);
  choisis.value = m;
}
function programmer() {
  clearTimeout(minuteur);
  tour += 1;                       // une réponse en route ne vaut plus : la saisie a changé
  cherche.value = true; echec.value = '';
  minuteur = setTimeout(lire, 250);
}
async function lire() {
  const mien = tour;
  try {
    const lu = await listExamCandidates(props.epreuve, texte.value.trim());
    if (mien === tour) rendu.value = lu;
  } catch (e) {
    if (mien === tour) { rendu.value = null; echec.value = e.message || 'Réessayez.'; }
  } finally { if (mien === tour) cherche.value = false; }
}
onMounted(lire);
onBeforeUnmount(() => { clearTimeout(minuteur); tour += 1; });
</script>

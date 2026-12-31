<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Documents · <b class="font-semibold text-ln-gray-900">Vérifications</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Vérifications</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Un consulat, une école ou un employeur doute d’une pièce reçue. Comparez-la au registre, puis répondez.</p>
    </header>

    <div role="status" aria-live="polite"><StateBanner v-if="fait" variant="success" lead="Réponse envoyée." :text="fait" /></div>

    <template v-if="!choisie">
      <div class="mb-3 flex gap-2" role="group" aria-label="Questions montrées">
        <button v-for="o in [[false, 'En attente'], [true, 'Répondues']]" :key="o[1]" type="button" class="ln-btn-secondary" :aria-pressed="closes === o[0]"
                :class="closes === o[0] ? 'border-ln-blue-600 text-ln-blue-800' : ''" @click="voir(o[0])">{{ o[1] }}</button>
      </div>
      <BlockState v-if="liste.state.value !== 'ready'" :state="etatListe" :rows="4" :row-height="64" title="La liste ne se lit pas" :message="liste.error.value?.message || 'La lecture a échoué.'" @retry="relire" />
      <template v-else>
        <StateBanner v-if="!closes && !fait" v-bind="bilan(revues)" />
        <p v-if="closes && !revues.length" class="text-body-sm text-ln-gray-600">Aucune réponse donnée pour l’instant.</p>
        <ul v-if="revues.length" class="divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="r in revues" :key="r.name" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div class="min-w-0 flex-1 basis-[260px]">
              <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ r.student_name }}</b> · {{ r.piece }}</p>
              <p class="break-words text-body-sm text-ln-gray-700">Demandé par {{ r.organisme }}</p>
              <p class="text-caption" :class="r.en_retard ? 'font-semibold text-ln-error' : 'text-ln-gray-600'">{{ delai(r) }}</p>
            </div>
            <button type="button" class="ln-btn-secondary" :aria-label="(closes ? 'Relire : ' : 'Vérifier : ') + r.student_name" @click="ouvrir(r.name)">{{ closes ? 'Relire' : 'Vérifier' }}</button>
          </li>
        </ul>
      </template>
    </template>

    <template v-else>
      <button type="button" class="ln-btn-secondary mb-3" @click="fermer">Retour à la liste</button>
      <BlockState v-if="fiche.state.value !== 'ready'" :state="fiche.state.value === 'loading' ? 'loading' : 'error'" :rows="6" title="La question ne se lit pas"
                  :message="fiche.error.value?.message || 'La lecture a échoué.'" @retry="fiche.load({ name: choisie })" />
      <div v-else class="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="v-recu">
          <h2 id="v-recu" class="text-[15px] font-semibold text-ln-gray-900">Ce que le vérificateur a reçu</h2>
          <div class="mt-2 rounded-md-ln border border-ln-gray-200 bg-white p-4 text-body-sm text-ln-gray-900">
            <p><b class="font-semibold">{{ d.demandeur.organisme }}</b>, {{ d.demandeur.personne }}</p>
            <p class="break-words text-ln-gray-700">{{ d.demandeur.adresse }}</p>
            <p class="mt-3 whitespace-pre-line break-words">« {{ d.doute }} »</p>
            <p class="mt-3"><a v-if="d.fichier" :href="d.fichier" target="_blank" rel="noopener noreferrer" class="font-semibold text-ln-blue-700 underline">Ouvrir le document reçu</a>
              <span v-else class="text-ln-gray-600">Aucun document joint.</span></p>
          </div>

          <h2 class="mt-5 text-[15px] font-semibold text-ln-gray-900">{{ ouverte ? 'Votre réponse' : 'La réponse' }}</h2>
          <form v-if="ouverte" class="mt-2 rounded-md-ln border border-ln-gray-200 bg-white p-4" @submit.prevent>
            <p class="mb-3 text-caption text-ln-gray-600">{{ delai(d) }}</p>
            <label class="mb-1 block text-caption font-medium text-ln-gray-700" for="v-motif">Motif, envoyé au vérificateur</label>
            <textarea id="v-motif" v-model="motif" rows="4" maxlength="1000" class="w-full rounded-sm-ln border border-ln-gray-300 px-3 py-2 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
            <StateBanner v-if="refus" variant="error" lead="Refusé." :text="refus" />
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="ln-btn-primary" :disabled="busy || !pret" @click="repondre(true)">Conforme</button>
              <button type="button" class="ln-btn-secondary" :disabled="busy || !pret" @click="repondre(false)">Non conforme</button>
            </div>
            <p v-if="!pret" class="mt-2 text-caption text-ln-gray-600">Écrivez un motif pour répondre.</p>
          </form>
          <div v-else class="mt-2 rounded-md-ln border border-ln-gray-200 bg-white p-4 text-body-sm text-ln-gray-900">
            <p><b class="font-semibold">{{ d.statut }}</b>, par {{ d.traite_par || 'la scolarité' }}, le {{ heure(d.traite_le) }}</p>
            <p class="mt-2 whitespace-pre-line break-words">{{ d.motif }}</p>
          </div>

          <h2 class="mt-5 text-[15px] font-semibold text-ln-gray-900">Journal de la pièce</h2>
          <ol class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
            <li v-for="(j, i) in d.journal" :key="i" class="px-4 py-2 text-body-sm text-ln-gray-900">{{ j.evenement }} · {{ j.acteur }}
              <span class="block break-words text-caption text-ln-gray-600">{{ heure(j.creation) }}<template v-if="j.detail"> · {{ j.detail }}</template></span></li>
          </ol>
        </section>

        <section aria-labelledby="v-registre">
          <h2 id="v-registre" class="text-[15px] font-semibold text-ln-gray-900">La pièce au registre</h2>
          <StateBanner class="mt-2" v-bind="etatPiece(d)" />
          <dl class="rounded-md-ln border border-ln-gray-200 bg-white p-4 text-body-sm">
            <div v-for="l in lignes(d)" :key="l[0]" class="flex flex-wrap gap-x-2 py-0.5"><dt class="text-ln-gray-600">{{ l[0] }} :</dt><dd class="text-ln-gray-900">{{ l[1] }}</dd></div>
          </dl>
          <iframe v-if="d.piece.html" :srcdoc="d.piece.html" sandbox="" title="La pièce telle qu’émise" class="mt-3 h-[640px] w-full rounded-md-ln border border-ln-gray-200 bg-white" />
          <p v-else class="mt-3 text-body-sm text-ln-gray-600">Cette pièce n’a pas d’aperçu : comparez-la aux informations ci-dessus.</p>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 3 (DEC-390, V5 et V6). La clé `emit:documents` est la garde des trois points d'entrée. */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { MOTIF_MIN, bilan, delai, etatPiece, heure, lignes } from './verification.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { answerReview, getReview, listReviews } from '../../api/verification.js';

const liste = useResource(listReviews, { isEmpty: () => false });
const fiche = useResource(getReview, { isEmpty: () => false });
const { busy, jouer } = useActe();
const closes = ref(false);
const choisie = ref('');
const motif = ref('');
const refus = ref('');
const fait = ref('');
const revues = computed(() => liste.data.value?.revues || []);
const etatListe = computed(() => (liste.state.value === 'loading' ? 'loading' : 'error'));
const d = computed(() => fiche.data.value);
const ouverte = computed(() => d.value?.statut === 'À traiter');
const pret = computed(() => motif.value.trim().length >= MOTIF_MIN);

const relire = () => liste.load({ closed: closes.value });
function voir(c) { closes.value = c; fait.value = ''; return relire(); }
function ouvrir(nom) { choisie.value = nom; motif.value = ''; refus.value = ''; fait.value = ''; return fiche.load({ name: nom }); }
function fermer() { choisie.value = ''; return relire(); }
async function repondre(conforme) {
  refus.value = '';
  try {
    await jouer(async () => {
      const rendu = await answerReview({ name: choisie.value, conforme, motif: motif.value.trim() });
      fait.value = `${rendu.demandeur.organisme} reçoit « ${rendu.statut.toLowerCase()} » par courriel.`;
    }, () => fiche.load({ name: choisie.value }));
  } catch (e) { refus.value = e.message || 'La réponse n’est pas partie.'; }
}
// « À traiter » mène droit à la question : `?numero=VRP-…`.
const demandee = useRoute().query.numero;
onMounted(() => (demandee ? ouvrir(String(demandee)) : relire()));
</script>

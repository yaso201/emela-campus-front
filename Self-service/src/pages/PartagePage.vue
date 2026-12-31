<script setup>
// S2 — MANDAT-42, lot 3 (DEC-390, V2 à V6) — « Partage de mes pièces ».
import { computed, onMounted, reactive, ref } from 'vue';
import { AlertCircle, CheckCircle2, Download, ShieldAlert } from 'lucide-vue-next';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import JournalPartage from '@/components/partage/JournalPartage.vue';
import { formatDate } from '@/composables/useDemarche';
import { complet, ditPartage, nomPiece, usePartage } from '@/composables/usePartage';

const { data, loading, error, busy, message, load, partager, accepter, refuser, retirer, telecharger } = usePartage();
const pieces = computed(() => (data.value?.pieces || []));
const valables = computed(() => pieces.value.filter((p) => p.active));
const vide = () => ({ document_uuid: '', organisme: '', personne: '', adresse: '', motif: '', duree_jours: 30 });
const saisie = reactive(vide());
const ouvert = ref(false);
const duree = reactive({}); // par demande : la durée choisie, 30 jours sinon
const aRetirer = ref('');

function commencer(piece) { ouvert.value = true; saisie.document_uuid = piece.document_uuid; }
async function envoyer() { if (await partager({ ...saisie })) { Object.assign(saisie, vide()); ouvert.value = false; } }
async function confirmerRetrait(p) { await retirer(p); aRetirer.value = ''; }
onMounted(load);
const champ = 'w-full rounded-md border border-ln-gray-300 bg-white px-3 py-2 text-sm min-h-[44px]';
const second = 'inline-flex items-center justify-center gap-2 rounded-md border border-ln-gray-300 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-900 min-h-[44px] hover:bg-ln-gray-50 disabled:opacity-60';
const premier = 'rounded-md bg-ln-blue-800 px-4 py-2 text-sm font-semibold text-white min-h-[44px] disabled:opacity-60';
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 px-4 py-6">
    <header>
      <h1 class="text-2xl font-bold text-ln-gray-900">Partage de mes pièces</h1>
      <p class="mt-1 text-sm text-ln-gray-600">Un consulat, une école ou un employeur vérifie une pièce avec votre accord, pour la durée que vous choisissez.</p>
    </header>

    <div role="status" aria-live="polite">
      <p v-if="message" class="flex items-start gap-2 rounded-md border p-3 text-sm"
         :class="message.ton === 'succes' ? 'border-ln-success/30 bg-ln-success-bg text-ln-success' : 'border-ln-error/30 bg-ln-error-bg text-ln-error'">
        <component :is="message.ton === 'succes' ? CheckCircle2 : AlertCircle" class="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /><span>{{ message.texte }}</span>
      </p>
    </div>

    <BlockSkeleton v-if="loading" />
    <BlockError v-else-if="error" title="Vos partages ne se lisent pas" :message="error" :retry="load" />
    <template v-else-if="data">
      <section v-if="data.demandes.length" aria-labelledby="p-demandes" class="space-y-3">
        <h2 id="p-demandes" class="text-base font-semibold text-ln-gray-900">On vous demande</h2>
        <article v-for="d in data.demandes" :key="d.name" class="space-y-3 rounded-lg border border-ln-blue-200 bg-white p-4">
          <p class="text-sm text-ln-gray-900"><b class="font-semibold">{{ d.organisme }}</b> veut vérifier : {{ d.piece }}</p>
          <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div><dt class="text-ln-gray-600">Qui</dt><dd class="break-words text-ln-gray-900">{{ d.personne }}, {{ d.adresse }}</dd></div>
            <div><dt class="text-ln-gray-600">Pourquoi</dt><dd class="break-words text-ln-gray-900">{{ d.motif }}</dd></div>
            <div><dt class="text-ln-gray-600">Répondre avant le</dt><dd class="text-ln-gray-900">{{ formatDate(d.repondre_avant) }}</dd></div>
          </dl>
          <p v-if="d.adresse_libre" class="flex items-start gap-2 rounded-md border border-ln-warning/40 bg-ln-warning-bg p-3 text-sm text-ln-warning">
            <ShieldAlert class="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /><span>Cette adresse n’appartient pas à un organisme. Assurez-vous de savoir qui vous écrit avant d’accepter.</span>
          </p>
          <div class="flex flex-wrap items-end gap-2">
            <label class="space-y-1"><span class="block text-sm font-medium text-ln-gray-700">Durée</span>
              <select v-model="duree[d.name]" :class="champ"><option :value="undefined">30 jours</option><option v-for="j in data.durees.filter((x) => x !== 30)" :key="j" :value="j">{{ j }} jours</option></select></label>
            <button type="button" :class="premier" :disabled="busy" @click="accepter(d, duree[d.name] || 30)">Accepter</button>
            <button type="button" :class="second" :disabled="busy" @click="refuser(d)">Refuser</button>
          </div>
        </article>
      </section>

      <section aria-labelledby="p-pieces" class="space-y-3">
        <h2 id="p-pieces" class="text-base font-semibold text-ln-gray-900">Mes pièces</h2>
        <p v-if="!pieces.length" class="rounded-lg border border-ln-gray-200 bg-white p-4 text-sm text-ln-gray-600">Aucune pièce émise pour l’instant. Demandez-en une dans « Documents ».</p>
        <ul v-else class="divide-y divide-ln-gray-200 rounded-lg border border-ln-gray-200 bg-white">
          <li v-for="p in pieces" :key="p.document_uuid" class="flex flex-wrap items-center justify-between gap-3 p-4">
            <div class="min-w-0 flex-1 basis-[220px] text-sm">
              <p class="font-medium text-ln-gray-900">{{ nomPiece(p) }}</p>
              <p :class="p.active ? 'text-ln-gray-600' : 'text-ln-error'">{{ p.active ? `Émise le ${formatDate(p.date)}` : 'Révoquée ou remplacée : elle ne se partage plus' }}</p>
            </div>
            <div v-if="p.active" class="flex flex-wrap gap-2">
              <button v-if="p.pdf" type="button" :class="second" :disabled="busy" :aria-label="'Télécharger le PDF : ' + nomPiece(p)" @click="telecharger(p)"><Download class="h-4 w-4" aria-hidden="true" />PDF</button>
              <button type="button" :class="second" :disabled="busy" :aria-label="'Partager : ' + nomPiece(p)" @click="commencer(p)">Partager</button>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="ouvert" aria-labelledby="p-nouveau" class="space-y-4 rounded-lg border border-ln-gray-200 bg-white p-4">
        <h2 id="p-nouveau" class="text-base font-semibold text-ln-gray-900">Partager une pièce</h2>
        <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="envoyer">
          <label class="space-y-1"><span class="text-sm font-medium text-ln-gray-700">Pièce</span>
            <select v-model="saisie.document_uuid" :class="champ"><option v-for="p in valables" :key="p.document_uuid" :value="p.document_uuid">{{ nomPiece(p) }}</option></select></label>
          <label class="space-y-1"><span class="text-sm font-medium text-ln-gray-700">Durée</span>
            <select v-model.number="saisie.duree_jours" :class="champ"><option v-for="j in data.durees" :key="j" :value="j">{{ j }} jours</option></select></label>
          <label class="space-y-1"><span class="text-sm font-medium text-ln-gray-700">Organisme</span><input v-model="saisie.organisme" type="text" maxlength="140" :class="champ" /></label>
          <label class="space-y-1"><span class="text-sm font-medium text-ln-gray-700">Personne</span><input v-model="saisie.personne" type="text" maxlength="140" :class="champ" /></label>
          <label class="space-y-1 sm:col-span-2"><span class="text-sm font-medium text-ln-gray-700">Son adresse de courriel</span>
            <input v-model="saisie.adresse" type="email" maxlength="140" :class="champ" aria-describedby="p-adresse" />
            <span id="p-adresse" class="block text-xs text-ln-gray-600">Le lien et le code partent à cette adresse, et à elle seule.</span></label>
          <label class="space-y-1 sm:col-span-2"><span class="text-sm font-medium text-ln-gray-700">Pourquoi</span><textarea v-model="saisie.motif" rows="2" maxlength="500" :class="champ" /></label>
          <div class="flex flex-wrap justify-end gap-2 sm:col-span-2">
            <button type="button" :class="second" @click="ouvert = false">Annuler</button>
            <button type="submit" :class="premier" :disabled="busy || !complet(saisie)">Envoyer le lien</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="p-partages" class="space-y-3">
        <h2 id="p-partages" class="text-base font-semibold text-ln-gray-900">Mes partages</h2>
        <p v-if="!data.partages.length" class="rounded-lg border border-ln-gray-200 bg-white p-4 text-sm text-ln-gray-600">Vous n’avez rien partagé.</p>
        <article v-for="p in data.partages" :key="p.name" class="space-y-2 rounded-lg border border-ln-gray-200 bg-white p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1 basis-[220px] text-sm">
              <p class="break-words text-ln-gray-900"><b class="font-semibold">{{ p.organisme }}</b> · {{ p.piece }}</p>
              <p class="break-words text-ln-gray-600">{{ p.personne }}, {{ p.adresse }}</p>
              <p :class="p.statut === 'Actif' ? 'font-medium text-ln-success' : 'text-ln-gray-600'">{{ ditPartage(p) }}</p>
            </div>
            <template v-if="p.statut === 'Actif'">
              <button v-if="aRetirer !== p.name" type="button" :class="second" :disabled="busy" :aria-label="'Retirer le partage : ' + p.organisme" @click="aRetirer = p.name">Retirer</button>
              <div v-else class="flex flex-wrap items-center gap-2 text-sm">
                <span>Le lien n’ouvrira plus rien.</span>
                <button type="button" :class="premier" :disabled="busy" @click="confirmerRetrait(p)">Confirmer le retrait</button>
                <button type="button" :class="second" @click="aRetirer = ''">Garder</button>
              </div>
            </template>
          </div>
          <JournalPartage v-if="p.journal.length" :lignes="p.journal" />
        </article>
      </section>
    </template>
  </div>
</template>

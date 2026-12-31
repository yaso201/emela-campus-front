<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Comptes étudiants</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Comptes étudiants</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Un étudiant entre dans son espace par le compte relié à sa fiche, à son adresse étudiante.</p>
    </header>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="6" :row-height="56" title="La liste ne se lit pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <template v-else>
      <div role="status" aria-live="polite">
        <StateBanner v-if="message" :variant="message.variant" :lead="message.lead" :text="message.text" />
      </div>
      <StateBanner v-if="refus" variant="error" lead="Refusé." :text="refus" />
      <StateBanner v-if="!message && !refus" v-bind="bilan(data)" />

      <div v-if="data.sans_compte.length || data.jamais_ouverts.length" class="mb-4 max-w-[420px]">
        <label class="mb-1 block text-caption font-medium text-ln-gray-700" for="comptes-filtre">Nom, matricule ou adresse</label>
        <input id="comptes-filtre" v-model="texte" type="search" autocomplete="off"
               class="h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
      </div>

      <section v-for="l in listes" :key="l.cle" class="mb-8" :aria-labelledby="'comptes-' + l.cle">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <h2 :id="'comptes-' + l.cle" class="text-[15px] font-semibold text-ln-gray-900">{{ l.titre }} · {{ l.total }}</h2>
          <button v-if="l.tous" type="button" class="ln-btn-secondary" :disabled="busy" @click="l.fait()">{{ l.tous }}</button>
        </div>
        <p v-if="!l.lignes.length" class="mt-1 text-body-sm text-ln-gray-600">{{ l.total ? 'Aucun ne correspond.' : l.vide }}</p>
        <ul v-else class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="f in l.lignes.slice(0, montre[l.cle])" :key="f.student" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div class="min-w-0 flex-1 basis-[260px]">
              <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ f.student_name }}</b> · {{ f.student }}</p>
              <p class="break-words text-body-sm text-ln-gray-700">{{ f.email || 'Sans adresse' }}</p>
              <p class="text-caption text-ln-gray-600">{{ l.dit(f) }}</p>
            </div>
            <button v-if="l.geste(f)" type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="l.geste(f) + ' : ' + f.student_name" @click="l.agir(f)">{{ l.geste(f) }}</button>
          </li>
        </ul>
        <button v-if="l.lignes.length > montre[l.cle]" type="button" class="ln-btn-secondary mt-2" @click="montre[l.cle] += PAGE">Montrer la suite ({{ l.lignes.length - montre[l.cle] }})</button>
      </section>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 2 (DEC-391, I3 et I5 ; Q-40-6). La clé `write:charpente` est la garde des cinq points d'entrée. */
import { computed, onMounted, reactive, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { PAGE, aInviter, aRelier, attend, bilan, ditInvite, ditInvites, ditOuvert, ditReprise, filtrer, geste } from './comptes.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { inviteStudent, inviteWaitingStudents, linkExistingStudentAccounts, listStudentAccounts, openStudentAccount } from '../../api/accounts.js';

const { state, data, error, load } = useResource(listStudentAccounts, { isEmpty: () => false });
const { busy, jouer } = useActe();
const texte = ref('');
const message = ref(null);
const refus = ref('');
const montre = reactive({ sans: PAGE, jamais: PAGE });
const listes = computed(() => {
  const d = data.value; const relier = aRelier(d); const inviter = aInviter(d);
  return [
    { cle: 'sans', titre: 'Sans compte', total: d.sans_compte.length, lignes: filtrer(d.sans_compte, texte.value), vide: 'Aucune fiche.', dit: attend, geste, agir: ouvrir,
      tous: relier > 1 ? `Relier les ${relier} comptes qui existent` : '', fait: () => acte(async () => ditReprise(await linkExistingStudentAccounts())) },
    { cle: 'jamais', titre: 'Jamais connectés', total: d.jamais_ouverts.length, lignes: filtrer(d.jamais_ouverts, texte.value), vide: 'Aucun compte.',
      dit: (c) => (c.invite ? 'Invitation envoyée.' : 'Aucune invitation envoyée.'), geste: (c) => (c.invite ? 'Renvoyer l’invitation' : 'Inviter'), agir: inviter1,
      tous: inviter > 1 ? `Inviter les ${inviter} qui n’ont rien reçu` : '', fait: () => acte(async () => ditInvites(await inviteWaitingStudents())) },
  ];
});

async function acte(faire) {
  message.value = null; refus.value = '';
  try { await jouer(async () => { message.value = await faire(); }, load); } catch (e) { refus.value = e.message || 'La demande n’a pas abouti.'; }
}
const ouvrir = (f) => acte(async () => ditOuvert(await openStudentAccount({ student: f.student }), f.student_name, data.value.validite_heures));
const inviter1 = (c) => acte(async () => ditInvite(await inviteStudent({ student: c.student }), data.value.validite_heures));
onMounted(load);
</script>

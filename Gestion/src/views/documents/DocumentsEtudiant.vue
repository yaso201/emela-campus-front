<template>
  <!-- S1 — MANDAT-40, lot 31 (T4-05) : les documents officiels d'un étudiant, et le certificat de scolarité, que la scolarité délivre
       sans demande. S2 — MANDAT-41, lot 4 : signé par la personne choisie, lisible en PDF. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-4 sm:p-6">
    <div class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Documents d’un étudiant">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ qui ? qui.student_name : 'Documents d’un étudiant' }}</h3>
        <p v-if="qui" class="mt-1 text-body-sm text-ln-gray-600">{{ [qui.student, qui.program_label, qui.academic_level_label].filter(Boolean).join(' · ') }}</p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <PeopleSearch id="documents-etudiant" kind="student" label="Étudiant" :selected="qui?.student || ''" @pick="choisir" />
        <div role="status" aria-live="polite">
          <StateBanner v-if="fait" variant="success" lead="Fait." :text="fait" />
          <StateBanner v-if="refus" variant="error" lead="Refusé." :text="refus" />
        </div>
        <div v-if="erreur" class="flex flex-wrap items-center gap-3 text-body-sm text-ln-gray-700" role="alert">
          {{ erreur }} <button type="button" class="ln-btn-secondary" @click="relire">Réessayer</button>
        </div>
        <template v-else-if="qui && lus">
          <p v-if="!lus.length" class="text-body-sm text-ln-gray-700">Aucun document délivré à cet étudiant.</p>
          <ul v-else class="divide-y divide-ln-gray-100 rounded-md-ln border border-ln-gray-200">
            <li v-for="d in lus" :key="d.name" class="px-4 py-3">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <b class="min-w-0 flex-1 text-body-sm font-semibold text-ln-gray-900">{{ d.titre }}</b>
                <StatusPill :status="d.revoquee ? 'renvoyee' : 'valide'" :label="d.revoquee ? 'Révoqué' : 'Valable'" />
                <a v-if="d.pdf" :href="d.pdf" target="_blank" rel="noopener" class="ln-btn-secondary inline-flex items-center" :aria-label="'Ouvrir le PDF : ' + d.titre">PDF</a>
                <button v-if="d.revocable && choisie !== d.name" type="button" class="ln-btn-secondary" :aria-label="'Révoquer : ' + d.titre" @click="choisie = d.name">Révoquer…</button>
              </div>
              <p class="mt-0.5 text-caption text-ln-gray-600">{{ d.detail }}</p>
              <RevocationPiece v-if="choisie === d.name" :request="d.demande" ouverte :relire="relire" @fait="fait = $event; choisie = ''" @fermer="choisie = ''" />
            </li>
          </ul>
        </template>
        <ChoixSignataire v-if="qui" id="certificat" document-type="attestation_scolarite" :busy="busy" @choix="signature = $event" />
      </div>
      <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="basis-full text-caption text-ln-gray-600">{{ qui ? 'L’étudiant trouve le certificat dans « Mes documents ».' : 'Choisissez l’étudiant.' }}</p>
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Fermer</button>
        <button type="button" class="ln-btn-primary" :disabled="busy || !qui || !signature.pret" @click="delivrer">{{ busy ? 'Envoi…' : 'Délivrer un certificat de scolarité' }}</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
/** Un refus de lecture se dit dans la fenêtre : `useResource` en ferait celui de la page. */
import { ref } from 'vue';
import { StateBanner, StatusPill } from '../../components/index.js';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { useActe } from '../../composables/useActe.js';
import { issueCertificate, listStudentDocuments } from '../../api/documents.js';
import ChoixSignataire from './ChoixSignataire.vue';
import RevocationPiece from './RevocationPiece.vue';
import { lireDocuments, resultatDeDelivrance } from './revocation.js';

const emit = defineEmits(['cancel']);
const { busy, jouer } = useActe();
const qui = ref(null);
const lus = ref(null);
const choisie = ref('');
const signature = ref({ pret: false });
const fait = ref('');
const refus = ref('');
const erreur = ref('');
let tour = 0;

async function relire() {
  const moi = ++tour;
  erreur.value = '';
  try {
    const out = await listStudentDocuments({ student_id: qui.value.student });
    if (moi === tour) lus.value = lireDocuments(out, qui.value.student_name);
  } catch (err) {
    if (moi === tour) { lus.value = null; erreur.value = 'Les documents ne se lisent pas : ' + (err.message || 'réessayez.'); }
  }
}
function choisir(s) {
  if (busy.value) return undefined;
  qui.value = s; lus.value = null; choisie.value = ''; fait.value = ''; refus.value = '';
  return relire();
}
async function delivrer() {
  if (!signature.value.pret) return;
  fait.value = ''; refus.value = '';
  try {
    await jouer(async () => { fait.value = resultatDeDelivrance(await issueCertificate({ student_id: qui.value.student, signatory: signature.value.signatory,
      on_behalf_of: signature.value.on_behalf_of }), qui.value.student_name); }, relire);
  } catch (err) { refus.value = err.message || 'Le certificat n’a pas été délivré.'; }
}
</script>

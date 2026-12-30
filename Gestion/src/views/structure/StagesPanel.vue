<template>
  <!-- S1 — MANDAT-40, lot 21 (T2-06) : la configuration des stages d'une filière, qui ne se créait qu'au Desk. Sans elle,
       l'étudiant de la filière ne peut pas déposer sa fiche de stage. -->
  <section class="mt-6" data-catalogue="stages">
    <div class="mb-2 flex flex-wrap items-center gap-3">
      <h4 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">Stages</h4>
      <button v-if="lue?.can_write" type="button" class="ln-btn-secondary ml-auto" :disabled="busy" @click="ouvrir">
        {{ lue.configured ? 'Modifier…' : '+ Configurer les stages' }}</button>
    </div>
    <StateBanner v-if="fait" :variant="fait.ok ? 'success' : 'warning'" :lead="fait.ok ? 'Enregistré.' : 'À vérifier.'" :text="fait.texte" />
    <p v-if="!lue" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-600">
      {{ illisible ? 'La configuration des stages ne se lit pas.' : 'Lecture…' }}
      <button v-if="illisible" type="button" class="ml-1 font-semibold text-ln-blue-600" @click="lire">Réessayer</button>
    </p>
    <StateBanner v-else-if="!lue.configured" variant="warning" lead="Stages non configurés."
                 :text="'Les étudiants de cette filière ne peuvent pas déposer de fiche de stage.' + (lue.can_write ? '' : ' Le responsable de la scolarité pose la configuration.')" />
    <dl v-else-if="lue.config" class="grid grid-cols-1 gap-x-6 gap-y-3 rounded-md-ln border border-ln-gray-200 px-4 py-3 text-body-sm sm:grid-cols-2">
      <div v-for="l in lignes" :key="l.label">
        <dt class="text-caption text-ln-gray-500">{{ l.label }}</dt>
        <dd class="font-semibold text-ln-gray-900">{{ l.valeur }}</dd>
      </div>
    </dl>
    <p v-else class="text-body-sm text-ln-gray-700">Configurés. Votre profil n’en lit pas les valeurs.</p>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" name="stages" :title="fenetre.titre" :subtitle="nom" :fields="fenetre.champs"
                   footnote="Une évaluation déjà finalisée n’est pas recalculée." :modification="fenetre.modification"
                   :confirm-label="fenetre.modification ? 'Enregistrer' : 'Configurer'" :refusal-lead="fenetre.modification ? 'Modification refusée.' : 'Création refusée.'"
                   :error="erreur" :busy="busy" @cancel="fenetre = null" @submit="enregistrer" />
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import CharpenteForm from './CharpenteForm.vue';
import { constat } from './saisie.js';
import { useActe } from '../../composables/useActe.js';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { getInternshipConfig, saveInternshipConfig } from '../../api/structure.js';

const props = defineProps({
  filiere: { type: String, required: true },
  nom: { type: String, default: '' },
});

const lecture = useResource(getInternshipConfig, { localDenial: true, isEmpty: (d) => !d });
const lue = computed(() => (lecture.state.value === 'ready' && memeContexte(lecture.dataParams.value, { program: props.filiere }) ? lecture.data.value : null));
const illisible = computed(() => ['error', 'denied', 'empty'].includes(lecture.state.value));
const lire = () => lecture.load({ program: props.filiere });

const n = (v) => String(Number(v) || 0).replace('.', ',');
const lignes = computed(() => {
  const c = lue.value?.config;
  return c ? [
    { label: 'Pondération de la note', valeur: `rapport ${n(c.weight_report)} %, soutenance ${n(c.weight_oral)} %, entreprise ${n(c.weight_company)} %` },
    { label: 'Absences injustifiées', valeur: `dès ${n(c.cap_threshold_1_pct)} % : 14 au plus ; dès ${n(c.cap_threshold_2_pct)} % : 10 au plus ; dès ${n(c.cap_threshold_3_pct)} % : stage invalidé` },
    { label: 'Délai de validation du tuteur', valeur: c.tutor_validation_days + ' jour' + (c.tutor_validation_days > 1 ? 's' : '') },
  ] : [];
});

const nombre = (v) => (v === '' || v == null ? null : Number(v));
/** Les deux règles du modèle, dites à la saisie ; le refus qui fait foi reste au serveur. */
const somme = (f) => {
  const poids = [f.weight_report, f.weight_oral, f.weight_company].map(nombre);
  const total = poids.reduce((t, x) => t + x, 0);
  return poids.includes(null) || Math.abs(total - 100) <= 0.01 ? null : { text: 'Les trois poids font ' + n(Math.round(total * 100) / 100) + ' % : il faut 100 %.', tone: 'error' };
};
const montants = (f) => {
  const s = [f.cap_threshold_1_pct, f.cap_threshold_2_pct, f.cap_threshold_3_pct].map(nombre);
  return s.includes(null) || (s[0] < s[1] && s[1] < s[2]) ? null : { text: 'Les trois seuils doivent monter.', tone: 'error' };
};
const CHAMPS = [
  { key: 'weight_report', label: 'Poids du rapport (%)' },
  { key: 'weight_oral', label: 'Poids de la soutenance (%)' },
  { key: 'weight_company', label: 'Poids de l’entreprise (%)', live: somme },
  { key: 'cap_threshold_1_pct', label: 'Absences injustifiées : note plafonnée à 14 dès (%)' },
  { key: 'cap_threshold_2_pct', label: 'Absences injustifiées : note plafonnée à 10 dès (%)' },
  { key: 'cap_threshold_3_pct', label: 'Absences injustifiées : stage invalidé dès (%)', live: montants },
  { key: 'tutor_validation_days', label: 'Délai de validation du tuteur (jours)', min: 1 },
];

/** La configuration relue est juste dessous : le succès ne la répète pas. */
const dire = (c) => (c.ok ? { ok: true, texte: 'La configuration relue est celle-ci.' } : c);

const busy = ref(false);
const { jouer } = useActe(busy);
const fait = ref(null);
const erreur = ref('');
const fenetre = ref(null);
function ouvrir() {
  const { config, defaults } = lue.value;
  fait.value = null; erreur.value = '';
  fenetre.value = { key: props.filiere, modification: !!config, modified: config?.modified, titre: config ? 'Modifier la configuration des stages' : 'Configurer les stages',
    champs: CHAMPS.map((c) => ({ min: 0, ...c, type: 'number', required: true, initial: (config || defaults)?.[c.key] })) };
}
async function enregistrer(values) {
  const program = props.filiere;
  const f = fenetre.value;
  erreur.value = '';
  try {
    await jouer(async () => {
      await saveInternshipConfig({ program, values, modified: f.modified });
      fenetre.value = null;
    }, async () => {
      if (props.filiere !== program) return;
      await lire();
      if (props.filiere === program) fait.value = dire(constat('Stages', CHAMPS, values, lue.value?.config));
    });
  } catch (e) { erreur.value = e.message || 'Refusé.'; }
}
watch(() => props.filiere, () => { fenetre.value = null; fait.value = null; lire(); }, { immediate: true });
</script>

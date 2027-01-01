<template>
  <div>
    <SocleTabs />
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Établissement · <b class="font-semibold text-ln-gray-900">Enseignants</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Enseignants</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div v-if="can('write:charpente')" class="flex flex-wrap gap-3">
        <button type="button" class="ln-btn-secondary" :disabled="state !== 'ready' && state !== 'empty'" @click="open('rattacher')">Rattacher une personne…</button>
        <button type="button" class="ln-btn-primary" :disabled="state !== 'ready' && state !== 'empty'" @click="open('create')">+ Créer un enseignant</button>
      </div>
    </header>

    <StateBanner v-if="done" :variant="doneVariant" lead="Enregistré." :text="done" />
    <StateBanner v-if="actError" variant="error" lead="L’acte a échoué." :text="actError" />

    <RattacherEnseignant v-if="form === 'rattacher'" :listes="data || {}" :error="formError" :busy="busy"
                         @cancel="close" @effacer="formError = ''" @submit="rattacher" />
    <CharpenteForm v-else-if="form" :key="form" name="enseignant"
                   :title="editing ? 'Modifier — ' + editing.instructor_name : 'Créer un enseignant'"
                   :subtitle="editing ? '' : 'Une seule saisie : la personne, son compte, sa fiche d’employé et sa fiche d’enseignant.'"
                   :fields="fields" :confirm-label="editing ? 'Enregistrer' : 'Créer et inviter'"
                   :refusal-lead="editing ? 'Modification refusée.' : 'Création refusée.'"
                   :error="formError" :busy="busy"
                   :footnote="editing ? 'L’adresse est celle du compte : elle ne se modifie pas ici.' : 'La personne choisit elle-même son mot de passe.'"
                   @cancel="close" @submit="submit" />
    <Confirmation v-if="aFermer" :title="'Désactiver ' + aFermer.instructor_name + ' ?'"
                  :text="texteFermeture(aFermer)"
                  confirm-label="Désactiver l’enseignant" :busy="busy" :error="formError" @cancel="aFermer = null" @confirm="basculer(aFermer)" />
    <Confirmation v-if="pinDe" :title="'Réinitialiser le PIN de ' + pinDe.instructor_name + ' ?'" :text="textePin(pinDe)"
                  confirm-label="Réinitialiser le PIN" :busy="busy" :error="formError" @cancel="pinDe = null" @confirm="reinitialiserPin" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="56" :state-title="state === 'error' ? 'Lecture impossible' : 'Aucun enseignant'"
                :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Le planning et la répartition ne proposent que les enseignants créés ici.'"
                :skeleton-widths="[240, 120, 160, 160, 220]" @retry="load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Enseignant</th>
          <th :class="headTh" class="!text-left">Statut</th>
          <th :class="headTh" class="!text-left">Département</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="can('write:charpente')" :class="headTh"><span class="sr-only">Actions</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="e in items" :key="e.name">
          <td :class="bodyTd" class="!h-14 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ e.instructor_name }}</b>
            <span class="block text-caption text-ln-gray-500">{{ e.email || 'sans adresse' }}</span>
          </td>
          <td :class="bodyTd" class="!h-14 !text-left">{{ e.instructor_type || '—' }}</td>
          <td :class="bodyTd" class="!h-14 !text-left">{{ e.department_name || '—' }}</td>
          <td :class="bodyTd" class="!h-14 !text-left">
            <StatusPill :status="e.is_active ? 'valide' : 'echue'" :label="e.is_active ? 'Actif' : 'Inactif'" />
            <span v-if="etatDuCompte(e) || etatDuPin(e)" class="block text-caption text-ln-gray-500">{{ [etatDuCompte(e), etatDuPin(e)].filter(Boolean).join(' · ') }}</span>
          </td>
          <td v-if="can('write:charpente')" :class="bodyTd" class="!h-14 !text-right">
            <button v-if="e.is_active && e.user && !e.ever_connected" type="button" class="ln-btn-secondary mr-2" :disabled="busy"
                    :aria-label="'Réinviter ' + e.instructor_name" @click="inviter(e)">Réinviter</button>
            <button v-if="pinReinitialisable(e)" type="button" class="ln-btn-secondary mr-2" :disabled="busy"
                    :aria-label="'PIN oublié… de ' + e.instructor_name" @click="demanderPin(e)">PIN oublié…</button>
            <button type="button" class="ln-btn-secondary mr-2" :disabled="busy" :aria-label="'Modifier ' + e.instructor_name" @click="open('edit', e)">Modifier…</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy"
                    :aria-label="(e.is_active ? 'Désactiver ' : 'Réactiver ') + e.instructor_name"
                    @click="e.is_active ? demander(e) : basculer(e)">{{ e.is_active ? 'Désactiver…' : 'Réactiver' }}</button>
          </td>
        </tr>
      </template>
    </DenseTable>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, A-3 : les enseignants. Lecture et écriture : la scolarité (GA), sous `write:charpente`. */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import Confirmation from './Confirmation.vue';
import RattacherEnseignant from './RattacherEnseignant.vue';
import SocleTabs from './SocleTabs.vue';
import { modifications } from './modifications.js';
import { champsEnseignant, etatDuCompte, etatDuPin, phraseEnseignant, phraseFermeture, phrasePin, pinReinitialisable, texteFermeture, textePin } from './enseignant.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { listTeachers, createTeacher, attachTeacher, updateTeacher, setTeacherActive, resendTeacherInvitation, resetTeacherPin } from '../../api/socle.js';

const { can } = useSession();
const { state, data, load } = useResource(listTeachers);
const { busy, jouer } = useActe();
const form = ref('');
const editing = ref(null);
const aFermer = ref(null);
const pinDe = ref(null);
const formError = ref('');
const actError = ref('');
const done = ref('');
const doneVariant = ref('success');

const items = computed(() => data.value?.items || []);
const fields = computed(() => champsEnseignant(data.value || {}, editing.value));
const subtitle = computed(() => {
  if (state.value !== 'ready') return 'Les enseignants proposés au planning et à la répartition.';
  const actifs = items.value.filter((e) => e.is_active).length;
  return actifs + (actifs > 1 ? ' enseignants actifs' : ' enseignant actif') + (items.value.length > actifs ? ' · ' + (items.value.length - actifs) + (items.value.length - actifs > 1 ? ' inactifs' : ' inactif') : '');
});

function effacer() { formError.value = ''; actError.value = ''; done.value = ''; }
function dire(phrase, variant = 'success') { done.value = phrase; doneVariant.value = variant; }
const relire = () => load({});

function open(which, e = null) { effacer(); editing.value = e; form.value = e ? e.name : which; }
function close() { form.value = ''; editing.value = null; }

async function submit(saisie) {
  formError.value = '';
  const cible = editing.value;
  const values = cible ? modifications(fields.value, cible, saisie) : null;
  if (cible && !values) { formError.value = 'Rien n’a changé.'; return; }
  try {
    await jouer(async () => {
      const lu = cible ? await updateTeacher({ name: cible.name, values }) : await createTeacher(saisie);
      close();
      dire(phraseEnseignant(lu), lu.invited === false ? 'warning' : 'success');
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
async function rattacher(saisie) {
  formError.value = '';
  try {
    await jouer(async () => {
      const lu = await attachTeacher(saisie);
      close();
      dire('Rattachement fait : ' + phraseEnseignant(lu), lu.invited === false ? 'warning' : 'success');
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
async function inviter(e) {
  effacer();
  try { await jouer(async () => dire(phraseEnseignant(await resendTeacherInvitation(e.name))), relire); } catch (err) { actError.value = err.message || 'Refusé.'; }
}
function demanderPin(e) { effacer(); pinDe.value = e; }
async function reinitialiserPin() {
  formError.value = '';
  const e = pinDe.value;
  try {
    await jouer(async () => {
      await resetTeacherPin(e.name);
      pinDe.value = null;
      dire(phrasePin(e));
    }, relire);
  } catch (err) { formError.value = err.message || 'Refusé.'; }
}
function demander(e) { effacer(); aFermer.value = e; }
async function basculer(e) {
  effacer();
  try {
    await jouer(async () => {
      const lu = await setTeacherActive({ name: e.name, active: e.is_active ? 0 : 1 });
      aFermer.value = null;
      dire(phraseFermeture(lu), lu.upcoming_sessions ? 'warning' : 'success');
    }, relire);
  } catch (err) { (aFermer.value ? formError : actError).value = err.message || 'Refusé.'; }
}
onMounted(relire);
</script>

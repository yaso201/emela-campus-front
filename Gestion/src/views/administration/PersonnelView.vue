<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Personnel</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Comptes du personnel</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <button v-if="can('grant_role')" type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrir(null)">+ Créer un compte</button>
    </header>

    <StateBanner v-if="done" :variant="doneVariant" lead="Enregistré." :text="done" />
    <StateBanner v-if="actError" variant="error" lead="L’acte a échoué." :text="actError" />

    <CompteForm v-if="form" :options="options" :compte="cible" :error="formError" :busy="busy" @cancel="form = false" @submit="enregistrer" />
    <Confirmation v-if="aFermer" :title="'Désactiver le compte de ' + aFermer.full_name + ' ?'"
                  text="La personne est déconnectée et ne peut plus entrer. Son profil est gardé : réactiver le compte le lui rend."
                  confirm-label="Désactiver le compte" :busy="busy" :error="formError" @cancel="aFermer = null" @confirm="basculer(aFermer)" />

    <DenseTable :state="state === 'denied' ? 'loading' : state" :row-height="56" :state-title="state === 'error' ? 'Lecture impossible' : 'Aucun compte du personnel'"
                :state-message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Créez le compte de chaque personne qui travaille dans Gestion, avec son profil.'"
                :skeleton-widths="[240, 160, 160, 220]" @retry="load({})">
      <template #head>
        <tr>
          <th :class="headTh" class="!text-left">Personne</th>
          <th :class="headTh" class="!text-left">Profil</th>
          <th :class="headTh" class="!text-left">État</th>
          <th v-if="can('grant_role')" :class="headTh"><span class="sr-only">Actions</span></th>
        </tr>
      </template>
      <template #body>
        <tr v-for="c in items" :key="c.user">
          <td :class="bodyTd" class="!h-14 !text-left">
            <b class="font-semibold text-ln-gray-900">{{ c.full_name }}</b>
            <span class="block text-caption text-ln-gray-500">{{ c.user }}</span>
          </td>
          <td :class="bodyTd" class="!h-14 !whitespace-normal !text-left">
            {{ c.profile || 'Aucun profil' }}
            <span v-if="c.programs.length" class="block text-caption text-ln-gray-500">{{ c.programs.join(', ') }}</span>
            <span v-else-if="c.needs_program" class="block text-caption font-semibold text-ln-error">Aucune filière : cette personne ne voit rien.</span>
          </td>
          <td :class="bodyTd" class="!h-14 !text-left">
            <StatusPill :status="c.enabled ? 'valide' : 'echue'" :label="c.enabled ? 'Actif' : 'Désactivé'" />
            <span v-if="c.enabled && !c.ever_connected" class="block text-caption text-ln-gray-500">jamais connecté</span>
          </td>
          <td v-if="can('grant_role')" :class="bodyTd" class="!h-14 !text-right">
            <button v-if="c.enabled && !c.profile" type="button" class="ln-btn-secondary mr-2" :disabled="busy"
                    :aria-label="'Appliquer un profil à ' + c.full_name" @click="ouvrir(c)">Appliquer un profil…</button>
            <button v-if="c.enabled && !c.ever_connected" type="button" class="ln-btn-secondary mr-2" :disabled="busy"
                    :aria-label="'Réinviter ' + c.full_name" @click="inviter(c)">Réinviter</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy"
                    :aria-label="(c.enabled ? 'Désactiver le compte de ' : 'Réactiver le compte de ') + c.full_name"
                    @click="c.enabled ? demander(c) : basculer(c)">{{ c.enabled ? 'Désactiver…' : 'Réactiver' }}</button>
          </td>
        </tr>
      </template>
    </DenseTable>
    <p class="mt-3 text-caption text-ln-gray-500">
      Changer un profil ou une filière : <router-link :to="{ name: 'admin' }" class="font-semibold">Rôles et portées</router-link>.
    </p>
  </div>
</template>

<script setup>
/** S1 — MANDAT-39, A-2 : les comptes du personnel. L'administration des accès seule (`grant_role`, System Manager). */
import { computed, onMounted, ref } from 'vue';
import { DenseTable, StateBanner, StatusPill, headTh, bodyTd } from '../../components/index.js';
import CompteForm from './CompteForm.vue';
import Confirmation from './Confirmation.vue';
import { phraseCompte } from './compte.js';
import { useSession } from '../../composables/useSession.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import {
  listStaffAccounts, getStaffOptions, createStaffAccount, applyStaffProfile, resendInvitation, setStaffAccountEnabled,
} from '../../api/socle.js';

const { can } = useSession();
const { state, data, load } = useResource(listStaffAccounts);
const { busy, jouer } = useActe();
const options = ref({ profiles: [], programs: [] });
const form = ref(false);
const cible = ref(null);
const aFermer = ref(null);
const formError = ref('');
const actError = ref('');
const done = ref('');
const doneVariant = ref('success');

const items = computed(() => data.value?.items || []);
const subtitle = computed(() => {
  if (state.value !== 'ready') return 'Une personne, un compte, un profil.';
  const actifs = items.value.filter((c) => c.enabled).length;
  return actifs + (actifs > 1 ? ' comptes actifs' : ' compte actif') + (items.value.length > actifs ? ' · ' + (items.value.length - actifs) + (items.value.length - actifs > 1 ? ' désactivés' : ' désactivé') : '');
});

function effacer() { formError.value = ''; actError.value = ''; done.value = ''; }
function dire(compte) {
  done.value = phraseCompte(compte);
  doneVariant.value = compte.invited === false ? 'warning' : 'success';
}
const relire = () => load({});

async function ouvrir(compte) {
  effacer();
  try {
    await jouer(async () => {
      options.value = await getStaffOptions();
      cible.value = compte;
      form.value = true;
    });
  } catch (e) { actError.value = e.message || 'Les profils n’ont pas pu être lus.'; }
}
async function enregistrer(p) {
  formError.value = '';
  try {
    await jouer(async () => {
      const lu = await (p.user ? applyStaffProfile(p) : createStaffAccount(p));
      form.value = false;
      dire(lu);
    }, relire);
  } catch (e) { formError.value = e.message || 'Refusé.'; }
}
async function inviter(c) {
  effacer();
  try { await jouer(async () => dire(await resendInvitation(c.user)), relire); } catch (e) { actError.value = e.message || 'Refusé.'; }
}
function demander(c) { effacer(); aFermer.value = c; }
async function basculer(c) {
  effacer();
  try {
    await jouer(async () => {
      const lu = await setStaffAccountEnabled({ user: c.user, enabled: c.enabled ? 0 : 1 });
      aFermer.value = null;
      doneVariant.value = 'success';
      done.value = 'Compte de ' + lu.full_name + ' ' + (lu.enabled ? 'réactivé' : 'désactivé') + '.';
    }, relire);
  } catch (e) { (aFermer.value ? formError : actError).value = e.message || 'Refusé.'; }
}
onMounted(relire);
</script>

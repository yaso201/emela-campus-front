<template>
  <!-- S1 — MANDAT-40, lot 19 (T4-31) : ouvrir le dossier de diplomation d'un étudiant. Il naît en brouillon, sans effet. -->
  <section class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-300 bg-white" data-diplomation="ouvrir">
    <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <h2 class="text-[14px] font-semibold text-ln-gray-900">Ouvrir un dossier de diplomation</h2>
      <p class="mt-0.5 text-caption text-ln-gray-500">Il naît en brouillon : rien ne change pour l’étudiant avant la décision du jury.</p>
    </header>
    <form class="flex flex-col gap-4 px-4 py-4" @submit.prevent="creer">
      <div>
        <PeopleSearch id="diplomation-etudiant" kind="student" label="Étudiant — obligatoire" :selected="etudiant?.student || ''" @pick="etudiant = $event" />
        <p v-if="etudiant" class="mt-1 text-caption text-ln-gray-700">
          Retenu : <b class="font-semibold">{{ etudiant.student_name }}</b> · {{ etudiant.student }}</p>
      </div>
      <div>
        <label for="diplomation-filiere" class="block text-caption font-semibold text-ln-gray-700">Filière du diplôme</label>
        <select id="diplomation-filiere" v-model="filiere" class="mt-1 h-10 w-full max-w-md rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm">
          <option value="">Sa filière actuelle{{ etudiant?.program_label ? ' — ' + etudiant.program_label : '' }}</option>
          <option v-for="p in options" :key="p.name" :value="p.name">{{ p.program_name || p.name }}</option>
        </select>
      </div>
      <p v-if="erreur" class="rounded-sm-ln bg-ln-error-bg p-3 text-caption text-ln-error" role="alert">{{ erreur }}</p>
      <div class="flex justify-end gap-2">
        <button type="button" class="ln-btn-secondary" :disabled="occupe" @click="emit('fermer')">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="!etudiant || occupe">Ouvrir le dossier</button>
      </div>
    </form>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import PeopleSearch from '../../components/PeopleSearch.vue';
import { useProgramScope } from '../../composables/useProgramScope.js';
import { createGraduationDossier } from '../../api/graduation.js';

/** Événements : `fermer` ; `cree({ name, nom })` — le numéro du dossier et le nom de l'étudiant. */
const emit = defineEmits(['fermer', 'cree']);
const { options, load } = useProgramScope();
onMounted(load);
const etudiant = ref(null);
const filiere = ref('');
const erreur = ref('');
const occupe = ref(false);
async function creer() {
  if (!etudiant.value || occupe.value) return;
  occupe.value = true;
  erreur.value = '';
  try {
    const r = await createGraduationDossier({ student_id: etudiant.value.student, filiere: filiere.value || null });
    emit('cree', { name: r.name, nom: etudiant.value.student_name });
  } catch (e) {
    erreur.value = e.message || 'Le dossier n’a pas été ouvert.';
  } finally {
    occupe.value = false;
  }
}
</script>

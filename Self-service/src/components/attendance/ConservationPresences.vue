<script setup>
// S2 — MANDAT-42, lot 5 — les durées de conservation des présences, et la purge à la main (administration du système).
// On compte toujours avant de supprimer : le bouton qui supprime n'existe qu'après un comptage non nul, et se confirme.
import { computed, onMounted, ref } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import AlertBlock from '@/components/ui/AlertBlock.vue';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import { callAttendanceApi } from './api.js';
import GesteNote from './GesteNote.vue';
import { ditMoment, pluriel } from './pilotage.js';

const API = 'attendance_app.lanem_attendance.api.attendance_compliance.';
const REGLES = [
  ['official_pdf', 'Feuilles de présence (PDF)', ['official_pdf']],
  ['attendance_event', 'Traces des séances (ouverture, signatures, fermeture)', ['attendance_event']],
  ['correction_audit', 'Corrections et leurs demandes', ['correction_event_audit', 'correction_ticket_audit']],
  ['device_fingerprint', 'Empreintes des appareils', ['device_fingerprint']],
  ['auth_log', 'Journal des accès par les services externes', ['auth_log']],
  ['paper_scan', 'Feuilles papier numérisées', ['paper_scan']],
];

const regle = ref(null);
const compte = ref(null);      // le dernier passage : { dry_run, results }
const charge = ref(true);
const occupe = ref('');
const confirme = ref(false);
const erreur = ref('');
const fait = ref('');

const parCible = computed(() => Object.fromEntries((compte.value?.results || []).map((r) => [r.target, r])));
const aSupprimer = computed(() => (compte.value?.results || []).reduce((n, r) => n + (r.record_count || 0), 0));
const echecs = computed(() => (compte.value?.results || []).filter((r) => r.status === 'Failed').length);
const depasse = (cibles) => cibles.reduce((n, c) => n + (parCible.value[c]?.record_count || 0), 0);

async function lire() {
  charge.value = true;
  erreur.value = '';
  try {
    regle.value = await callAttendanceApi(`${API}get_attendance_retention_policy`);
  } catch (e) {
    regle.value = null;
    erreur.value = e.message;
  } finally {
    charge.value = false;
  }
}

async function passer(aBlanc) {
  occupe.value = aBlanc ? 'compter' : 'supprimer';
  erreur.value = '';
  fait.value = '';
  try {
    const r = await callAttendanceApi(`${API}run_attendance_retention_purge`, { dry_run: aBlanc ? 1 : 0 });
    if (aBlanc) {
      compte.value = r;
    } else {
      const n = r.results.reduce((t, x) => t + (x.record_count || 0), 0);
      const rates = r.results.filter((x) => x.status === 'Failed').length;
      compte.value = await callAttendanceApi(`${API}run_attendance_retention_purge`, { dry_run: 1 });   // ce qui reste, relu
      fait.value = `${pluriel(n, 'enregistrement supprimé', 'enregistrements supprimés')}${rates ? `, ${pluriel(rates, 'règle en échec', 'règles en échec')}` : ''}. ${aSupprimer.value ? `Il en reste ${aSupprimer.value.toLocaleString('fr-FR')} : relancez.` : 'Il n’en reste aucun.'}`;
    }
    regle.value = await callAttendanceApi(`${API}get_attendance_retention_policy`);
  } catch (e) {
    erreur.value = e.message;
  } finally {
    occupe.value = '';
    confirme.value = false;
  }
}

onMounted(lire);
</script>

<template>
  <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white" aria-labelledby="conservation-titre">
    <div class="flex flex-col gap-3 border-b border-ln-gray-100 px-4 py-3 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 id="conservation-titre" class="text-sm font-semibold text-ln-gray-900">Durées de conservation</h2>
        <p v-if="regle" class="mt-1 text-xs text-ln-gray-600">
          {{ regle.purge_enabled ? 'Chaque mois, ce qui a dépassé sa durée est supprimé.' : 'La suppression mensuelle n’est pas activée : chaque mois, le système compte sans supprimer.' }}
          <template v-if="regle.last_run">
            Dernier passage le {{ ditMoment(regle.last_run.started_at) }} : {{ pluriel(regle.last_run.record_count, 'enregistrement', 'enregistrements') }}
            {{ regle.last_run.dry_run ? 'hors durée, rien de supprimé' : 'hors durée, supprimés' }}.
          </template>
        </p>
      </div>
      <div v-if="regle?.can_purge" class="flex shrink-0 flex-wrap gap-2">
        <button type="button" :disabled="!!occupe" @click="passer(true)"
          class="inline-flex min-h-[44px] items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-500 hover:text-ln-blue-900 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25">
          {{ occupe === 'compter' ? 'Comptage…' : 'Compter ce qui dépasse' }}
        </button>
        <button v-if="compte && aSupprimer" type="button" :disabled="!!occupe" @click="confirme = true"
          class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-error bg-white px-4 py-2 text-sm font-semibold text-ln-error disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ln-error/25">
          <Trash2 class="h-4 w-4" />
          Supprimer {{ pluriel(aSupprimer, 'enregistrement', 'enregistrements') }}
        </button>
      </div>
    </div>

    <div v-if="charge" class="p-4"><BlockSkeleton :lines="4" :show-title="false" /></div>
    <template v-else>
      <div v-if="erreur || fait || echecs" class="space-y-3 p-4">
        <BlockError v-if="erreur" title="Conservation indisponible" :message="erreur" :retry="lire" />
        <AlertBlock v-if="fait" severity="success" title="Suppression terminée" :description="fait" />
        <AlertBlock v-if="echecs" severity="warning" title="Comptage incomplet" :description="`${pluriel(echecs, 'règle n’a pas pu être lue', 'règles n’ont pas pu être lues')} : le détail est au journal des purges.`" />
      </div>
      <ul v-if="regle" class="divide-y divide-ln-gray-100">
        <li v-for="[cle, nom, cibles] in REGLES" :key="cle" class="flex items-center justify-between gap-4 px-4 py-3 text-sm">
          <span class="text-ln-gray-900">{{ nom }}</span>
          <span class="shrink-0 text-right text-ln-gray-700">
            {{ pluriel(regle[cle], 'an', 'ans') }}
            <span v-if="compte" class="block text-xs" :class="depasse(cibles) ? 'font-semibold text-ln-error' : 'text-ln-gray-500'">
              {{ depasse(cibles) ? `${depasse(cibles).toLocaleString('fr-FR')} hors durée` : 'rien hors durée' }}
            </span>
          </span>
        </li>
      </ul>
    </template>

    <GesteNote v-if="confirme" titre="Supprimer définitivement" verbe="Supprimer définitivement" danger :note="false" :occupe="occupe === 'supprimer'"
      :phrase="`${pluriel(aSupprimer, 'enregistrement a dépassé sa durée', 'enregistrements ont dépassé leur durée')}. Il n’y a pas de retour possible. Le journal garde le nombre et l’empreinte de ce qui est supprimé.`"
      @valider="passer(false)" @fermer="confirme = false" />
  </section>
</template>

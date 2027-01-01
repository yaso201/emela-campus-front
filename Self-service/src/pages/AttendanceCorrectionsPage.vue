<script setup>
// MANDAT-18 (L4-F) — « Corrections de présence » : la correction de l'enseignant (jusqu'à J+7, avec son PIN), celle de
// la scolarité (de J+8 à J+14), et les demandes de modification. Les états, les effets et les messages viennent du
// serveur, en français (revue du 08/12 : M8, M11 à M15, M19) ; un refus se dit par UNE PHRASE (l'appelant unique).
// Décider une demande et confirmer une correction de la scolarité se font dans la page, jamais par une boîte du
// navigateur (M14).
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { CheckCircle2, FilePlus2, KeyRound, Lock, Paperclip, RefreshCw, Search, Upload, X, XCircle } from 'lucide-vue-next';
import { callAttendanceApi, uploadPrivateFile } from '@/components/attendance/api.js';
import { lienDePiece } from '@/components/attendance/format.js';
import { seancesAContester } from '@/components/attendance/historique.js';
import { useProfileStore } from '@/stores/profile';
import AlertBlock from '@/components/ui/AlertBlock.vue';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';

const filters = reactive({
  student: '',
  student_group: '',
  ticket_status: 'Submitted',
  limit: 100,
});

const teacherForm = reactive({ reason: '', pin: '' });
const adminForm = reactive({ requested_status: 'Present', reason: '' });
const ticketForm = reactive({
  attendance_session: '',
  student: '',
  requested_status: 'Present',
  reason: '',
  evidence_ref: '',
});
// M14 : la décision d'une demande (accepter, refuser, avec son motif), et la ligne dont la correction attend sa
// confirmation.
const decision = reactive({ name: '', choix: '', motif: '' });
const confirmation = ref('');

const loading = ref(false);
const acting = ref('');
const creatingTicket = ref(false);
const uploadingTicketEvidence = ref(false);
const ticketFileInput = ref(null);
const ticketUploadedFilename = ref('');
const error = ref('');
const actionError = ref('');
const success = ref('');
const dashboard = ref(null);

const teacherRows = computed(() => dashboard.value?.teacher_queue || []);
const adminRows = computed(() => dashboard.value?.admin_queue || []);
const tickets = computed(() => dashboard.value?.tickets || []);
const summary = computed(() => dashboard.value?.summary || {});
const capabilities = computed(() => dashboard.value?.capabilities || {});
// MANDAT-18 (E3, Q10, Q11) : l'état du PIN et la fenêtre de correction viennent du serveur (horloge du serveur).
const pin = computed(() => dashboard.value?.pin || null);
const correctionWindow = computed(() => dashboard.value?.window || null);
const pinUsable = computed(() => Boolean(pin.value?.has_pin && pin.value?.status === 'Active' && !pin.value?.locked_until));

const ticketStatusOptions = ['All', 'Submitted', 'Under Review', 'Escalated', 'Approved', 'Rejected'];
// Les libellés en français (la valeur envoyée reste celle du serveur).
const TICKET_LABELS = {
  All: 'Toutes',
  Submitted: 'Envoyées',
  'Under Review': 'En examen',
  Escalated: 'Transmises',
  Approved: 'Acceptées',
  Rejected: 'Refusées',
};
const requestedStatusOptions = [
  { value: 'Present', label: 'Présent' },
  { value: 'Leave', label: 'Absence justifiée' },
];
// S2 — MANDAT-42, lot 27 (A-42-60) : l'étudiant choisit parmi SES absences ; ni référence, ni matricule, ni filtre du personnel.
const profil = useProfileStore();
const route = useRoute();
const estEtudiant = computed(() => profil.profile === 'student');
const historique = ref(null);
const seances = computed(() => seancesAContester(historique.value, tickets.value));

async function lireMesAbsences() {
  historique.value = await callApi('attendance_app.lanem_attendance.api.attendance_reconciliation.get_attendance_history');
  ticketForm.student = historique.value?.student_id || '';
  if (seances.value.some((s) => s.seance === route.query.seance)) ticketForm.attendance_session = route.query.seance;
}

async function ouvrir() {
  if (estEtudiant.value) filters.ticket_status = 'All';
  await loadDashboard();
  if (estEtudiant.value && dashboard.value) await lireMesAbsences().catch((err) => { error.value = err.message; });
}

const PRESENCE = { Present: 'présent', Leave: 'absence justifiée', Absent: 'absent' };

const inputClass = 'mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 '
  + 'focus:border-ln-blue-600 focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
const primaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln bg-ln-blue-800 px-3 py-2 '
  + 'text-sm font-semibold text-white hover:bg-ln-blue-900 disabled:opacity-50 focus:outline-none focus:ring-2 '
  + 'focus:ring-ln-blue-600/25';
const secondaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-gray-200 '
  + 'bg-white px-3 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-600 hover:text-ln-blue-900 '
  + 'disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
const dangerClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-error/30 '
  + 'bg-white px-3 py-2 text-sm font-semibold text-ln-error hover:bg-[#FEF2F2] disabled:opacity-50 focus:outline-none '
  + 'focus:ring-2 focus:ring-ln-error/25';
const labelClass = 'text-sm font-semibold text-ln-gray-900';

onMounted(ouvrir);

// MANDAT-18 (E4) : l'appelant unique des pages de présences ; un refus du serveur est UNE PHRASE.
function callApi(method, params = {}) {
  return callAttendanceApi(method, params);
}

// M8 : le rechargement n'efface pas le message de l'acte qui vient de le demander.
async function loadDashboard() {
  loading.value = true;
  error.value = '';
  try {
    dashboard.value = await callApi('attendance_app.lanem_attendance.api.attendance_corrections.get_attendance_correction_dashboard', filters);
  } catch (err) {
    dashboard.value = null;
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function filtrer() {
  success.value = '';
  actionError.value = '';
  loadDashboard();
}

function resetFilters() {
  filters.student = '';
  filters.student_group = '';
  filters.ticket_status = 'Submitted';
  filters.limit = 100;
  filtrer();
}

// MANDAT-28 (Q-28-18 a, VERDICT-MANDAT-28-STOP-DIAG) : la ligne de la file d'un étudiant sans présence notée à la
// séance (« non noté ») n'a pas de `student_attendance` ; elle se range par sa séance et son étudiant, pour que deux
// lignes sans présence ne partagent pas la même clé, ni l'acte en cours, ni la confirmation. `data-ligne` reste la
// présence, quand il y en a une (l4f-revue.mjs, M15).
function cleDeLigne(row) {
  return row.student_attendance || `${row.attendance_session}:${row.student}`;
}

function useRowForTicket(row) {
  ticketForm.attendance_session = row.attendance_session || '';
  ticketForm.student = row.student || '';
  // Une ligne sans présence ne se demande qu'en « Présent » : le serveur refuse tout autre statut.
  ticketForm.requested_status = !row.current_status || row.current_status === 'Absent' ? 'Present' : 'Leave';
  ticketForm.reason = '';
  ticketForm.evidence_ref = '';
  ticketUploadedFilename.value = '';
}

async function applyTeacherCorrection(row) {
  if (!teacherForm.reason.trim() || !teacherForm.pin.trim()) {
    success.value = '';
    actionError.value = 'Le motif et votre PIN sont requis pour corriger une présence.';
    return;
  }

  // Q11 : la fenêtre se lit sur l'horloge du serveur ; aucune date n'est envoyée.
  await runAction(`teacher:${cleDeLigne(row)}`, async () => {
    const result = await callApi('attendance_app.lanem_attendance.api.attendance_corrections.apply_teacher_correction', {
      attendance_session: row.attendance_session,
      student: row.student,
      reason: teacherForm.reason,
      pin: teacherForm.pin,
    });
    teacherForm.pin = '';
    return result?.message || `${row.student_name} : présence corrigée.`;
  });
}

function demanderConfirmation(row) {
  if (!adminForm.reason.trim()) {
    success.value = '';
    actionError.value = 'Le motif de la correction est requis.';
    return;
  }
  actionError.value = '';
  confirmation.value = cleDeLigne(row);
}

async function applyAdminCorrection(row) {
  await runAction(`admin:${cleDeLigne(row)}`, async () => {
    const result = await callApi('attendance_app.lanem_attendance.api.attendance_corrections.apply_admin_correction', {
      attendance_session: row.attendance_session,
      student: row.student,
      requested_status: adminForm.requested_status,
      reason: adminForm.reason,
    });
    confirmation.value = '';
    return result?.message || `${row.student_name} : présence corrigée.`;
  });
}

async function createTicket() {
  success.value = '';
  if (!ticketForm.attendance_session.trim() || !ticketForm.student.trim() || !ticketForm.reason.trim()) {
    actionError.value = 'La séance, l’étudiant et le motif sont requis pour une demande de modification.';
    return;
  }
  if (!ticketForm.evidence_ref) {
    actionError.value = 'La pièce justificative est requise pour une demande de modification.';
    return;
  }

  creatingTicket.value = true;
  actionError.value = '';
  try {
    const result = await callApi('attendance_app.lanem_attendance.api.attendance_corrections.create_attendance_modification_request', ticketForm);
    ticketForm.reason = '';
    ticketForm.evidence_ref = '';
    ticketUploadedFilename.value = '';
    if (estEtudiant.value) ticketForm.attendance_session = '';
    await loadDashboard();
    success.value = result?.message || 'Demande de modification envoyée : la scolarité va décider.';
  } catch (err) {
    actionError.value = err.message;
  } finally {
    creatingTicket.value = false;
  }
}

function openTicketFilePicker() {
  ticketFileInput.value?.click();
}

async function uploadTicketEvidence(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  uploadingTicketEvidence.value = true;
  actionError.value = '';
  success.value = '';
  try {
    // MANDAT-18 (E4) : le dépôt passe par l'appelant unique ; son refus dit sa phrase, jamais le corps brut.
    const uploaded = await uploadPrivateFile(file, { doctype: 'User', docname: window.user || '' });
    ticketForm.evidence_ref = uploaded.file_url || '';
    ticketUploadedFilename.value = uploaded.file_name || file.name;
  } catch (err) {
    actionError.value = err.message;
  } finally {
    uploadingTicketEvidence.value = false;
    if (ticketFileInput.value) ticketFileInput.value.value = '';
  }
}

function clearTicketEvidence() {
  ticketForm.evidence_ref = '';
  ticketUploadedFilename.value = '';
}

function ouvrirDecision(ticket, choix) {
  decision.name = ticket.name;
  decision.choix = choix;
  decision.motif = '';
  actionError.value = '';
}

function fermerDecision() {
  decision.name = '';
  decision.choix = '';
  decision.motif = '';
}

async function decideTicket(ticket) {
  if (!decision.motif.trim()) {
    success.value = '';
    actionError.value = 'Le motif de la décision est requis : le demandeur le lit.';
    return;
  }

  await runAction(`ticket:${ticket.name}`, async () => {
    const result = await callApi('attendance_app.lanem_attendance.api.attendance_corrections.decide_attendance_modification_request', {
      request_name: ticket.name,
      decision: decision.choix,
      decision_reason: decision.motif,
    });
    fermerDecision();
    return result?.message || `Demande ${ticket.name} décidée.`;
  });
}

async function runAction(key, fn) {
  acting.value = key;
  actionError.value = '';
  success.value = '';
  try {
    const message = await fn();
    await loadDashboard();
    // M8 : le message s'affiche après le rechargement, qui ne l'efface plus.
    success.value = message;
  } catch (err) {
    // MANDAT-18 (E4) : un acte refusé n'est pas une page indisponible — sa phrase, sans « Réessayer ».
    actionError.value = err.message;
  } finally {
    acting.value = '';
  }
}

function isActing(key) {
  return acting.value === key;
}

function formatCount(value) {
  return Number(value || 0).toLocaleString('fr-FR');
}

// S2 — MANDAT-42, lot 27 (A-42-61) : par la demande, pas par l'adresse du fichier, qui refusait la scolarité.
function adresseDeLaPiece(ticket) {
  return `/api/method/attendance_app.lanem_attendance.api.attendance_corrections.download_request_evidence?request_name=${encodeURIComponent(ticket.name)}`;
}

function nomDePiece(url) {
  return String(url || '').split('/').pop() || 'Pièce jointe';
}

function ticketStatusVisual(status) {
  if (status === 'Approved') return 'validated';
  if (status === 'Rejected') return 'failed';
  if (status === 'Escalated') return 'compensated';
  return 'pending';
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-ln-gray-900">Corrections de présence</h1>
        <p v-if="estEtudiant" class="mt-1 text-sm text-ln-gray-600">
          Vous avez été noté absent à tort ? Demandez une correction : la scolarité décide, et vous lisez sa réponse ici.
        </p>
        <p v-else class="mt-1 text-sm text-ln-gray-600">
          {{ correctionWindow?.note || 'Jusqu’à J+7, l’enseignant corrige ses séances ; de J+8 à J+14, la scolarité corrige. Une demande de modification se dépose ici.' }}
        </p>
      </div>
      <button type="button" :class="secondaryClass" :disabled="loading" @click="loadDashboard">
        <RefreshCw class="h-4 w-4" :class="{ 'motion-safe:animate-spin': loading }" />
        Actualiser
      </button>
    </header>

    <AlertBlock
      v-if="success"
      severity="success"
      title="Action enregistrée"
      :description="success"
    />

    <AlertBlock
      v-if="actionError"
      severity="error"
      title="Action refusée"
      :description="actionError"
    />

    <BlockError
      v-if="error"
      title="Corrections indisponibles"
      :message="error"
      :retry="loadDashboard"
    />

    <section v-if="!estEtudiant" class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
      <form class="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px_130px_auto]" @submit.prevent="filtrer">
        <label class="block">
          <span :class="labelClass">Étudiant</span>
          <input v-model="filters.student" type="text" :class="inputClass" placeholder="Matricule (E…)" />
        </label>
        <label class="block">
          <span :class="labelClass">Groupe</span>
          <input v-model="filters.student_group" type="text" :class="inputClass" placeholder="Code du groupe" />
        </label>
        <label class="block">
          <span :class="labelClass">Demandes</span>
          <select v-model="filters.ticket_status" :class="inputClass">
            <option v-for="option in ticketStatusOptions" :key="option" :value="option">
              {{ TICKET_LABELS[option] }}
            </option>
          </select>
        </label>
        <label class="block">
          <span :class="labelClass">Lignes au plus</span>
          <input v-model="filters.limit" type="number" min="1" max="500" :class="inputClass" />
        </label>
        <div class="flex items-end gap-2">
          <button type="submit" :class="primaryClass" :disabled="loading" aria-label="Filtrer les corrections">
            <Search class="h-4 w-4" />
          </button>
          <button type="button" :class="secondaryClass" :disabled="loading" @click="resetFilters">
            Réinitialiser
          </button>
        </div>
      </form>
    </section>

    <div v-if="loading" class="grid gap-4 md:grid-cols-3">
      <BlockSkeleton v-for="idx in 3" :key="idx" :lines="3" :show-title="false" />
    </div>

    <section v-else-if="dashboard && !estEtudiant" class="grid gap-4 md:grid-cols-3">
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Par l’enseignant, jusqu’à J+7</div>
        <div class="mt-2 text-2xl font-bold text-ln-gray-900">{{ formatCount(summary.teacher_queue) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Par la scolarité, de J+8 à J+14</div>
        <div class="mt-2 text-2xl font-bold text-ln-blue-800">{{ formatCount(summary.admin_queue) }}</div>
      </article>
      <article class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="text-xs font-semibold uppercase text-ln-gray-500">Demandes de modification</div>
        <div class="mt-2 text-2xl font-bold text-ln-warning">{{ formatCount(summary.tickets) }}</div>
      </article>
    </section>

    <section v-if="dashboard && capabilities.teacher_correction" class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
      <div class="border-b border-ln-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-ln-gray-900">Correction par l’enseignant, jusqu’à J+7</h2>
      </div>
      <div
        v-if="pin"
        class="flex flex-col gap-3 border-b border-ln-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between"
        :class="pinUsable ? 'bg-white' : 'bg-ln-warning-bg'"
        data-pin-etat
      >
        <div class="flex min-w-0 items-start gap-3">
          <Lock v-if="pin.locked_until" class="mt-0.5 h-5 w-5 flex-shrink-0 text-ln-warning" />
          <KeyRound v-else class="mt-0.5 h-5 w-5 flex-shrink-0" :class="pinUsable ? 'text-ln-success' : 'text-ln-warning'" />
          <div class="min-w-0">
            <div class="text-sm font-semibold text-ln-gray-900">Mon code PIN : {{ pin.status_label }}</div>
            <p class="mt-0.5 text-sm text-ln-gray-700">{{ pin.message }}</p>
          </div>
        </div>
        <RouterLink
          :to="pin.manage_path || '/account/security'"
          class="inline-flex min-h-[44px] flex-shrink-0 items-center justify-center rounded-md-ln border border-ln-gray-200 bg-white px-3 py-2 text-sm font-semibold text-ln-blue-800 hover:border-ln-blue-600"
        >
          {{ pin.has_pin ? 'Changer mon PIN' : 'Poser mon PIN' }}
        </RouterLink>
      </div>
      <div class="grid gap-3 border-b border-ln-gray-100 p-4 md:grid-cols-[minmax(0,1fr)_180px]">
        <label class="block">
          <span :class="labelClass">Motif de la correction</span>
          <input v-model="teacherForm.reason" type="text" :class="inputClass" placeholder="Motif" />
        </label>
        <input
          v-model="teacherForm.pin"
          type="password"
          inputmode="numeric"
          maxlength="6"
          pattern="[0-9]{6}"
          autocomplete="off"
          aria-label="Mon code PIN (six chiffres)"
          :disabled="!pinUsable"
          :class="inputClass"
          class="self-end disabled:bg-ln-gray-100"
          placeholder="PIN"
        />
      </div>
      <EmptyState
        v-if="teacherRows.length === 0"
        icon="CheckCircle2"
        label="Aucune présence à corriger"
        description="Aucune absence de vos séances des sept derniers jours."
      />
      <div v-else class="divide-y divide-ln-gray-100">
        <article
          v-for="row in teacherRows"
          :key="cleDeLigne(row)"
          :data-ligne="row.student_attendance"
          class="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
        >
          <div class="min-w-0">
            <div class="text-sm font-semibold text-ln-gray-900">{{ row.student_name }}</div>
            <div class="mt-1 text-xs text-ln-gray-500">
              {{ [row.course_name, row.session_label, row.room_name].filter(Boolean).join(' · ') }} · matricule {{ row.student }}
            </div>
            <div v-if="row.current_status_label" class="mt-1 text-xs text-ln-gray-700" data-presence-ligne>
              Présence : {{ row.current_status_label }}
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" :class="primaryClass" :disabled="!!acting || !pinUsable" @click="applyTeacherCorrection(row)">
              <CheckCircle2 class="h-4 w-4" />
              {{ isActing(`teacher:${cleDeLigne(row)}`) ? 'Correction…' : 'Présent' }}
            </button>
            <button type="button" :class="secondaryClass" @click="useRowForTicket(row)">
              Demander une modification
            </button>
          </div>
        </article>
      </div>
    </section>

    <section v-if="dashboard && capabilities.admin_correction" class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
      <div class="border-b border-ln-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-ln-gray-900">Correction par la scolarité, de J+8 à J+14</h2>
      </div>
      <div class="grid gap-3 border-b border-ln-gray-100 p-4 md:grid-cols-[200px_minmax(0,1fr)]">
        <label class="block">
          <span :class="labelClass">Présence corrigée en</span>
          <select v-model="adminForm.requested_status" :class="inputClass">
            <option v-for="option in requestedStatusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
        <label class="block">
          <span :class="labelClass">Motif de la correction</span>
          <input v-model="adminForm.reason" type="text" :class="inputClass" placeholder="Motif" />
        </label>
      </div>
      <EmptyState
        v-if="adminRows.length === 0"
        icon="CheckCircle2"
        label="Aucune présence à corriger"
        description="Aucune absence dans la fenêtre de la scolarité (J+8 à J+14)."
      />
      <div v-else class="divide-y divide-ln-gray-100">
        <article
          v-for="row in adminRows"
          :key="cleDeLigne(row)"
          :data-ligne="row.student_attendance"
          class="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
        >
          <div class="min-w-0">
            <div class="text-sm font-semibold text-ln-gray-900">{{ row.student_name }}</div>
            <div class="mt-1 text-xs text-ln-gray-500">
              {{ [row.course_name, row.session_label, row.room_name].filter(Boolean).join(' · ') }} · matricule {{ row.student }}
            </div>
            <div v-if="row.current_status_label" class="mt-1 text-xs text-ln-gray-700" data-presence-ligne>
              Présence : {{ row.current_status_label }}
            </div>
            <div
              v-if="confirmation === cleDeLigne(row)"
              class="mt-3 rounded-md-ln border border-ln-blue-200 bg-ln-blue-50 p-3"
              data-confirmer-correction
            >
              <p class="text-sm text-ln-gray-900">
                Confirmer : la présence de {{ row.student_name }} à la séance du {{ row.session_label }} passe
                « {{ PRESENCE[adminForm.requested_status] }} » (motif : « {{ adminForm.reason }} »).
              </p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button type="button" :class="primaryClass" :disabled="!!acting" @click="applyAdminCorrection(row)">
                  <CheckCircle2 class="h-4 w-4" />
                  {{ isActing(`admin:${cleDeLigne(row)}`) ? 'Correction…' : 'Confirmer la correction' }}
                </button>
                <button type="button" :class="secondaryClass" @click="confirmation = ''">Annuler</button>
              </div>
            </div>
          </div>
          <div v-if="confirmation !== cleDeLigne(row)" class="flex flex-wrap gap-2">
            <button type="button" :class="primaryClass" :disabled="!!acting" @click="demanderConfirmation(row)">
              <CheckCircle2 class="h-4 w-4" />
              Corriger
            </button>
            <button type="button" :class="secondaryClass" @click="useRowForTicket(row)">
              Demander une modification
            </button>
          </div>
        </article>
      </div>
    </section>

    <section v-if="dashboard && capabilities.ticket_create" class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
      <div class="mb-3 flex items-center gap-2">
        <FilePlus2 class="h-4 w-4 text-ln-blue-800" />
        <h2 class="text-sm font-semibold text-ln-gray-900">Nouvelle demande de modification</h2>
      </div>
      <p v-if="estEtudiant" class="mb-3 text-sm text-ln-gray-600">
        {{ seances.length ? 'Choisissez la séance, dites ce qui s’est passé, joignez une pièce : elle est obligatoire.' : 'Aucune absence à contester.' }}
      </p>
      <p v-else class="mb-3 text-sm text-ln-gray-600">
        Choisissez « Demander une modification » sur une ligne pour remplir la séance et l’étudiant.
      </p>
      <form v-if="!estEtudiant || seances.length" class="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px_minmax(0,1fr)_auto]" @submit.prevent="createTicket">
        <label v-if="estEtudiant" class="block md:col-span-2">
          <span :class="labelClass">Séance</span>
          <select v-model="ticketForm.attendance_session" :class="inputClass" required>
            <option value="" disabled>Choisir…</option>
            <option v-for="s in seances" :key="s.seance" :value="s.seance">{{ s.libelle }}</option>
          </select>
        </label>
        <label v-if="!estEtudiant" class="block">
          <span :class="labelClass">Séance (référence)</span>
          <input v-model="ticketForm.attendance_session" type="text" :class="inputClass" />
        </label>
        <label v-if="!estEtudiant" class="block">
          <span :class="labelClass">Étudiant (matricule)</span>
          <input v-model="ticketForm.student" type="text" :class="inputClass" placeholder="E…" />
        </label>
        <label class="block">
          <span :class="labelClass">Présence demandée</span>
          <select v-model="ticketForm.requested_status" :class="inputClass">
            <option v-for="option in requestedStatusOptions" :key="`demande-${option.value}`" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
        <label class="block">
          <span :class="labelClass">Motif</span>
          <input v-model="ticketForm.reason" type="text" :class="inputClass" />
        </label>
        <div class="flex items-end">
          <button type="submit" :class="primaryClass" :disabled="creatingTicket || !ticketForm.evidence_ref">
            <FilePlus2 class="h-4 w-4" />
            Envoyer la demande
          </button>
        </div>
      </form>
      <div v-if="!estEtudiant || seances.length" class="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref="ticketFileInput"
          type="file"
          class="hidden"
          aria-label="Joindre la pièce justificative de la demande"
          @change="uploadTicketEvidence"
        />
        <button type="button" :class="secondaryClass" :disabled="uploadingTicketEvidence" @click="openTicketFilePicker">
          <Upload class="h-4 w-4" />
          {{ uploadingTicketEvidence ? 'Envoi…' : 'Joindre la pièce justificative' }}
        </button>
        <span v-if="ticketForm.evidence_ref" class="text-xs text-ln-gray-500">{{ ticketUploadedFilename || nomDePiece(ticketForm.evidence_ref) }}</span>
        <button
          v-if="ticketForm.evidence_ref"
          type="button"
          class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md-ln text-ln-gray-500 hover:bg-ln-gray-50 hover:text-ln-error focus:outline-none focus:ring-2 focus:ring-ln-error/25"
          aria-label="Retirer la pièce justificative"
          @click="clearTicketEvidence"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </section>

    <section v-if="dashboard" class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
      <div class="border-b border-ln-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-ln-gray-900">{{ estEtudiant ? 'Mes demandes' : 'Demandes de modification' }}</h2>
      </div>
      <EmptyState
        v-if="tickets.length === 0"
        icon="Inbox"
        label="Aucune demande de modification"
        :description="estEtudiant ? 'Vos demandes et la réponse de la scolarité s’afficheront ici.' : 'Aucune demande ne correspond aux filtres.'"
      />
      <div v-else class="divide-y divide-ln-gray-100">
        <article v-for="ticket in tickets" :key="ticket.name" :data-demande="ticket.name" class="grid gap-3 p-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm font-semibold text-ln-gray-900">{{ ticket.student_name }}</h3>
              <StatusBadge :status="ticketStatusVisual(ticket.status)" :label="ticket.status_label" size="sm" />
            </div>
            <p class="mt-1 text-xs text-ln-gray-500">
              {{ [ticket.course_name, ticket.session_label, ticket.room_name].filter(Boolean).join(' · ') }} · demande {{ ticket.name }}
            </p>
            <p class="mt-2 text-sm text-ln-gray-700">
              Présence « {{ ticket.current_status_label }} » ; demandée : « {{ ticket.requested_status_label }} ».
            </p>
            <p class="mt-1 text-sm text-ln-gray-900">« {{ ticket.reason }} »</p>
            <p v-if="ticket.decision_reason" class="mt-1 text-sm text-ln-gray-900" data-reponse>Réponse de la scolarité : « {{ ticket.decision_reason }} »</p>
            <p v-if="ticket.evidence_ref" class="mt-1 text-xs text-ln-gray-500">
              <a
                v-if="lienDePiece(ticket.evidence_ref)"
                :href="adresseDeLaPiece(ticket)"
                target="_blank"
                rel="noopener"
                class="inline-flex min-h-[32px] items-center gap-1 font-semibold text-ln-blue-800 hover:underline"
              >
                <Paperclip class="h-3.5 w-3.5" /> {{ nomDePiece(ticket.evidence_ref) }}
              </a>
              <span v-else class="inline-flex items-center gap-1"><Paperclip class="h-3.5 w-3.5" /> {{ nomDePiece(ticket.evidence_ref) }}</span>
            </p>
            <form
              v-if="decision.name === ticket.name"
              class="mt-3 grid gap-2 rounded-md-ln border border-ln-blue-200 bg-ln-blue-50 p-3"
              data-decision-demande
              @submit.prevent="decideTicket(ticket)"
            >
              <p class="text-sm text-ln-gray-900">{{ decision.choix === 'Approved' ? ticket.accept_effect : ticket.refuse_effect }}</p>
              <label class="block">
                <span :class="labelClass">Motif (le demandeur le lit)</span>
                <textarea v-model="decision.motif" rows="2" :class="inputClass" required />
              </label>
              <div class="flex flex-wrap gap-2">
                <button type="submit" :class="decision.choix === 'Approved' ? primaryClass : dangerClass" :disabled="!!acting">
                  {{ isActing(`ticket:${ticket.name}`) ? 'Envoi…' : (decision.choix === 'Approved' ? 'Confirmer : accepter' : 'Confirmer : refuser') }}
                </button>
                <button type="button" :class="secondaryClass" @click="fermerDecision">Annuler</button>
              </div>
            </form>
          </div>
          <div
            v-if="capabilities.ticket_decide && !['Approved', 'Rejected'].includes(ticket.status) && decision.name !== ticket.name"
            class="flex flex-wrap gap-2"
          >
            <button type="button" :class="primaryClass" :disabled="!!acting" @click="ouvrirDecision(ticket, 'Approved')">
              <CheckCircle2 class="h-4 w-4" />
              Accepter
            </button>
            <button type="button" :class="dangerClass" :disabled="!!acting" @click="ouvrirDecision(ticket, 'Rejected')">
              <XCircle class="h-4 w-4" />
              Refuser
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

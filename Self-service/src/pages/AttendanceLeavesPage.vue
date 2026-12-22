<script setup>
// « Absences justifiées » — MANDAT-18 (E1, DEC-369, DEC-372). UNE SEULE VOIE : `Absence Justification`.
// L'étudiant : ses absences à justifier (échéance du serveur), ses demandes et leur état, deux dépôts (« Absence
// prévue », « Justificatif »), l'annulation tant que rien n'est décidé. La scolarité (responsable de la scolarité,
// gestionnaire académique) : les demandes à traiter, accepter, refuser avec un motif que l'étudiant lira.
// Le serveur dit le mode (`mode`), les actes offerts (`open`, `available_acts`, `selectable`, `can_review`), les délais
// et les phrases ; l'écran n'en calcule aucun. Un refus du serveur s'affiche en une phrase
// (`components/attendance/api.js`). C3 : la pièce n'est un lien que dans la vue de la scolarité (`attachment_link`) ;
// C5 : l'identifiant de l'étudiant s'affiche tel que le serveur le rend.
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import {
  CalendarPlus, CheckCircle2, FileCheck2, Paperclip, RefreshCw, Upload, X, XCircle,
} from 'lucide-vue-next';
import AlertBlock from '@/components/ui/AlertBlock.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { callAttendanceApi, uploadPrivateFile } from '@/components/attendance/api.js';
import {
  formatDay, formatPeriod, formatShortDate, formatSlot, lienDePiece, requestVisual,
} from '@/components/attendance/format.js';

const AJ = 'portal_app.api.academic.absence_justification';

const data = ref(null);
const loading = ref(false);
const acting = ref('');
const loadError = ref('');
const actionError = ref('');
// MANDAT-28 (AC-22, revue G5) : l'acte qui a levé l'erreur — 'declare', 'justify', `${acte}:${demande}`,
// `accept:${demande}`, `refuse:${demande}`. L'erreur se lit dans SON formulaire, s'il est à l'écran.
const actionErrorAt = ref('');
const success = ref('');
// MANDAT-34 (D-FRONT-ACCEPTATION-INCOMPLETE-VERTE-01) : une acceptation dont des présences restent à requalifier
// (`seances_non_requalifiees`, MANDAT-25 E3) ne se dit pas « C’est fait » : la phrase du serveur, qui les nomme, se
// lit en avertissement.
const aReprendre = ref('');

const mode = computed(() => data.value?.mode || '');
const pending = computed(() => data.value?.absences_to_justify || []);
const requests = computed(() => data.value?.justifications || []);
const open = computed(() => data.value?.open || {});

// ── L'étudiant ──
const panel = ref('');
const selected = ref([]);
const declareForm = reactive({ from_date: '', to_date: '', reason: '', attachment: null });
const justifyForm = reactive({ reason: '', attachment: null });
const uploading = ref('');

const selectedRows = computed(() => pending.value.filter((r) => selected.value.includes(r.student_attendance)));
const atTerm = computed(() => pending.value.find((r) => r.deadline?.at_term)?.deadline.at_term || '');
// MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-23) : « au » avant « du » se dit par une phrase de la page, et
// bloque l'envoi ; l'attribut `min` du champ ne le disait que par la bulle du navigateur. Dates ISO : l'ordre des
// chaînes est celui des jours.
const datesInversees = computed(() => !!(declareForm.from_date && declareForm.to_date
  && declareForm.to_date < declareForm.from_date));
const canDeclare = computed(() => declareForm.from_date && declareForm.to_date && !datesInversees.value
  && declareForm.reason.trim() && !uploading.value);

// MANDAT-28 (D-PRESENCE-ANNULATION-CONFIRMATION-01, Q-28-8) : un acte qui ne se reprend pas se confirme dans la carte
// de la demande, sans fenêtre. Le libellé de l'acte vient du serveur ; la question et les deux boutons, de la page.
const CONFIRMATIONS = {
  cancel: {
    // Audit de conception : U+202F avant « ? », U+00A0 avant « : » (D-PRESENCE-FINITIONS-ECRAN-01, part 1).
    question: 'Annuler cette demande ?',
    detail: 'Elle ne pourra pas être reprise : il faudra en déposer une nouvelle.',
    confirm: 'Confirmer l’annulation',
    keep: 'Garder la demande',
  },
};
const confirming = ref('');
const canJustify = computed(() => selectedRows.value.length > 0 && justifyForm.reason.trim()
  && justifyForm.attachment && !uploading.value);

// ── La scolarité ──
const FILTERS = [
  { value: 'to_decide', label: 'À décider' },
  { value: 'Approuvée', label: 'Acceptées' },
  { value: 'Rejetée', label: 'Refusées' },
  { value: 'all', label: 'Toutes' },
];
const filter = ref('to_decide');
const refusing = ref('');
const refuseReason = ref('');
// La demande dont `refuseReason` est le motif : refermé (Échap, « Annuler »), le refus garde ce qui est tapé.
const motifPour = ref('');

onMounted(load);

function seanceLine(s) {
  return [s.course_name, s.activity].filter(Boolean).join(' · ');
}

function ouLigne(s) {
  // Revue M15 : la salle par son nom ; sans nom, rien plutôt que son identifiant.
  return [s.instructor_name, s.room_name].filter(Boolean).join(' · ');
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    data.value = await callAttendanceApi(`${AJ}.get_absence_justification_dashboard`, { status: filter.value });
    // Une confirmation ou un refus dont la demande n'offre plus l'acte (décidée, sortie de la liste) se referme.
    if (confirming.value && !confirmationAffichee.value) confirming.value = '';
    if (refusing.value && !requests.value.some((r) => r.name === refusing.value && r.can_review)) refusing.value = '';
    if (data.value?.mode === 'student') {
      const ouvertes = new Set(pending.value.filter((r) => r.selectable).map((r) => r.student_attendance));
      selected.value = selected.value.filter((id) => ouvertes.has(id));
      if (!declareForm.from_date) {
        declareForm.from_date = open.value.declare?.min_date || data.value.today;
        declareForm.to_date = declareForm.from_date;
      }
    }
  } catch (err) {
    data.value = null;
    loadError.value = err.message;
  } finally {
    loading.value = false;
  }
}

function effacerLErreur() {
  actionError.value = '';
  actionErrorAt.value = '';
}

function erreurDe(key, err) {
  actionError.value = err.message;
  actionErrorAt.value = key;
}

function effacerLeMessage() {
  success.value = '';
  aReprendre.value = '';
}

async function act(key, fn) {
  acting.value = key;
  effacerLErreur();
  effacerLeMessage();
  try {
    await fn();
  } catch (err) {
    erreurDe(key, err);
  } finally {
    acting.value = '';
  }
  // MANDAT-34 (D-PRESENCE-FOCUS-APRES-ACTE-01, D3) : le refus du serveur reçoit le focus là où il se lit — dans son
  // formulaire, ou en haut de la page ; le bouton de l'acte, désactivé pendant l'envoi, l'avait perdu.
  if (actionError.value) focusById(errorNearForm.value ? `erreur-${key}` : 'erreur-page');
}

// MANDAT-28 (AC-22) : l'erreur d'un acte se lit près de SON formulaire, pas en haut de la page, hors de vue ; en
// haut seulement si ce formulaire n'est pas à l'écran (l'acte n'en a pas, ou il s'est refermé).
const confirmationAffichee = computed(() => {
  const [acte, ...reste] = confirming.value.split(':');
  const demande = reste.join(':');
  return !!(CONFIRMATIONS[acte] && requests.value.some((r) => r.name === demande
    && (r.available_acts || []).some((a) => a.act === acte)));
});

function formulaireDe(key) {
  if (key === 'declare' || key === 'justify') return true;
  const [acte] = key.split(':');
  return acte === 'refuse' || !!CONFIRMATIONS[acte];
}

const errorNearForm = computed(() => {
  const at = actionErrorAt.value;
  if (!actionError.value || !at) return false;
  if (at === 'declare') return panel.value === 'declare';
  if (at === 'justify') return panel.value === 'justify' && selectedRows.value.length > 0;
  if (at === `refuse:${refusing.value}`) return requests.value.some((r) => r.name === refusing.value);
  return at === confirming.value && confirmationAffichee.value;
});

// Le formulaire où l'erreur se lisait quitte l'écran (refermé, ses cases décochées, sa demande décidée au
// rechargement) : l'erreur s'efface, elle ne remonte pas en haut de la page.
watch(errorNearForm, (pres, avant) => {
  if (avant && !pres && actionErrorAt.value && formulaireDe(actionErrorAt.value)) effacerLErreur();
});

async function focusById(id) {
  await nextTick();
  document.getElementById(id)?.focus();
}

// MANDAT-34 (D-PRESENCE-FOCUS-APRES-ACTE-01, D3 et D4) : après un acte, ou un panneau refermé, le focus va à ce qui
// reste à l'écran, jamais à la page : `id`, s'il est là et disponible ; sinon le repli nommé (le titre de la liste, le
// message de l'acte), focalisable par programme (`tabindex="-1"`).
const MESSAGE = 'message-de-l-acte';
const OUVREURS = { declare: 'ouvrir-prevue', justify: 'ouvrir-justificatif' };

async function rendreLeFocus(id, repli) {
  await nextTick();
  // Le dernier recours : le message de l'acte, hors des listes, qu'un rechargement refusé ôte de la page.
  const cible = [id, repli, MESSAGE].map((x) => document.getElementById(x)).find((el) => el && !el.disabled);
  cible?.focus();
}

function carteId(req) {
  return `demande-${req.name}`;
}

// « Fermer », « Annuler », Échap : le panneau se referme, ce qui est tapé reste, et le focus revient à son bouton.
// Pendant l'envoi, rien : la réponse (et son refus) se lit dans le panneau.
function fermerPanneau() {
  if (acting.value) return;
  const ferme = panel.value;
  panel.value = '';
  if (OUVREURS[ferme]) rendreLeFocus(OUVREURS[ferme], 'titre-demandes');
}

function openPanel(name) {
  panel.value = panel.value === name ? '' : name;
  effacerLErreur();
  effacerLeMessage();
  // AC-22 : à l'ouverture, le focus va au premier champ du panneau.
  if (panel.value === 'declare') focusById('prevue-du');
  if (panel.value === 'justify') focusById('justificatif-motif');
}

function actId(req, a) {
  return `acte-${a.act}-${req.name}`;
}

function confirmId(req) {
  return `confirmer-${req.name}`;
}

function startAct(req, a) {
  if (!CONFIRMATIONS[a.act]) return runAct(req, a);
  const key = `${a.act}:${req.name}`;
  effacerLErreur();
  effacerLeMessage();
  confirming.value = confirming.value === key ? '' : key;
  // Le focus va au choix qui ne change rien.
  if (confirming.value) focusById(`garder-${req.name}`);
  return undefined;
}

function keepRequest(req, a) {
  confirming.value = '';
  focusById(actId(req, a));
}

async function confirmAct(req, a) {
  await runAct(req, a);
  // Un refus du serveur garde la confirmation ouverte : sa phrase s'y lit.
  if (!actionError.value) confirming.value = '';
}

async function onFile(event, form, key) {
  const file = event.target.files?.[0];
  if (!file) return;
  uploading.value = key;
  effacerLErreur();
  try {
    form.attachment = await uploadPrivateFile(file);
  } catch (err) {
    erreurDe(key, err);
  } finally {
    uploading.value = '';
    event.target.value = '';
  }
}

async function submitDeclare() {
  await act('declare', async () => {
    const out = await callAttendanceApi(open.value.declare.method, {
      from_date: declareForm.from_date, to_date: declareForm.to_date,
      reason: declareForm.reason, attachment: declareForm.attachment?.file_url,
    });
    success.value = out?.message || 'Votre absence prévue est déclarée : la scolarité va décider.';
    panel.value = '';
    declareForm.reason = '';
    declareForm.attachment = null;
    await load();
  });
  // D4 : envoyé, le panneau rend le focus à son bouton.
  if (!actionError.value) rendreLeFocus(OUVREURS.declare, 'titre-demandes');
}

async function submitJustify() {
  await act('justify', async () => {
    const out = await callAttendanceApi(open.value.justify.method, {
      student_attendances: selected.value, reason: justifyForm.reason, attachment: justifyForm.attachment?.file_url,
    });
    success.value = out?.message || 'Votre justificatif est déposé : la scolarité va décider.';
    panel.value = '';
    selected.value = [];
    justifyForm.reason = '';
    justifyForm.attachment = null;
    await load();
  });
  // D4 : la sélection vidée désactive « Justifier… » ; le focus va alors au titre de la liste des demandes.
  if (!actionError.value) rendreLeFocus(OUVREURS.justify, 'titre-demandes');
}

async function runAct(request, a) {
  await act(`${a.act}:${request.name}`, async () => {
    const out = await callAttendanceApi(a.method, { name: request.name });
    success.value = out?.message || `${request.name} : ${a.label}.`;
    await load();
  });
  // D3 : l'acte fait, le focus va à la carte de la demande, ou au titre de la liste si elle l'a quittée.
  if (!actionError.value) rendreLeFocus(carteId(request), 'titre-demandes');
}

function setFilter(value) {
  filter.value = value;
  refusing.value = '';
  load();
}

/** L'issue d'une acceptation : « C’est fait », ou, si des présences restent à requalifier, l'avertissement. */
function issueDeLAcceptation(out, item) {
  const phrase = out?.message || `${item.student_name} : demande acceptée.`;
  const restes = out?.seances_non_requalifiees || [];
  return restes.length ? { success: '', aReprendre: phrase } : { success: phrase, aReprendre: '' };
}

async function accept(item) {
  await act(`accept:${item.name}`, async () => {
    const out = await callAttendanceApi(`${AJ}.review_justification`, { name: item.name, decision: 'Approuvée' });
    const issue = issueDeLAcceptation(out, item);
    success.value = issue.success;
    aReprendre.value = issue.aReprendre;
    await load();
  });
  // D3 : la demande décidée quitte la liste ; le focus va au message de l'acte.
  if (!actionError.value) focusById(MESSAGE);
}

function startRefuse(item) {
  refusing.value = refusing.value === item.name ? '' : item.name;
  if (refusing.value && motifPour.value !== item.name) {
    refuseReason.value = '';
    motifPour.value = item.name;
  }
  effacerLErreur();
  if (refusing.value) focusById(`refus-motif-${item.name}`);
}

// D4 : « Annuler », Échap — le refus se referme, son motif reste, et le focus revient à « Refuser… ».
function fermerRefus(item) {
  if (acting.value) return;
  refusing.value = '';
  rendreLeFocus(`refuser-${item.name}`, MESSAGE);
}

async function refuse(item) {
  await act(`refuse:${item.name}`, async () => {
    const out = await callAttendanceApi(`${AJ}.review_justification`, {
      name: item.name, decision: 'Rejetée', decision_reason: refuseReason.value,
    });
    success.value = out?.message || `${item.student_name} : demande refusée.`;
    refusing.value = '';
    refuseReason.value = '';
    await load();
  });
  // D4 : décidée, la demande n'offre plus « Refuser… » ; le focus va au message de l'acte.
  if (!actionError.value) rendreLeFocus(`refuser-${item.name}`, MESSAGE);
}

const inputClass = 'mt-2 min-h-[44px] w-full rounded-md-ln border border-ln-gray-200 px-3 py-2 text-sm text-ln-gray-900 '
  + 'focus:border-ln-blue-600 focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
const primaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln bg-ln-blue-800 px-4 py-2 '
  + 'text-sm font-semibold text-white hover:bg-ln-blue-900 disabled:cursor-not-allowed disabled:opacity-50 '
  + 'focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
const secondaryClass = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md-ln border border-ln-gray-200 '
  + 'bg-white px-4 py-2 text-sm font-semibold text-ln-gray-700 hover:border-ln-blue-600 hover:text-ln-blue-900 '
  + 'disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25';
// MANDAT-34 (D3, D4) : un repli du focus (carte, titre, message) se voit au clavier, d'un anneau opaque.
const focusRepli = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ln-blue-600';
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div class="min-w-0">
        <h1 class="text-2xl font-bold text-ln-gray-900">Absences justifiées</h1>
        <p v-if="mode === 'student'" class="mt-1 text-sm text-ln-gray-600">
          Déclarez une absence prévue, ou justifiez une absence constatée. La scolarité décide ; vous êtes averti dans
          l’espace.
        </p>
        <p v-else-if="mode === 'staff'" class="mt-1 text-sm text-ln-gray-600">
          Les demandes des étudiants : acceptez, ou refusez en disant pourquoi — l’étudiant lira votre motif.
          <span class="block text-xs text-ln-gray-500">Vous décidez en tant que : {{ data.reviewer_label }}</span>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          v-if="mode === 'student' && open.declare?.available"
          id="ouvrir-prevue"
          type="button"
          :class="primaryClass"
          :aria-expanded="panel === 'declare'"
          @click="openPanel('declare')"
        >
          <CalendarPlus class="h-4 w-4" />
          Déclarer une absence prévue
        </button>
        <button type="button" :class="secondaryClass" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="{ 'motion-safe:animate-spin': loading }" />
          Actualiser
        </button>
      </div>
    </header>

    <!-- MANDAT-34 : le message de l'acte, « C’est fait » ou, une acceptation incomplète, l'avertissement ; il reçoit le
         focus quand l'acte a ôté son bouton de la page (D3, D4). -->
    <AlertBlock
      v-if="success || aReprendre"
      :id="MESSAGE"
      tabindex="-1"
      :class="focusRepli"
      :severity="aReprendre ? 'warning' : 'success'"
      :title="aReprendre ? 'Acceptée, présences à reprendre' : 'C’est fait'"
      :description="aReprendre || success"
      data-message-acte
    />
    <AlertBlock v-if="actionError && !errorNearForm" id="erreur-page" tabindex="-1" :class="focusRepli" severity="error"
      title="Action refusée" :description="actionError" />
    <AlertBlock v-if="loadError" severity="error" title="Page indisponible" :description="loadError"
      action-label="Réessayer" :on-action="load" />

    <div v-if="loading && !data" class="space-y-4">
      <BlockSkeleton :lines="4" />
      <BlockSkeleton :lines="3" />
    </div>

    <!-- ═══════════ L'ÉTUDIANT ═══════════ -->
    <template v-if="mode === 'student'">
      <!-- E-F2 : déclarer une absence prévue -->
      <section
        v-if="panel === 'declare'"
        class="rounded-md-ln border border-ln-blue-600 bg-white p-4"
        aria-labelledby="titre-prevue"
        data-panel="prevue"
        @keydown.esc="fermerPanneau"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 id="titre-prevue" class="text-base font-semibold text-ln-gray-900">Déclarer une absence prévue</h2>
          <button type="button" class="p-2 text-ln-gray-500 hover:text-ln-gray-900" aria-label="Fermer" @click="fermerPanneau">
            <X class="h-4 w-4" />
          </button>
        </div>
        <p id="prevue-note" class="mt-1 text-sm text-ln-gray-600">{{ open.declare.note }}</p>
        <form class="mt-4 grid gap-4 md:grid-cols-2" @submit.prevent="submitDeclare">
          <label class="block">
            <span class="text-sm font-semibold text-ln-gray-900">Du</span>
            <!-- Audit de conception : le premier champ, qui reçoit le focus, fait lire la règle du serveur. -->
            <input id="prevue-du" v-model="declareForm.from_date" type="date" :min="open.declare.min_date" required
              aria-describedby="prevue-note" :class="inputClass" />
          </label>
          <label class="block">
            <span class="text-sm font-semibold text-ln-gray-900">Au</span>
            <input v-model="declareForm.to_date" type="date" :min="declareForm.from_date || open.declare.min_date" required
              :class="inputClass" :aria-invalid="datesInversees" :aria-describedby="datesInversees ? 'prevue-dates-inversees' : undefined" />
          </label>
          <p v-if="datesInversees" id="prevue-dates-inversees" role="alert" class="text-sm font-semibold text-ln-error md:col-span-2"
            data-dates-inversees>
            La date «&nbsp;Au&nbsp;» précède la date «&nbsp;Du&nbsp;»&nbsp;: choisissez un dernier jour égal ou postérieur au premier.
          </p>
          <label class="block md:col-span-2">
            <span class="text-sm font-semibold text-ln-gray-900">Motif <span class="font-normal text-ln-gray-500">(obligatoire)</span></span>
            <textarea v-model="declareForm.reason" rows="3" required :class="inputClass"
              placeholder="Ex. : convocation au tribunal, compétition sportive, rendez-vous médical…" />
          </label>
          <div class="md:col-span-2">
            <span id="piece-prevue-aide" class="text-sm font-semibold text-ln-gray-900">Pièce <span class="font-normal text-ln-gray-500">(facultative : une convocation, si vous l’avez)</span></span>
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <label :class="secondaryClass" class="cursor-pointer focus-within:ring-2 focus-within:ring-ln-blue-600">
                <Upload class="h-4 w-4" />
                {{ uploading === 'declare' ? 'Envoi…' : 'Choisir un fichier' }}
                <input type="file" class="sr-only" accept=".pdf,.jpg,.jpeg,.png" data-piece="prevue"
                  aria-label="Joindre une pièce à l’absence prévue" aria-describedby="piece-prevue-aide"
                  @change="onFile($event, declareForm, 'declare')" />
              </label>
              <span v-if="declareForm.attachment" class="inline-flex items-center gap-1 text-sm text-ln-gray-700">
                <Paperclip class="h-4 w-4" /> {{ declareForm.attachment.file_name }}
              </span>
            </div>
          </div>
          <AlertBlock v-if="actionError && actionErrorAt === 'declare'" id="erreur-declare" tabindex="-1"
            :class="['md:col-span-2', focusRepli]" severity="error" title="Action refusée" :description="actionError" />
          <div class="flex flex-wrap gap-2 md:col-span-2">
            <button type="submit" :class="primaryClass" :disabled="!canDeclare || acting === 'declare'">
              {{ acting === 'declare' ? 'Envoi…' : 'Envoyer la déclaration' }}
            </button>
            <button type="button" :class="secondaryClass" @click="fermerPanneau">Annuler</button>
          </div>
        </form>
      </section>

      <!-- E-F1 : mes absences à justifier -->
      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white" aria-labelledby="titre-a-justifier">
        <div class="flex items-center justify-between gap-3 border-b border-ln-gray-100 px-4 py-3">
          <h2 id="titre-a-justifier" class="text-sm font-semibold text-ln-gray-900">Mes absences à justifier</h2>
          <span class="text-xs font-semibold text-ln-gray-500">
            <span aria-hidden="true">{{ pending.length }}</span>
            <span class="sr-only">{{ pending.length }} absence{{ pending.length > 1 ? 's' : '' }} à justifier</span>
          </span>
        </div>
        <EmptyState
          v-if="pending.length === 0"
          icon="Calendar"
          label="Aucune absence à justifier"
          description="Une absence constatée apparaît ici, avec le délai pour la justifier."
        />
        <template v-else>
          <ul class="divide-y divide-ln-gray-100">
            <li v-for="row in pending" :key="row.student_attendance" class="flex gap-3 p-4">
              <input
                :id="`abs-${row.student_attendance}`"
                v-model="selected"
                type="checkbox"
                :value="row.student_attendance"
                :disabled="!row.selectable"
                class="mt-1 h-5 w-5 flex-shrink-0 rounded border-ln-gray-300 text-ln-blue-800 disabled:opacity-40"
              />
              <label :for="`abs-${row.student_attendance}`" class="grid min-w-0 flex-1 gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
                <span class="min-w-0">
                  <span class="block text-sm font-semibold text-ln-gray-900">
                    {{ formatDay(row.date) }}<template v-if="row.from_time"> · {{ formatSlot(row.from_time, row.to_time) }}</template>
                  </span>
                  <span v-if="seanceLine(row)" class="mt-0.5 block text-sm text-ln-gray-700">{{ seanceLine(row) }}</span>
                  <span v-if="ouLigne(row)" class="block text-xs text-ln-gray-500">{{ ouLigne(row) }}</span>
                  <span v-if="row.active_request" class="mt-1 block text-xs font-semibold"
                    :class="row.active_request.status === 'Rejetée' ? 'text-ln-error' : 'text-ln-blue-700'">
                    {{ row.active_request.note }}
                  </span>
                </span>
                <span class="text-sm md:text-right">
                  <span class="block text-ln-gray-600">{{ row.deadline.label }} {{ formatDay(row.deadline.due_on) }}</span>
                  <span class="block font-semibold" :class="row.deadline.days_remaining <= 3 ? 'text-ln-error' : 'text-ln-gray-900'">
                    {{ row.deadline.days_remaining }} {{ row.deadline.unit }} restant{{ row.deadline.days_remaining > 1 ? 's' : '' }}
                  </span>
                </span>
              </label>
            </li>
          </ul>
          <div class="flex flex-col gap-3 border-t border-ln-gray-100 p-4 md:flex-row md:items-center md:justify-between">
            <p class="text-xs text-ln-gray-500">{{ atTerm }}</p>
            <button
              id="ouvrir-justificatif"
              type="button"
              :class="primaryClass"
              :disabled="selectedRows.length === 0 || !open.justify?.available"
              :aria-expanded="panel === 'justify'"
              @click="openPanel('justify')"
            >
              <FileCheck2 class="h-4 w-4" />
              Justifier {{ selectedRows.length > 1 ? `les ${selectedRows.length} absences cochées` : selectedRows.length === 1 ? 'l’absence cochée' : 'les absences cochées' }}
            </button>
          </div>
        </template>
      </section>

      <!-- E-F2 : justifier une absence constatée -->
      <section
        v-if="panel === 'justify' && selectedRows.length"
        class="rounded-md-ln border border-ln-blue-600 bg-white p-4"
        aria-labelledby="titre-justificatif"
        data-panel="justificatif"
        @keydown.esc="fermerPanneau"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 id="titre-justificatif" class="text-base font-semibold text-ln-gray-900">
            Justifier {{ selectedRows.length > 1 ? `${selectedRows.length} absences` : 'une absence' }}
          </h2>
          <button type="button" class="p-2 text-ln-gray-500 hover:text-ln-gray-900" aria-label="Fermer" @click="fermerPanneau">
            <X class="h-4 w-4" />
          </button>
        </div>
        <ul class="mt-2 space-y-1 text-sm text-ln-gray-700">
          <li v-for="row in selectedRows" :key="row.student_attendance">
            {{ formatDay(row.date) }}<template v-if="row.from_time"> · {{ formatSlot(row.from_time, row.to_time) }}</template><template v-if="seanceLine(row)"> — {{ seanceLine(row) }}</template>
          </li>
        </ul>
        <p id="justificatif-note" class="mt-2 text-sm text-ln-gray-600">{{ open.justify.note }}</p>
        <form class="mt-4 grid gap-4" @submit.prevent="submitJustify">
          <label class="block">
            <span class="text-sm font-semibold text-ln-gray-900">Motif <span class="font-normal text-ln-gray-500">(obligatoire)</span></span>
            <textarea id="justificatif-motif" v-model="justifyForm.reason" rows="3" required
              aria-describedby="justificatif-note" :class="inputClass" />
          </label>
          <div>
            <span class="text-sm font-semibold text-ln-gray-900">Pièce justificative <span class="font-normal text-ln-gray-500">(obligatoire)</span></span>
            <p id="piece-justificatif-aide" class="text-xs text-ln-gray-500">Certificat, attestation, convocation. Elle n’est lue que par vous et la scolarité.</p>
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <label :class="secondaryClass" class="cursor-pointer focus-within:ring-2 focus-within:ring-ln-blue-600">
                <Upload class="h-4 w-4" />
                {{ uploading === 'justify' ? 'Envoi…' : 'Choisir un fichier' }}
                <input type="file" class="sr-only" accept=".pdf,.jpg,.jpeg,.png" data-piece="justificatif"
                  aria-label="Joindre la pièce justificative (obligatoire)" aria-describedby="piece-justificatif-aide"
                  @change="onFile($event, justifyForm, 'justify')" />
              </label>
              <span v-if="justifyForm.attachment" class="inline-flex items-center gap-1 text-sm text-ln-gray-700">
                <Paperclip class="h-4 w-4" /> {{ justifyForm.attachment.file_name }}
              </span>
            </div>
          </div>
          <AlertBlock v-if="actionError && actionErrorAt === 'justify'" id="erreur-justify" tabindex="-1" :class="focusRepli"
            severity="error" title="Action refusée" :description="actionError" />
          <div class="flex flex-wrap gap-2">
            <button type="submit" :class="primaryClass" :disabled="!canJustify || acting === 'justify'">
              {{ acting === 'justify' ? 'Envoi…' : 'Déposer le justificatif' }}
            </button>
            <button type="button" :class="secondaryClass" @click="fermerPanneau">Annuler</button>
          </div>
        </form>
      </section>

      <!-- E-F1 : mes demandes -->
      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white" aria-labelledby="titre-demandes">
        <div class="flex items-center justify-between gap-3 border-b border-ln-gray-100 px-4 py-3">
          <h2 id="titre-demandes" tabindex="-1" class="text-sm font-semibold text-ln-gray-900" :class="focusRepli">Mes demandes</h2>
          <span class="text-xs font-semibold text-ln-gray-500">
            <span aria-hidden="true">{{ requests.length }}</span>
            <span class="sr-only">{{ requests.length }} demande{{ requests.length > 1 ? 's' : '' }}</span>
          </span>
        </div>
        <EmptyState
          v-if="requests.length === 0"
          icon="Inbox"
          label="Aucune demande"
          description="Vos absences prévues et vos justificatifs apparaîtront ici, avec la décision de la scolarité."
        />
        <ul v-else class="divide-y divide-ln-gray-100">
          <li v-for="req in requests" :id="carteId(req)" :key="req.name" tabindex="-1"
            class="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto]" :class="focusRepli">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded bg-ln-gray-100 px-2 py-0.5 text-xs font-semibold text-ln-gray-700">{{ req.type_label }}</span>
                <StatusBadge :status="requestVisual(req.status)" :label="req.status_label" />
                <span class="text-xs text-ln-gray-500">{{ req.name }}</span>
              </div>
              <div class="mt-2 text-sm font-semibold text-ln-gray-900">{{ req.period_label }}</div>
              <p class="mt-1 text-sm text-ln-gray-700">« {{ req.reason }} »</p>
              <p v-if="req.attachment_name" class="mt-1 inline-flex items-center gap-1 text-xs text-ln-gray-500">
                <Paperclip class="h-3.5 w-3.5" /> {{ req.attachment_name }}
              </p>
              <p v-if="req.decision_line" class="mt-2 rounded-md-ln px-3 py-2 text-sm"
                :class="req.status === 'Rejetée' ? 'bg-ln-error-bg text-ln-gray-900' : 'bg-ln-success-bg text-ln-gray-900'">
                {{ req.decision_line }}
              </p>
            </div>
            <div class="flex flex-wrap items-start gap-2">
              <button
                v-for="a in req.available_acts"
                :id="actId(req, a)"
                :key="a.act"
                type="button"
                :class="secondaryClass"
                :disabled="!!acting"
                :aria-expanded="CONFIRMATIONS[a.act] ? confirming === `${a.act}:${req.name}` : undefined"
                :aria-controls="CONFIRMATIONS[a.act] ? confirmId(req) : undefined"
                @click="startAct(req, a)"
              >
                {{ a.label }}
              </button>
            </div>
            <template v-for="a in req.available_acts" :key="`confirmer-${a.act}`">
              <div
                v-if="CONFIRMATIONS[a.act] && confirming === `${a.act}:${req.name}`"
                :id="confirmId(req)"
                role="group"
                :aria-labelledby="`${confirmId(req)}-question`"
                :aria-describedby="`${confirmId(req)}-detail`"
                class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-3 md:col-span-2"
                data-confirmation="annulation"
                @keydown.esc="!acting && keepRequest(req, a)"
              >
                <p :id="`${confirmId(req)}-question`" class="text-sm font-semibold text-ln-gray-900">
                  {{ CONFIRMATIONS[a.act].question }}
                </p>
                <!-- Audit de conception : ce qui ne se reprend pas se lit avec le groupe et avec « Confirmer ». -->
                <p :id="`${confirmId(req)}-detail`" class="mt-1 text-sm text-ln-gray-700">{{ CONFIRMATIONS[a.act].detail }}</p>
                <AlertBlock v-if="actionError && actionErrorAt === `${a.act}:${req.name}`" :id="`erreur-${a.act}:${req.name}`"
                  tabindex="-1" :class="['mt-3', focusRepli]" severity="error" title="Action refusée" :description="actionError" />
                <div class="mt-3 flex flex-wrap gap-2">
                  <button type="button" :class="primaryClass" :disabled="!!acting" :aria-describedby="`${confirmId(req)}-detail`"
                    @click="confirmAct(req, a)">
                    {{ acting === `${a.act}:${req.name}` ? 'Annulation…' : CONFIRMATIONS[a.act].confirm }}
                  </button>
                  <button :id="`garder-${req.name}`" type="button" :class="secondaryClass" :disabled="!!acting"
                    @click="keepRequest(req, a)">
                    {{ CONFIRMATIONS[a.act].keep }}
                  </button>
                </div>
              </div>
            </template>
          </li>
        </ul>
      </section>
    </template>

    <!-- ═══════════ LA SCOLARITÉ (E-F3) ═══════════ -->
    <template v-else-if="mode === 'staff'">
      <section class="grid gap-4 sm:grid-cols-3">
        <article v-for="c in data.summary_cards" :key="c.key" class="rounded-md-ln border border-ln-gray-200 bg-white p-4">
          <div class="text-xs font-semibold uppercase text-ln-gray-500">{{ c.label }}</div>
          <div class="mt-2 text-2xl font-bold" :class="c.key === 'to_decide' ? 'text-ln-warning' : 'text-ln-gray-900'">{{ c.value }}</div>
          <div v-if="c.note" class="mt-1 text-xs text-ln-gray-500">{{ c.note }}</div>
        </article>
      </section>

      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrer les demandes">
        <button
          v-for="f in FILTERS"
          :key="f.value"
          type="button"
          class="min-h-[44px] rounded-full border px-4 text-sm font-semibold"
          :class="filter === f.value ? 'border-ln-blue-800 bg-ln-blue-800 text-white' : 'border-ln-gray-200 bg-white text-ln-gray-700 hover:border-ln-blue-600'"
          :aria-pressed="filter === f.value"
          @click="setFilter(f.value)"
        >
          {{ f.label }}
        </button>
      </div>

      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
        <EmptyState
          v-if="requests.length === 0"
          icon="Inbox"
          label="Rien à décider"
          description="Aucune demande dans cette liste."
        />
        <ul v-else class="divide-y divide-ln-gray-100">
          <li v-for="item in requests" :key="item.name" class="p-4" :data-demande="item.name">
            <div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-semibold text-ln-gray-900">{{ item.student_name }}</span>
                  <span class="text-xs text-ln-gray-500">{{ [item.student, item.student_group].filter(Boolean).join(' · ') }}</span>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-2">
                  <span class="rounded bg-ln-gray-100 px-2 py-0.5 text-xs font-semibold text-ln-gray-700">{{ item.type_label }}</span>
                  <StatusBadge :status="requestVisual(item.status)" :label="item.status_label" size="sm" />
                  <span class="text-xs text-ln-gray-500">{{ item.name }} · déposée le {{ formatShortDate(item.creation) }}</span>
                </div>
                <ul class="mt-2 space-y-0.5 text-sm text-ln-gray-700">
                  <li v-for="s in item.sessions" :key="s.attendance_session">
                    {{ formatDay(s.date) }}<template v-if="s.from_time"> · {{ formatSlot(s.from_time, s.to_time) }}</template><template v-if="seanceLine(s)"> — {{ seanceLine(s) }}</template><template v-if="s.instructor_name"> ({{ s.instructor_name }})</template>
                  </li>
                  <li v-if="!item.sessions?.length">{{ formatPeriod(item.from_date, item.to_date) }}</li>
                </ul>
                <p class="mt-2 text-sm text-ln-gray-900">« {{ item.reason }} »</p>
                <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ln-gray-500">
                  <a v-if="lienDePiece(item.attachment_link?.url)" :href="lienDePiece(item.attachment_link.url)" target="_blank" rel="noopener"
                    class="inline-flex min-h-[32px] items-center gap-1 font-semibold text-ln-blue-800 hover:underline">
                    <Paperclip class="h-3.5 w-3.5" /> {{ item.attachment_link.file_name }}
                  </a>
                  <span v-else-if="item.attachment_link" class="inline-flex items-center gap-1">
                    <Paperclip class="h-3.5 w-3.5" /> {{ item.attachment_link.file_name }}
                  </span>
                  <span v-else>Sans pièce</span>
                  <span v-if="item.deadline_line">{{ item.deadline_line }}</span>
                </p>
                <p v-if="item.decision_line" class="mt-2 text-sm text-ln-gray-700">{{ item.decision_line }}</p>
              </div>
              <div v-if="item.can_review" class="flex flex-wrap items-start gap-2 lg:justify-end">
                <button type="button" :class="primaryClass" :disabled="!!acting" @click="accept(item)">
                  <CheckCircle2 class="h-4 w-4" /> Accepter
                </button>
                <button :id="`refuser-${item.name}`" type="button" :class="secondaryClass" :disabled="!!acting"
                  :aria-expanded="refusing === item.name" :aria-controls="`refus-${item.name}`" @click="startRefuse(item)">
                  <XCircle class="h-4 w-4" /> Refuser…
                </button>
              </div>
            </div>
            <p v-if="item.can_review" class="mt-2 text-xs text-ln-gray-500">{{ item.accept_effect }}</p>
            <form
              v-if="refusing === item.name"
              :id="`refus-${item.name}`"
              class="mt-3 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-3"
              @submit.prevent="refuse(item)"
              @keydown.esc="fermerRefus(item)"
            >
              <label class="block">
                <span class="text-sm font-semibold text-ln-gray-900">Motif du refus <span class="font-normal text-ln-gray-500">(obligatoire ; l’étudiant le lira)</span></span>
                <textarea :id="`refus-motif-${item.name}`" v-model="refuseReason" rows="2" required :class="inputClass" />
              </label>
              <p class="mt-1 text-xs text-ln-gray-500">{{ item.refuse_effect }}</p>
              <AlertBlock v-if="actionError && actionErrorAt === `refuse:${item.name}`" :id="`erreur-refuse:${item.name}`"
                tabindex="-1" :class="['mt-3', focusRepli]" severity="error" title="Action refusée" :description="actionError" />
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="submit" :class="primaryClass" :disabled="!refuseReason.trim() || !!acting">Confirmer le refus</button>
                <button type="button" :class="secondaryClass" @click="fermerRefus(item)">Annuler</button>
              </div>
            </form>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
// TeacherPinForm — Gestion du PIN enseignant (Zone B écriture)
// DEC-INSTR-05 — portail pour TeacherPIN (Desk non accessible aux Instructors)
// Réf : D10-NRM-Enseignant.md §5, PROC-INSTR-09
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { KeyRound, Check, AlertCircle, Eye, EyeOff } from 'lucide-vue-next';
import { adresseDeReconnexion, callAttendanceApi, estSessionExpiree } from '@/components/attendance/api.js';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import Card from '@/components/ui/Card.vue';

const PIN_API = 'attendance_app.lanem_attendance.api.teacher_pin';
const oldPin = ref('');
const pin = ref('');
const confirmPin = ref('');
const showPin = ref(false);
const showConfirm = ref(false);
const loading = ref(false);
const error = ref('');
const success = ref(false);
const pinStatus = ref(null); // {has_pin, status, status_label, message, locked_until, manage_path} | null
const showForm = ref(false);
// MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-23) : la lecture du PIN se voit ; la page n'est plus vide sous son
// titre le temps de la réponse.
const statusLoading = ref(true);

onMounted(() => { loadPinStatus(); });

// MANDAT-18 (E4) : l'appelant unique ; (Q10) changer un PIN ACTIF demande l'ancien — un PIN que la scolarité a
// réinitialisé se pose sans lui.
async function loadPinStatus() {
  statusLoading.value = true;
  try {
    pinStatus.value = await callAttendanceApi(`${PIN_API}.get_pin_status`);
    showForm.value = !pinStatus.value?.has_pin;
  } catch (e) {
    error.value = e.message;
    showForm.value = false;
  } finally {
    statusLoading.value = false;
  }
}

const needsOldPin = computed(() => Boolean(pinStatus.value?.has_pin && pinStatus.value?.status === 'Active'));
const pinUsable = computed(() => pinStatus.value?.status === 'Active' && !pinStatus.value?.locked_until);
// Un PIN désactivé par la scolarité ne se rallume pas ici ; un PIN verrouillé attend la fin du verrou (le serveur
// refuserait l'un et l'autre : sa phrase est déjà dite par `message`).
const canChange = computed(() => pinStatus.value?.status !== 'Disabled' && !pinStatus.value?.locked_until);

const isValid = computed(() => {
  return /^\d{6}$/.test(pin.value) && pin.value === confirmPin.value
    && (!needsOldPin.value || /^\d{6}$/.test(oldPin.value));
});

async function submit() {
  error.value = '';
  success.value = false;
  if (!/^\d{6}$/.test(pin.value)) {
    error.value = 'Le PIN doit contenir exactement 6 chiffres.';
    return;
  }
  if (pin.value !== confirmPin.value) {
    error.value = 'Les deux saisies du PIN ne correspondent pas.';
    return;
  }

  loading.value = true;
  try {
    if (needsOldPin.value) {
      await callAttendanceApi(`${PIN_API}.change_pin`, {
        old_pin: oldPin.value, pin: pin.value, pin_confirmation: confirmPin.value,
      });
    } else {
      await callAttendanceApi(`${PIN_API}.create_pin`, { pin: pin.value, pin_confirmation: confirmPin.value });
    }

    success.value = true;
    showForm.value = false;
    oldPin.value = '';
    pin.value = '';
    confirmPin.value = '';
    await loadPinStatus();
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="max-w-md mx-auto py-6 px-4">
    <header class="mb-6">
      <h1 class="text-xl font-bold text-ln-gray-900 flex items-center gap-2">
        <KeyRound class="w-5 h-5" />
        Mon code PIN
      </h1>
      <p class="text-sm text-ln-gray-500 mt-1">
        Votre PIN confirme vos corrections de présence, dans les sept jours qui suivent la séance. Après cinq PIN faux
        en quinze minutes, vos corrections sont verrouillées quinze minutes.
      </p>
      <RouterLink to="/attendance-corrections" class="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-ln-blue-800 hover:underline">
        Aller à mes corrections de présence
      </RouterLink>
    </header>

    <div v-if="statusLoading && !pinStatus" class="mb-4" role="status" aria-live="polite" data-pin-chargement>
      <span class="sr-only">Lecture de votre code PIN…</span>
      <!-- Audit de conception (MANDAT-28) : une seule région annonce la lecture ; le squelette se tait. -->
      <BlockSkeleton :lines="2" aria-hidden="true" />
    </div>

    <!-- Le statut n'a pas pu être lu : la phrase du serveur, hors du formulaire (il est fermé). -->
    <div
      v-if="error && !showForm"
      class="mb-4 p-3 rounded-lg text-sm flex items-start gap-2 bg-ln-error-bg text-ln-error"
      role="alert"
    >
      <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
      <span>
        {{ error }}
        <a v-if="estSessionExpiree(error)" :href="adresseDeReconnexion()" class="ml-1 inline-flex min-h-[44px] items-center font-semibold underline focus:outline-none focus:ring-2 focus:ring-ln-error">Se reconnecter</a>
      </span>
    </div>

    <!-- Statut du PIN -->
    <Card v-if="pinStatus?.has_pin && !showForm" class="mb-4">
      <div class="py-4 flex items-center justify-between gap-3" data-pin-etat>
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full"
               :class="pinUsable ? 'bg-ln-success/10' : 'bg-ln-warning/10'">
            <Check v-if="pinUsable" class="w-5 h-5 text-ln-success" />
            <AlertCircle v-else class="w-5 h-5 text-ln-warning" />
          </div>
          <div>
            <!-- Revue AC-17 : le libellé du serveur est fait pour « Mon code PIN : actif » ; seul, il ne se lit pas. -->
            <div class="font-medium text-ln-gray-900">
              Mon code PIN : {{ pinStatus.status_label || (pinStatus.status === 'Active' ? 'actif' : 'à redéfinir') }}
            </div>
            <div class="text-xs text-ln-gray-500">
              {{ pinStatus.message || (pinStatus.status === 'Active'
                ? 'Votre PIN est configuré et actif.'
                : 'La scolarité a réinitialisé votre PIN. Définissez-en un nouveau.') }}
            </div>
          </div>
        </div>
        <button
          v-if="canChange"
          type="button"
          class="min-h-[44px] flex-shrink-0 text-sm text-ln-blue-800 hover:underline font-medium"
          @click="showForm = true; success = false; error = ''"
        >
          {{ pinStatus.status === 'Active' ? 'Changer mon PIN' : 'Poser mon PIN' }}
        </button>
      </div>
    </Card>

    <!-- Succès -->
    <Card v-if="success && !showForm">
      <div class="py-6 text-center space-y-3">
        <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ln-success/10">
          <Check class="w-6 h-6 text-ln-success" />
        </div>
        <div>
          <h2 class="text-lg font-semibold text-ln-gray-900">PIN configuré</h2>
          <p class="text-sm text-ln-gray-600 mt-1">Votre PIN a été enregistré avec succès.</p>
        </div>
      </div>
    </Card>

    <!-- Formulaire -->
    <Card v-if="showForm">
      <form @submit.prevent="submit" class="space-y-5">
        <div v-if="needsOldPin">
          <label class="block text-sm font-medium text-ln-gray-700 mb-1.5" for="pin-actuel">
            PIN actuel
          </label>
          <input
            id="pin-actuel"
            type="password"
            v-model="oldPin"
            required
            maxlength="6"
            pattern="[0-9]{6}"
            inputmode="numeric"
            autocomplete="current-password"
            placeholder="••••••"
            class="w-full border border-ln-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25 focus:border-ln-blue-600 tracking-widest"
          />
          <p class="mt-1 text-xs text-ln-gray-500">Oublié ? La scolarité peut le réinitialiser.</p>
        </div>

        <div>
          <label class="block text-sm font-medium text-ln-gray-700 mb-1.5" for="pin-nouveau">
            Nouveau PIN (6 chiffres)
          </label>
          <div class="relative">
            <input
              id="pin-nouveau"
              :type="showPin ? 'text' : 'password'"
              v-model="pin"
              required
              maxlength="6"
              pattern="[0-9]{6}"
              inputmode="numeric"
              autocomplete="new-password"
              placeholder="••••••"
              class="min-h-[44px] w-full border border-ln-gray-300 rounded-lg px-3 py-2.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25 focus:border-ln-blue-600 tracking-widest"
            />
            <!-- MANDAT-28 (AC-22) : une cible de 44 px, pas de 28. Audit de conception : un bouton bascule garde son
                 libellé, `aria-pressed` dit l'état ; l'anneau de focus est opaque (3:1 au moins sur le blanc). -->
            <button
              type="button"
              aria-label="Afficher le PIN"
              :aria-pressed="showPin"
              @click="showPin = !showPin"
              class="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center text-ln-gray-500 hover:text-ln-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-ln-blue-600"
            >
              <Eye v-if="!showPin" class="w-4 h-4" />
              <EyeOff v-else class="w-4 h-4" />
            </button>
          </div>
          <p class="mt-1 text-xs text-ln-gray-500">Exactement 6 chiffres (0-9), sans lettres.</p>
        </div>

        <div>
          <label class="block text-sm font-medium text-ln-gray-700 mb-1.5" for="pin-confirmation">
            Confirmer le PIN
          </label>
          <div class="relative">
            <input
              id="pin-confirmation"
              :type="showConfirm ? 'text' : 'password'"
              v-model="confirmPin"
              required
              maxlength="6"
              pattern="[0-9]{6}"
              inputmode="numeric"
              autocomplete="new-password"
              placeholder="••••••"
              class="min-h-[44px] w-full border border-ln-gray-300 rounded-lg px-3 py-2.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25 focus:border-ln-blue-600 tracking-widest"
              :class="confirmPin && confirmPin !== pin ? 'border-ln-error' : ''"
            />
            <button
              type="button"
              aria-label="Afficher la confirmation"
              :aria-pressed="showConfirm"
              @click="showConfirm = !showConfirm"
              class="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center text-ln-gray-500 hover:text-ln-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-ln-blue-600"
            >
              <Eye v-if="!showConfirm" class="w-4 h-4" />
              <EyeOff v-else class="w-4 h-4" />
            </button>
          </div>
          <p v-if="confirmPin && confirmPin !== pin" class="mt-1 text-xs text-ln-error">
            Les deux saisies ne correspondent pas.
          </p>
        </div>

        <!-- Erreur -->
        <div
          v-if="error"
          class="p-3 rounded-lg text-sm flex items-start gap-2 bg-ln-error-bg text-ln-error"
          role="alert"
        >
          <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            {{ error }}
            <a v-if="estSessionExpiree(error)" :href="adresseDeReconnexion()" class="ml-1 inline-flex min-h-[44px] items-center font-semibold underline focus:outline-none focus:ring-2 focus:ring-ln-error">Se reconnecter</a>
          </span>
        </div>

        <div class="flex items-center gap-3 pt-1">
          <button
            type="submit"
            :disabled="!isValid || loading"
            class="flex-1 py-2.5 px-4 bg-ln-blue-800 text-white rounded-lg hover:bg-ln-blue-700 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-600/25"
          >
            {{ loading ? 'Enregistrement...' : (needsOldPin ? 'Changer le PIN' : 'Définir mon PIN') }}
          </button>
          <button
            v-if="pinStatus?.has_pin"
            type="button"
            class="px-4 py-2.5 border border-ln-gray-200 rounded-lg text-sm text-ln-gray-600 hover:bg-ln-gray-50 min-h-[44px]"
            @click="showForm = false; error = ''"
          >
            Annuler
          </button>
        </div>
      </form>
    </Card>
  </div>
</template>

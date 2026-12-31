<script setup>
// AccountPage — Mon profil utilisateur
// UX-PROFIL — Phase 3
// UI-INST-V1 — Comptes liés Moodle cliquable + conditionnel (DEC-079)
import { computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useProfileStore } from '@/stores/profile';
import { useAuth } from '@/composables/useAuth';
import { useFrappeCall } from '@/composables/useFrappeCall';
import Card from '@/components/ui/Card.vue';
import RattachementEtudiant from '@/components/compte/RattachementEtudiant.vue'; // S2 — MANDAT-42
import {
  AlertCircle,
  FileCheck, // S2 — MANDAT-42
  IdCard, // S2 — MANDAT-42
  ExternalLink as ExternalLinkIcon,
  Lock,
  Settings,
  LogOut,
  ChevronRight,
  KeyRound,
} from 'lucide-vue-next';
import { formatDate } from '@/composables/useDemarche';

// MANDAT-14 (E8, E-M8) : la version servie — le SHA du source, « +modifié » s'il y en a, le mode (P2).
const BUILD = typeof __EMELA_BUILD__ !== 'undefined' ? __EMELA_BUILD__ : null;
const buildLine = computed(() => {
  if (!BUILD) return null;
  let quand = '—';
  if (BUILD.built_at) {
    const d = new Date(BUILD.built_at);
    quand = `${formatDate(d)} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return { sha: BUILD.sha || 'inconnu', dirty: Boolean(BUILD.dirty),
    mode: BUILD.mode === 'server' ? 'serveur' : BUILD.mode, quand };
});

const auth = useAuthStore();
const profile = useProfileStore();
const { logout } = useAuth();
// MANDAT-14 (lot 7, VERDICT-PC1D §6) : la page lisait get_my_profile une seconde fois ; elle lit le store du profil,
// déjà chargé par la garde du routeur — un seul appel par chargement (recette de l'espace, 14 pages sur 518).

// UI-INST-V1 — Fetch Moodle service (conditionnel sur compte actif, parité Student/Instructor)
const moodleResource = useFrappeCall('portal_app.api.portal_access.get_moodle_service');

const hasMoodleAccount = computed(() => !!moodleResource.data);
const moodleLaunchUrl = computed(() =>
  moodleResource.data?.target_url || '/app-emela/moodle-launch'
);

const initials = computed(() => auth.initials);
const displayName = computed(() => auth.displayName);
const email = computed(() => auth.user);
const profileTypeLabel = computed(() => profile.profileLabel);

const profileError = computed(() => profile.status === 'error' ? "Impossible de charger les informations du profil." : '');
const fullName = computed(() => profile.displayName || auth.displayName);
const matricule = computed(() => profile.matricule);
</script>

<template>
  <div class="max-w-2xl mx-auto py-6 px-4 space-y-6">
    <!-- Header -->
    <header class="flex items-center gap-4">
      <div class="w-16 h-16 rounded-full bg-ln-blue-100 flex items-center justify-center flex-shrink-0">
        <span class="text-2xl font-semibold text-ln-blue-800">{{ initials }}</span>
      </div>
      <div>
        <h1 class="text-xl font-bold text-ln-gray-900">{{ displayName }}</h1>
        <p class="text-sm text-ln-gray-500">{{ profileTypeLabel }}</p>
      </div>
    </header>

    <div
      v-if="profileError"
      class="p-3 rounded-lg text-sm flex items-center gap-2"
      style="background-color: #FEF2F2; color: #B91C1C;"
      role="alert"
    >
      <AlertCircle class="w-4 h-4 flex-shrink-0" />
      {{ profileError }}
    </div>

    <!-- Section Identité -->
    <Card title="Identité" padding="md">
      <div class="space-y-3">
        <div class="flex justify-between items-center py-2 border-b border-ln-gray-100">
          <span class="text-sm text-ln-gray-500">Nom complet</span>
          <span class="text-sm font-medium text-ln-gray-900">{{ fullName }}</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-ln-gray-100">
          <span class="text-sm text-ln-gray-500">Courriel</span>
          <span class="text-sm font-medium text-ln-gray-900">{{ email }}</span>
        </div>
        <div v-if="matricule" class="flex justify-between items-center py-2">
          <span class="text-sm text-ln-gray-500">Matricule</span>
          <span class="text-sm font-medium text-ln-gray-900">{{ matricule }}</span>
        </div>
      </div>
    </Card>

    <!-- S2 — MANDAT-42, lot 2 (DEC-391) : un compte sans dossier s'y relie. -->
    <RattachementEtudiant v-if="profile.profile === 'generic'" />

    <!-- Section Comptes liés — UI-INST-V1: conditionnel sur compte Moodle actif (DEC-079) -->
    <Card v-if="hasMoodleAccount" title="Comptes liés" padding="md">
      <div class="space-y-2">
        <a
          :href="moodleLaunchUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center justify-between p-3 bg-ln-gray-50 rounded-lg hover:bg-ln-blue-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
          aria-label="Ouvrir Moodle — espace de cours en ligne"
        >
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-md bg-ln-blue-100 flex items-center justify-center">
              <ExternalLinkIcon class="w-4 h-4 text-ln-blue-800" />
            </div>
            <div>
              <span class="text-sm font-medium text-ln-gray-900 block">Moodle (Cours en ligne)</span>
              <span class="text-xs text-ln-gray-500">{{ email || '—' }}</span>
            </div>
          </div>
          <ExternalLinkIcon class="w-4 h-4 text-ln-gray-500" aria-hidden="true" />
        </a>
      </div>
    </Card>

    <!-- Actions -->
    <section class="space-y-3">
      <!-- S2 — MANDAT-42, lot 7 (D19). -->
      <router-link
        v-if="profile.profile === 'student'"
        to="/student-card"
        class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
      >
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
            <IdCard class="w-5 h-5 text-ln-blue-800" />
          </div>
          <span class="text-sm font-medium text-ln-gray-900">Ma carte étudiante</span>
        </div>
        <ChevronRight class="w-5 h-5 text-ln-gray-500" />
      </router-link>
      <!-- S2 — MANDAT-42, lot 3 (DEC-390). -->
      <router-link
        v-if="['student', 'dossier'].includes(profile.profile)"
        to="/partage"
        class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
      >
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
            <FileCheck class="w-5 h-5 text-ln-blue-800" />
          </div>
          <span class="text-sm font-medium text-ln-gray-900">Partage de mes pièces</span>
        </div>
        <ChevronRight class="w-5 h-5 text-ln-gray-500" />
      </router-link>
      <router-link
        to="/account/password"
        class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
      >
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
            <Lock class="w-5 h-5 text-ln-blue-800" />
          </div>
          <span class="text-sm font-medium text-ln-gray-900">Modifier mon mot de passe</span>
        </div>
        <ChevronRight class="w-5 h-5 text-ln-gray-500" />
      </router-link>

      <!-- MANDAT-14 (P7) : le PIN de l'enseignant (préalable des corrections) a un chemin depuis l'accueil. -->
      <router-link
        v-if="profile.profile === 'instructor'"
        to="/account/security"
        class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
      >
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
            <KeyRound class="w-5 h-5 text-ln-blue-800" />
          </div>
          <span class="text-sm font-medium text-ln-gray-900">Mon code PIN (corrections de présence)</span>
        </div>
        <ChevronRight class="w-5 h-5 text-ln-gray-500" />
      </router-link>

      <router-link
        to="/account/preferences"
        class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
      >
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
            <Settings class="w-5 h-5 text-ln-blue-800" />
          </div>
          <span class="text-sm font-medium text-ln-gray-900">Préférences</span>
        </div>
        <ChevronRight class="w-5 h-5 text-ln-gray-500" />
      </router-link>

      <button
        @click="logout"
        class="w-full flex items-center justify-center gap-2 p-4 rounded-lg min-h-[44px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1"
        style="background-color: #FEF2F2; color: #B91C1C;"
      >
        <LogOut class="w-5 h-5" />
        Se déconnecter
      </button>
    </section>

    <p v-if="buildLine" class="text-center text-xs text-ln-gray-600" data-emela-build-line>
      Version de l’espace : <span class="font-mono">{{ buildLine.sha }}</span>
      <span v-if="buildLine.dirty" class="font-semibold text-red-600"> +modifié</span>
      · mode {{ buildLine.mode }} · compilée le {{ buildLine.quand }}
    </p>
  </div>
</template>

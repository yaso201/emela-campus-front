<script setup>
// SideNav — navigation latérale desktop (≥ 768px) + overlay mobile
// P6-Ph2 : Design institutionnel LaNEM (fond blanc, item actif avec barre latérale)
// Réf : DESIGN_SYSTEM_LaNEM_Institutionnel_v1.md §4, P6 §6 Phase 2
import { computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useProfileStore } from '@/stores/profile';
import { X, LogOut, ExternalLink, User } from 'lucide-vue-next';
import { useAuth } from '@/composables/useAuth';
// MANDAT-14 (C-3.3, P25) : `NavIcon` n'était importé nulle part — le menu n'avait aucune icône.
import NavIcon from './NavIcon.vue';
import { SIDE_NAV_ITEMS, isNavActive, navItemsFor, withAttendanceLoading } from './navItems.js';

const props = defineProps({
  /**
   * Mode overlay mobile (affiché par-dessus le contenu avec backdrop)
   */
  mobileOverlay: { type: Boolean, default: false },
  /**
   * Contrôle l'affichage en mode overlay
   */
  modelValue: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'close']);

const auth = useAuthStore();
const profile = useProfileStore();
const { logout } = useAuth();

// P8 (MANDAT-14) : les entrées et leurs droits viennent de `navItems.js`, qui suit la garde du routeur.
// MANDAT-28 (AC-23) : pendant la lecture des droits des présences, une entrée d'attente tient la place de leurs pages.
const visibleItems = computed(() => {
  const nom = profile.profile || 'generic';
  return withAttendanceLoading(SIDE_NAV_ITEMS, navItemsFor(SIDE_NAV_ITEMS, nom, {
    canAccessDesk: profile.canAccessDesk,
  }), nom);
});

function close() {
  emit('update:modelValue', false);
  emit('close');
}
</script>

<template>
  <!-- Mode overlay mobile -->
  <template v-if="mobileOverlay">
    <Transition
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="modelValue"
        class="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        @click="close"
      />
    </Transition>
    <Transition
      enter-active-class="transition-transform duration-300 ease-out"
      enter-from-class="-translate-x-full"
      enter-to-class="translate-x-0"
      leave-active-class="transition-transform duration-200 ease-in"
      leave-from-class="translate-x-0"
      leave-to-class="-translate-x-full"
    >
      <aside
        v-if="modelValue"
        class="fixed left-0 top-0 bottom-0 w-[240px] bg-white border-r border-ln-gray-200 flex flex-col z-50 shadow-elevated"
      >
        <!-- Header avec bouton fermeture -->
        <div class="flex items-center justify-between px-5 pt-5 pb-6">
          <router-link
            to="/"
            class="text-2xl font-bold tracking-tight text-ln-blue-900 hover:text-ln-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 rounded-sm"
            @click="close"
          >
            emela<span class="text-ln-blue-600">.</span>
          </router-link>
          <button
            type="button"
            class="p-2 rounded-md-ln text-ln-gray-500 hover:text-ln-gray-700 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px] min-w-[44px] flex items-center justify-center"
            @click="close"
            aria-label="Fermer le menu"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Navigation -->
        <nav class="px-3 flex-1 overflow-y-auto" aria-label="Navigation principale">
          <template v-for="item in visibleItems" :key="item.to">
          <div
            v-if="item.loading"
            class="flex items-center gap-3 px-3 py-2.5 mb-1 min-h-[44px] text-sm text-ln-gray-500 border-l-4 border-l-transparent"
            role="status"
            data-nav-presences="chargement"
          >
            <span class="h-5 w-5 flex-shrink-0 rounded-full border-2 border-ln-gray-200 border-t-ln-blue-600 motion-safe:animate-spin" aria-hidden="true" />
            <span>{{ item.label }}…</span>
            <span class="sr-only">les pages de présences se chargent</span>
          </div>
          <router-link
            v-else
            :to="item.to"
            class="group flex items-center gap-3 px-3 py-2.5 rounded-md-ln mb-1 text-sm text-ln-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
            :class="[
              // Item actif : fond bleu clair + texte bleu + barre gauche (P23 : une seule règle, `isNavActive`)
              isNavActive(item, $route)
                ? 'bg-ln-blue-50 text-ln-blue-800 font-semibold border-l-4 border-l-ln-blue-800 -ml-[1px] pl-[calc(0.75rem-3px)]' 
                : 'hover:bg-ln-gray-50 hover:text-ln-gray-900 border-l-4 border-l-transparent'
            ]"
            @click="close"
          >
            <NavIcon :name="item.icon" class="w-5 h-5 flex-shrink-0" />
            <span>{{ item.label }}</span>
          </router-link>
          </template>
        </nav>

        <!-- Lien Espace gestion (conditionnel) — MANDAT-34 : il dit qu'il ouvre un nouvel onglet ; son anneau de focus
             est un jeton de la palette (`ln-blue-500` n'existe pas). -->
        <div v-if="profile.canAccessDesk" class="px-4 py-2" data-lien-desk="surimpression">
          <a
            href="/app"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-3 px-3 py-2.5 rounded-md-ln text-sm text-ln-gray-600 hover:bg-ln-gray-50 hover:text-ln-gray-900 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-600 min-h-[44px]"
          >
            <ExternalLink class="w-5 h-5 flex-shrink-0" aria-hidden="true" />
            <span>Espace gestion</span>
            <span class="sr-only">, s’ouvre dans un nouvel onglet</span>
          </a>
        </div>

        <!-- User + Déconnexion -->
        <div class="px-4 py-4 border-t border-ln-gray-100">
          <div class="flex items-center gap-3 mb-3">
            <div
              class="w-9 h-9 rounded-full bg-ln-blue-50 flex items-center justify-center text-sm font-semibold text-ln-blue-800 flex-shrink-0"
              :aria-label="auth.displayName"
            >
              {{ auth.initials }}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-ln-gray-900 truncate">{{ auth.displayName }}</div>
              <div class="text-xs text-ln-gray-500">{{ profile.profileLabel }}</div>
            </div>
          </div>
          <button
            type="button"
            class="flex items-center gap-2 w-full px-3 py-2 text-sm text-ln-gray-600 hover:text-ln-error hover:bg-[#FEF2F2] rounded-md-ln transition-colors focus:outline-none focus:ring-2 focus:ring-ln-error/25 min-h-[44px]"
            @click="logout"
          >
            <LogOut class="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>
    </Transition>
  </template>

  <!-- Mode desktop fixe -->
  <aside
    v-else
    class="hidden md:flex w-[240px] bg-white border-r border-ln-gray-200 flex-col flex-shrink-0 h-screen sticky top-0"
  >
    <!-- Logo -->
    <div class="px-5 pt-6 pb-8">
      <router-link
        to="/"
        class="text-2xl font-bold tracking-tight text-ln-blue-900 hover:text-ln-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 rounded-sm"
      >
        emela<span class="text-ln-blue-600">.</span>
      </router-link>
    </div>

    <!-- Navigation — MANDAT-34 : elle défile, comme dans la surimpression ; le lien Espace gestion et le compte restent
         à l'écran sur un portable de 768 px. -->
    <nav class="px-3 flex-1 min-h-0 overflow-y-auto" aria-label="Navigation principale">
      <template v-for="item in visibleItems" :key="item.to">
      <div
        v-if="item.loading"
        class="flex items-center gap-3 px-3 py-2.5 mb-1 min-h-[44px] text-sm text-ln-gray-500 border-l-4 border-l-transparent"
        role="status"
        data-nav-presences="chargement"
      >
        <span class="h-5 w-5 flex-shrink-0 rounded-full border-2 border-ln-gray-200 border-t-ln-blue-600 motion-safe:animate-spin" aria-hidden="true" />
        <span>{{ item.label }}…</span>
        <span class="sr-only">les pages de présences se chargent</span>
      </div>
      <router-link
        v-else
        :to="item.to"
        class="group flex items-center gap-3 px-3 py-2.5 rounded-md-ln mb-1 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
        :class="[
          // Item actif : fond bleu clair + texte bleu + barre gauche (P23 : une seule règle, `isNavActive`)
          isNavActive(item, $route)
            ? 'bg-ln-blue-50 text-ln-blue-800 font-semibold border-l-4 border-l-ln-blue-800 -ml-[1px] pl-[calc(0.75rem-3px)]' 
            : 'text-ln-gray-700 hover:bg-ln-gray-50 hover:text-ln-gray-900 border-l-4 border-l-transparent'
        ]"
      >
        <NavIcon :name="item.icon" class="w-5 h-5 flex-shrink-0" />
        <span>{{ item.label }}</span>
      </router-link>
      </template>
    </nav>

    <!-- MANDAT-34 (D-ESPACE-LIEN-DESK-DESKTOP-01) : le lien Espace gestion, comme dans la surimpression ; la même
         condition, la même adresse, le même nouvel onglet. -->
    <div v-if="profile.canAccessDesk" class="px-4 py-2" data-lien-desk="bureau">
      <a
        href="/app"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center gap-3 px-3 py-2.5 rounded-md-ln text-sm text-ln-gray-700 hover:bg-ln-gray-50 hover:text-ln-gray-900 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-600 min-h-[44px]"
      >
        <ExternalLink class="w-5 h-5 flex-shrink-0" aria-hidden="true" />
        <span>Espace gestion</span>
        <span class="sr-only">, s’ouvre dans un nouvel onglet</span>
      </a>
    </div>

    <!-- User + Déconnexion -->
    <div class="px-4 py-4 border-t border-ln-gray-100">
      <div class="flex items-center gap-3 mb-3">
        <div
          class="w-9 h-9 rounded-full bg-ln-blue-50 flex items-center justify-center text-sm font-semibold text-ln-blue-800 flex-shrink-0"
          :aria-label="auth.displayName"
        >
          {{ auth.initials }}
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-sm font-medium text-ln-gray-900 truncate">{{ auth.displayName }}</div>
          <div class="text-xs text-ln-gray-500">{{ profile.profileLabel }}</div>
        </div>
      </div>
      <button
        type="button"
        class="flex items-center gap-2 w-full px-3 py-2 text-sm text-ln-gray-600 hover:text-ln-error hover:bg-[#FEF2F2] rounded-md-ln transition-colors focus:outline-none focus:ring-2 focus:ring-ln-error/25 min-h-[44px]"
        @click="logout"
      >
        <LogOut class="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span>Se déconnecter</span>
      </button>
    </div>
  </aside>
</template>

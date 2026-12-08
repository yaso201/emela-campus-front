// frontend/src/router/index.js
// Vue Router 4 — history mode, base /app-emela, routes lazy-loaded.
// Frappe route rule (hooks.py) : /app-emela/<path:app_path> → app_emela.html
// MANDAT-14, P8 : la table des routes et la garde de profil vivent dans `./routes.js`,
// que les menus lisent aussi (une seule source de droits).
// MANDAT-18, E4 : une route de présences (`meta.attendancePage`) passe par sa porte (`AttendancePageGate.vue`) : la
// page n'est chargée que si le serveur l'ouvre au compte ; sinon la phrase du serveur, à l'adresse tapée.
import { createRouter, createWebHistory } from 'vue-router';
import { useProfileStore } from '@/stores/profile';
import { loadAttendanceAccess } from '@/components/attendance/access.js';
import { routes as table, routeAdmits } from './routes.js';

const AttendancePageGate = () => import('@/components/attendance/AttendancePageGate.vue');

const routes = table.map((r) => (r.meta?.attendancePage
  ? { ...r, component: AttendancePageGate, props: { page: r.meta.attendancePage, load: r.component } }
  : r));

const router = createRouter({
  history: createWebHistory('/app-emela'),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0 };
  },
});

// Guard pour les routes protégées par profil (ex: /insights réservé aux directors)
// La garde serveur (app_emela.py) empêche les guests d'atteindre la SPA.
// Ce guard est une défense en profondeur pour les cas de session expirée.
// MANDAT-18 (E4) : la garde lit le profil au PREMIER chargement de toute route (avant : seulement d'une route gardée),
// pour lire aussi les droits des pages de présences et nourrir les menus.
router.beforeEach(async (to, from, next) => {
  const profile = useProfileStore();

  if (profile.status === 'idle') {
    await profile.fetchProfile();
  }

  // Les droits des pages de présences, lus une fois par chargement : attendus sur une page de présences (sa porte
  // décide), lus en arrière-plan ailleurs (les menus les suivent).
  if (profile.isLoaded) {
    if (to.meta?.attendancePage) await loadAttendanceAccess();
    else loadAttendanceAccess();
  }

  if (!to.meta?.requiresProfile) {
    return next();
  }

  // Guest dans la SPA privée — session expirée, rediriger vers login
  if (profile.isGuest) {
    window.location.href = '/emela/login?redirect-to=' + encodeURIComponent('/app-emela' + to.fullPath);
    return;
  }

  // Profil non autorisé pour cette route → cockpit
  if (!routeAdmits(to, profile.profile)) {
    return next('/');
  }

  next();
});

export default router;

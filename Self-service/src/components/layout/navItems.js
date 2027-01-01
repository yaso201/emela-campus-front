// Self-service/src/components/layout/navItems.js — les entrées des deux menus de l'espace.
//
// MANDAT-14, P8 (VERDICT-MANDAT-14-PC1 §7) : UNE SEULE SOURCE DE DROITS. Une entrée ne
// s'affiche qu'aux profils que la garde de sa route admet (`routeAdmits`, `router/routes.js`).
// `profiles` ne peut que RESTREINDRE (choix de présentation : le planning n'est au menu que
// de l'étudiant et de l'enseignant), jamais élargir. `tests/navigation-contracts.mjs` le prouve
// pour chaque profil, et refuse une liste `profiles` qui déborde de la garde.
//
// MANDAT-18 (E4, Q5, Q6) : une entrée de présences (`attendancePage`) ne s'affiche que si le SERVEUR ouvre sa page au
// compte (`components/attendance/access.js` : rôle et réglage `pilotage_pages_enabled`). En janvier : Absences
// justifiées, Corrections, Présences papier, Seuils d'absence ; les indicateurs et les cinq pages de pilotage après
// MES-1. `tests/navigation-contracts.mjs` prouve l'inverse de P8 : une page fermée n'est jamais au menu.
import { findStaticRoute, routeAdmits, ATTENDANCE_PROFILES } from '../../router/routes.js';
import { attendanceAccess, attendancePageOpen } from '../attendance/access.js';

// DEC-366 (MANDAT-14, X8, E-M11) : `dossier` — l'étudiant à accès réduit ; son menu : Accueil, Mes démarches,
// Documents, Notifications, Mon compte, Support.
const ALL = ['student', 'dossier', 'instructor', 'director', 'candidate', 'generic', 'employee'];
const PRESENCES = ATTENDANCE_PROFILES;

/** Menu latéral (bureau) et menu en surimpression (téléphone). */
export const SIDE_NAV_ITEMS = [
  { to: '/', label: 'Accueil', icon: 'home', profiles: ALL },
  { to: '/planning', label: 'Planning', icon: 'calendar', profiles: ['student', 'instructor'] },
  { to: '/results', label: 'Résultats', icon: 'chart', profiles: ['student'] },
  // S1 — MANDAT-39, lot 21 (E-39-20)
  { to: '/mes-presences', label: 'Mes présences', icon: 'calendar', profiles: ['student'] },
  { to: '/evals', label: 'Évaluations', icon: 'star', profiles: ['student'] },
  { to: '/documents', label: 'Documents', icon: 'file-text', profiles: ['student', 'dossier'] },
  // S2 — MANDAT-42, lot 3 (DEC-390, E-42-4)
  { to: '/partage', label: 'Partage de mes pièces', icon: 'shield-check', profiles: ['student', 'dossier'] },
  // MANDAT-14 (E-M1, Q20) : « Mes démarches » remplace « Congé académique » ; le congé y a sa carte.
  { to: '/demarches', label: 'Mes démarches', icon: 'file-text', profiles: ['student', 'dossier'] },
  { to: '/internship', label: 'Stage', icon: 'briefcase', profiles: ['student'] },
  // MANDAT-14 (E-M9, P7) : l'espace de l'enseignant a ses entrées — ses modules (notes, statistiques), ses heures.
  // S2 — MANDAT-42, lot 7 (E-42-7)
  { to: '/appel', label: 'Faire l’appel', icon: 'user', profiles: ['instructor'] },
  { to: '/modules', label: 'Mes modules', icon: 'file-text', profiles: ['instructor'] },
  { to: '/hours', label: 'Mes heures', icon: 'calendar', profiles: ['instructor'] },
  // S1 — MANDAT-39, lot 20 (T4-41)
  { to: '/evaluations-recues', label: 'Mes évaluations', icon: 'star', profiles: ['instructor'] },
  { to: '/stages-suivis', label: 'Stages suivis', icon: 'briefcase', profiles: ['instructor'] },
  { to: '/insights', label: 'Pilotage', icon: 'bar-chart', profiles: ['director'] },
  // P16 (PC1B) : les libellés en français (« Leaves », « PDF attendance » ne s'affichent plus).
  { to: '/attendance-leaves', label: 'Absences justifiées', icon: 'file-text', profiles: PRESENCES, attendancePage: 'leaves' },
  { to: '/attendance-corrections', label: 'Corrections de présence', icon: 'file-text', profiles: PRESENCES, attendancePage: 'corrections' },
  { to: '/attendance-paper', label: 'Présences papier', icon: 'file-text', profiles: PRESENCES, attendancePage: 'paper' },
  { to: '/attendance-thresholds', label: 'Seuils d’absence', icon: 'bar-chart', profiles: PRESENCES, attendancePage: 'thresholds' },
  { to: '/attendance-kpis', label: 'Indicateurs de présence', icon: 'bar-chart', profiles: PRESENCES, attendancePage: 'kpis' },
  { to: '/attendance-antifraud', label: 'Revue antifraude', icon: 'shield-alert', profiles: PRESENCES, attendancePage: 'antifraud' },
  { to: '/attendance-sync-anomalies', label: 'Anomalies de synchronisation', icon: 'refresh-cw', profiles: PRESENCES, attendancePage: 'sync_anomalies' },
  { to: '/attendance-pdfs', label: 'Feuilles de présence', icon: 'file-text', profiles: PRESENCES, attendancePage: 'pdfs' },
  { to: '/attendance-compliance', label: 'Conformité des présences', icon: 'shield-check', profiles: PRESENCES, attendancePage: 'compliance' },
  { to: '/attendance-observability', label: 'Santé des présences', icon: 'activity', profiles: PRESENCES, attendancePage: 'observability' },
  { to: '/support', label: 'Aide', icon: 'help-circle', profiles: ALL },
  { to: '/notifications', label: 'Notifications', icon: 'bell', profiles: ALL },
  { to: '/account', label: 'Mon compte', icon: 'user', profiles: ALL },
];

/** Barre basse (téléphone), cinq entrées au plus. */
export const BOTTOM_NAV_ITEMS = [
  { to: '/', label: 'Accueil', icon: 'home', profiles: ALL },
  { to: '/planning', label: 'Planning', icon: 'calendar', profiles: ['student', 'instructor'] },
  { to: '/results', label: 'Résultats', icon: 'chart', profiles: ['student'] },
  { to: '/demarches', label: 'Démarches', icon: 'file-text', profiles: ['dossier'] },
  { to: '/documents', label: 'Documents', icon: 'file-text', profiles: ['dossier'] },
  { to: '/support', label: 'Aide', icon: 'help-circle', profiles: ALL },
  { to: '/notifications', label: 'Notifs', icon: 'bell', profiles: ALL },
];

export const BOTTOM_NAV_MAX = 5;

/**
 * L'entrée allumée (P23, VERDICT-MANDAT-14-PC1B) : une route peut nommer l'entrée dont elle relève
 * (`meta.navParent` — la page Congé relève de « Mes démarches », pas de « Mon compte ») ; sinon, l'entrée
 * dont le chemin est le même ou un préfixe de segment (`/demarches/reorientation` → « Mes démarches »).
 * Une seule règle pour les deux menus.
 */
export function isNavActive(item, route) {
  const path = route?.path || '';
  if (item.to === '/') return path === '/';
  const parent = route?.meta?.navParent;
  if (parent) return item.to === parent;
  return path === item.to || path.startsWith(`${item.to}/`);
}

/**
 * Les entrées d'un menu pour un profil : celles qui le listent ET dont la route l'admet.
 * Une entrée dont le chemin ne mène à aucune route n'est jamais rendue.
 */
export function navItemsFor(items, profile, { canAccessDesk = false } = {}) {
  return items.filter((item) => {
    const route = findStaticRoute(item.to);
    return Boolean(route)
      && item.profiles.includes(profile)
      && routeAdmits(route, profile)
      && (!item.attendancePage || attendancePageOpen(item.attendancePage))
      && (!item.requiresDesk || canAccessDesk);
  });
}

/** L'entrée d'attente des présences : elle n'a pas de route, elle ne se suit pas. */
export const ATTENDANCE_MENU_LOADING = Object.freeze({ to: '#presences-chargement', label: 'Présences', loading: true });

/**
 * MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-23) : hors d'une page de présences, les droits de ces pages se lisent
 * en arrière-plan (`router/index.js`), et leurs entrées arrivaient au menu après la page, sans rien qui l'annonce.
 * Tant que la lecture est en cours, et si le profil peut avoir de ces pages, une entrée d'attente tient leur place.
 * Elle ne promet rien : la lecture faite, seules les pages ouvertes au compte s'affichent (`navItemsFor`).
 */
export function withAttendanceLoading(items, visible, profile) {
  if (attendanceAccess.status !== 'loading') return visible;
  const candidates = items.filter((item) => {
    if (!item.attendancePage || !item.profiles.includes(profile)) return false;
    const route = findStaticRoute(item.to);
    return Boolean(route) && routeAdmits(route, profile);
  });
  if (!candidates.length) return visible;
  const avant = new Set(items.slice(0, items.indexOf(candidates[0])));
  let position = 0;
  visible.forEach((item, index) => {
    if (avant.has(item)) position = index + 1;
  });
  return [...visible.slice(0, position), ATTENDANCE_MENU_LOADING, ...visible.slice(position)];
}

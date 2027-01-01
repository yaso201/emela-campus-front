// Self-service/src/router/routes.js — la table des routes de l'espace et LA garde de profil.
//
// MANDAT-14, P8 (VERDICT-MANDAT-14-PC1 §7) : une seule source de droits. Le routeur
// (`router/index.js`) et les menus (`components/layout/navItems.js`) lisent tous deux
// `routeAdmits` : une entrée de menu ne peut plus offrir une route que la garde refuse.
// Ce module n'importe ni Vue ni le store, pour qu'un test Node le charge tel quel
// (`tests/navigation-contracts.mjs`) ; les composants ne sont chargés qu'à la navigation.

/** Les profils que rend `portal_app.api.portal_access.get_my_profile`. DEC-366 (MANDAT-14, X8, E-M11) : `dossier`, le
 * profil de NAVIGATION de l'étudiant à accès réduit (profil générique du serveur + facette « dossier ») ; la garde ne
 * l'admet que sur Accueil, Mes démarches (retour, démission, abandon, discipline), Documents, Notifications, Mon
 * compte, Support — les routes sans garde de profil sont toutes de cette liste. */
export const PROFILES = ['student', 'dossier', 'instructor', 'director', 'candidate', 'generic', 'employee'];

/** MANDAT-18 (E4) : les profils qu'une route de présences (`meta.attendancePage`) admet. Le SERVEUR dit ensuite si la
 * page est ouverte au compte (`components/attendance/access.js`) ; sinon sa porte (`AttendancePageGate.vue`) le dit en
 * une phrase, au lieu d'un renvoi muet à l'accueil. Le candidat et le profil « dossier » (DEC-366) gardent leur espace
 * réduit : la garde les refuse. MANDAT-24 (E1, Q-24-10) : ce refus se dit lui aussi, à l'adresse tapée (`refusalTarget`,
 * `routeRefusal`), au lieu d'un renvoi à l'accueil. */
export const ATTENDANCE_PROFILES = ['student', 'instructor', 'director', 'generic', 'employee'];

export const routes = [
  {
    path: '/',
    name: 'cockpit',
    component: () => import('@/pages/CockpitPage.vue'),
    meta: { label: 'Accueil', icon: 'home' },
  },
  // Q19 (VERDICT-MANDAT-14-PC1B) : le directeur suit les enseignants et les étudiants dans la gestion ; l'espace
  // ne lui offre ni planning, ni planning des collègues, ni dossier étudiant (P8 : route admise = chemin de menu).
  {
    path: '/planning',
    name: 'planning',
    component: () => import('@/pages/PlanningPage.vue'),
    meta: { label: 'Planning', icon: 'calendar', requiresProfile: ['student', 'instructor'] },
  },
  {
    path: '/results',
    name: 'results',
    component: () => import('@/pages/ResultsPage.vue'),
    meta: { label: 'Résultats', icon: 'chart', requiresProfile: ['student'] },
  },
  // S1 — MANDAT-39, lot 21 (E-39-20) : ses présences, séance par séance
  {
    path: '/mes-presences',
    name: 'student-attendance',
    component: () => import('@/pages/MesPresencesPage.vue'),
    meta: { label: 'Mes présences', icon: 'calendar', requiresProfile: ['student'] },
  },
  {
    path: '/evals',
    name: 'evals',
    component: () => import('@/pages/EvalsPage.vue'),
    meta: { label: 'Évaluations', icon: 'star', requiresProfile: ['student'] },
  },
  {
    path: '/documents',
    name: 'documents',
    component: () => import('@/pages/DocumentsPage.vue'),
    meta: { label: 'Documents', icon: 'file-text', requiresProfile: ['student', 'dossier'] },
  },
  // S2 — MANDAT-42, lot 3 (DEC-390) : l'étudiant montre une pièce à un tiers. L'accès réduit garde ce droit (DEC-333).
  {
    path: '/partage',
    name: 'partage',
    component: () => import('@/pages/PartagePage.vue'),
    meta: { label: 'Partage de mes pièces', icon: 'file-text', requiresProfile: ['student', 'dossier'] },
  },
  {
    path: '/notifications',
    name: 'notifications',
    component: () => import('@/pages/NotificationsPage.vue'),
    meta: { label: 'Notifications', icon: 'bell' },
  },
  {
    path: '/support',
    name: 'support',
    component: () => import('@/pages/SupportRequestPage.vue'),
    meta: { label: 'Contacter un service', icon: 'help' },
  },
  {
    path: '/support/:id',
    name: 'support-detail',
    component: () => import('@/pages/SupportDetailPage.vue'),
    meta: { label: 'Détail demande', icon: 'help' },
  },
  {
    path: '/internship',
    name: 'internship',
    component: () => import('@/pages/InternshipPage.vue'),
    meta: { label: 'Stage', icon: 'briefcase', requiresProfile: ['student'] },
  },
  // S1, MANDAT-40, lot 25 : le tuteur académique lit les stages qu'il suit, et y signe la convention.
  {
    path: '/stages-suivis',
    name: 'stages-suivis',
    component: () => import('@/components/stage/StagesSuivis.vue'),
    meta: { label: 'Stages suivis', icon: 'briefcase', requiresProfile: ['instructor'] },
  },
  {
    path: '/insights',
    name: 'insights',
    component: () => import('@/pages/InsightsPage.vue'),
    meta: { label: 'Pilotage', icon: 'bar-chart', requiresProfile: ['director'] },
  },
  // MANDAT-18 (E4, Q5, Q6) : chaque route de présences porte `attendancePage` ; le routeur la fait passer par sa porte
  // (`router/index.js`), qui ne charge la page que si le serveur l'ouvre au compte. En janvier : Absences justifiées,
  // Corrections, Présences papier, Seuils d'absence ; les indicateurs et les cinq pages de pilotage après MES-1.
  // S2 — MANDAT-42, lot 4 (Q-39-17, Q-39-18) : l'appel de la séance, par son enseignant ou celui qui le remplace.
  {
    path: '/appel',
    name: 'attendance-roll',
    component: () => import('@/components/attendance/AppelSeance.vue'),
    meta: { label: 'Faire l’appel', icon: 'check-square', requiresProfile: ['instructor'] },
  },
  // S2 — MANDAT-42, lot 7 : la carte a la même adresse qu'avant (`/app-emela/student-card`), dans l'espace.
  {
    path: '/student-card',
    name: 'student-card',
    component: () => import('@/components/compte/CarteEtudiante.vue'),
    meta: { label: 'Ma carte étudiante', icon: 'id-card', requiresProfile: ['student'] },
  },
  {
    path: '/attendance-paper',
    name: 'attendance-paper',
    component: () => import('@/pages/AttendancePaperPage.vue'),
    meta: { label: 'Présences papier', icon: 'file-text', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'paper' },
  },
  {
    path: '/attendance-kpis',
    name: 'attendance-kpis',
    component: () => import('@/pages/AttendanceKpiPage.vue'),
    meta: { label: 'Indicateurs de présence', icon: 'bar-chart', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'kpis' },
  },
  {
    path: '/attendance-corrections',
    name: 'attendance-corrections',
    component: () => import('@/pages/AttendanceCorrectionsPage.vue'),
    // P16 (PC1B) : les libellés en français.
    meta: { label: 'Corrections de présence', icon: 'file-text', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'corrections' },
  },
  {
    path: '/attendance-leaves',
    name: 'attendance-leaves',
    component: () => import('@/pages/AttendanceLeavesPage.vue'),
    meta: { label: 'Absences justifiées', icon: 'file-text', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'leaves' },
  },
  // MANDAT-18 (E2, maquette E-F5) : la revue de dépassement du seuil de congés, décidée par la scolarité.
  {
    path: '/attendance-thresholds',
    name: 'attendance-thresholds',
    component: () => import('@/pages/AttendanceThresholdsPage.vue'),
    meta: { label: 'Seuils d’absence', icon: 'bar-chart', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'thresholds' },
  },
  {
    path: '/attendance-antifraud',
    name: 'attendance-antifraud',
    component: () => import('@/pages/AttendanceAntifraudPage.vue'),
    meta: { label: 'Revue antifraude', icon: 'shield-alert', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'antifraud' },
  },
  {
    path: '/attendance-sync-anomalies',
    name: 'attendance-sync-anomalies',
    component: () => import('@/pages/AttendanceSyncAnomaliesPage.vue'),
    meta: { label: 'Anomalies de synchronisation', icon: 'refresh-cw', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'sync_anomalies' },
  },
  {
    path: '/attendance-pdfs',
    name: 'attendance-pdfs',
    component: () => import('@/pages/AttendancePdfPage.vue'),
    meta: { label: 'Feuilles de présence (PDF)', icon: 'file-text', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'pdfs' },
  },
  {
    path: '/attendance-compliance',
    name: 'attendance-compliance',
    component: () => import('@/pages/AttendanceCompliancePage.vue'),
    meta: { label: 'Conformité des présences', icon: 'shield-check', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'compliance' },
  },
  {
    path: '/attendance-observability',
    name: 'attendance-observability',
    component: () => import('@/pages/AttendanceObservabilityPage.vue'),
    meta: { label: 'Santé des présences', icon: 'activity', requiresProfile: ATTENDANCE_PROFILES, attendancePage: 'observability' },
  },
  // Routes enseignant — Zone A (lecture) + Zone B (écriture). Q19 : l'enseignant seul.
  {
    path: '/planning/search',
    name: 'planning-search',
    component: () => import('@/pages/PlanningInstructorPage.vue'),
    meta: { label: 'Planning des collègues', icon: 'calendar', requiresProfile: ['instructor'], navParent: '/planning' },
  },
  {
    path: '/students/:id',
    name: 'student-dossier',
    component: () => import('@/pages/DossierEtudiantPage.vue'),
    meta: { label: 'Dossier étudiant', requiresProfile: ['instructor'], navParent: '/modules' },
  },
  // MANDAT-14 (E-M9, P7) : la liste des modules de l'enseignant, chemin permanent vers les notes et les statistiques.
  {
    path: '/modules',
    name: 'my-modules',
    component: () => import('@/pages/MesModulesPage.vue'),
    meta: { label: 'Mes modules', requiresProfile: ['instructor'] },
  },
  // MANDAT-14 (E-M10, P26 ; PC1C) : le module de l'enseignant — son planning (tous groupes) et ses enseignants.
  // P27 : la barre du haut porte le nom du module (la page le pose, `usePageTitle`) ; « Module » n'est qu'un repli.
  {
    path: '/modules/:course',
    name: 'my-module',
    component: () => import('@/pages/ModulePage.vue'),
    meta: { label: 'Module', requiresProfile: ['instructor'], navParent: '/modules' },
  },
  {
    path: '/modules/:course/stats',
    name: 'module-stats',
    component: () => import('@/pages/StatistiquesPage.vue'),
    meta: { label: 'Statistiques', requiresProfile: ['instructor'] },
  },
  {
    path: '/hours',
    name: 'instructor-hours',
    component: () => import('@/pages/HeuresPage.vue'),
    meta: { label: 'Mes heures', requiresProfile: ['instructor'] },
  },
  // S1 — MANDAT-39, lot 20 (T4-41) : les résultats publiés de ses évaluations
  {
    path: '/evaluations-recues',
    name: 'instructor-evaluations',
    component: () => import('@/pages/EvaluationsRecuesPage.vue'),
    meta: { label: 'Mes évaluations', icon: 'star', requiresProfile: ['instructor'] },
  },
  {
    path: '/modules/:course/submit',
    name: 'grade-submission',
    component: () => import('@/pages/GradeSubmissionPage.vue'),
    meta: { label: 'Soumettre les notes', requiresProfile: ['instructor'] },
  },
  // UX-AUTH : Page changement de mot de passe
  {
    path: '/account/password',
    name: 'change-password',
    component: () => import('@/pages/ChangePasswordPage.vue'),
    meta: { label: 'Modifier mon mot de passe' },
  },
  // UX-PROFIL : Pages compte et préférences
  {
    path: '/account',
    name: 'account',
    component: () => import('@/pages/AccountPage.vue'),
    meta: { label: 'Mon compte' },
  },
  {
    path: '/account/preferences',
    name: 'preferences',
    component: () => import('@/pages/PreferencesPage.vue'),
    meta: { label: 'Préférences' },
  },
  {
    path: '/account/security',
    name: 'account-security',
    component: () => import('@/pages/TeacherPinForm.vue'),
    // MANDAT-18 (E-F6) : « Mon code PIN », le nom du lien de « Mon compte ».
    meta: { label: 'Mon code PIN', requiresProfile: ['instructor'] },
  },
  // P23 (PC1B) : la page Congé est une démarche — elle allume « Mes démarches », pas « Mon compte ».
  {
    path: '/account/leave-requests',
    name: 'academic-leave-requests',
    component: () => import('@/pages/AcademicLeaveRequestsPage.vue'),
    meta: { label: 'Congé académique', icon: 'file-text', requiresProfile: ['student'], navParent: '/demarches' },
  },
  // MANDAT-14 (E-M1 à E-M6, Q20) : les démarches de l'étudiant, une page par procédure.
  {
    path: '/demarches',
    name: 'demarches',
    component: () => import('@/pages/DemarchesPage.vue'),
    meta: { label: 'Mes démarches', requiresProfile: ['student', 'dossier'] },
  },
  {
    path: '/demarches/retour-conge',
    name: 'demarche-retour-conge',
    component: () => import('@/pages/RetourCongePage.vue'),
    meta: { label: 'Retour de congé', requiresProfile: ['student', 'dossier'] },
  },
  {
    path: '/demarches/reorientation',
    name: 'demarche-reorientation',
    component: () => import('@/pages/ReorientationPage.vue'),
    meta: { label: 'Réorientation', requiresProfile: ['student'] },
  },
  {
    path: '/demarches/demission',
    name: 'demarche-demission',
    component: () => import('@/pages/DemissionPage.vue'),
    meta: { label: 'Démission', requiresProfile: ['student', 'dossier'] },
  },
  {
    path: '/demarches/abandon',
    name: 'demarche-abandon',
    component: () => import('@/pages/AbandonPage.vue'),
    meta: { label: 'Abandon d’études', requiresProfile: ['student', 'dossier'] },
  },
  {
    path: '/demarches/discipline',
    name: 'demarche-discipline',
    component: () => import('@/pages/DisciplinePage.vue'),
    meta: { label: 'Discipline', requiresProfile: ['student', 'dossier'] },
  },
  // Route catch-all (C-004). MANDAT-24 (E1, Q-24-6) : une adresse inconnue ne renvoie plus à l'accueil sans un mot ; elle
  // mène, sous l'adresse tapée, à la page qui le dit (« Cette adresse ne mène à aucune page »).
  {
    path: '/:pathMatch(.*)*',
    redirect: (to) => refusalTarget(to),
  },
];

/** MANDAT-24 (E1) : la route nommée de la page du refus. `index.js` l'ajoute APRÈS cette table (elle n'est ni dans la
 * table, ni dans un menu, ni dans `matchRoute`) ; son chemin, l'attrape-tout, reproduit l'adresse tapée. */
export const REFUSAL_ROUTE = 'route-refusee';

/** L'enregistrement de la route du refus, que `index.js` ajoute après la table (et un test, avec un composant factice). */
export function refusalRoute(component) {
  return { path: '/:pathMatch(.*)*', name: REFUSAL_ROUTE, component, meta: { label: 'Page non accessible' } };
}

/**
 * MANDAT-24 (E1) : la cible d'un refus — la page du refus, SOUS L'ADRESSE TAPÉE (chemin, requête, ancre). Les segments
 * sont décodés : `vue-router` les réencode ; sans cela, `/students/ETU%201` deviendrait `/students/ETU%25201`.
 */
export function refusalTarget(to) {
  const decode = (segment) => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  };
  return {
    name: REFUSAL_ROUTE,
    params: { pathMatch: String(to.path).split('/').slice(1).map(decode) },
    query: to.query,
    hash: to.hash,
  };
}

/** Les libellés des comptes, ceux de la coquille (`stores/profile.js`, hors du bloc de MANDAT-24 : recopiés ici). */
export const PROFILE_LABELS = {
  student: 'Étudiant',
  dossier: 'Étudiant',
  instructor: 'Enseignant',
  director: 'Direction',
  candidate: 'Candidat',
  generic: 'Utilisateur',
  employee: 'Personnel',
};

// À qui une page est réservée. `student` et `dossier` disent tous deux « aux étudiants » : la phrase les dédoublonne.
const AUDIENCES = {
  student: 'aux étudiants',
  dossier: 'aux étudiants',
  instructor: 'aux enseignants',
  director: 'à la direction',
  candidate: 'aux candidats',
  generic: 'aux utilisateurs',
  employee: 'au personnel',
};

const enumerer = (items) => (items.length < 2 ? items.join('')
  : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`);

/** Les phrases de la page du refus (MANDAT-24, E1). */
export const ROUTE_REFUSAL_SENTENCES = {
  unknown: 'Cette adresse ne mène à aucune page. Vérifiez-la, ou repartez de votre accueil.',
  unreadable: 'Votre profil n’a pas pu être lu. Réessayez dans un instant.',
  loading: 'Lecture de votre profil…',
  reduced: 'Cette page n’est pas ouverte avec votre accès actuel. Votre accueil dit votre situation et ce qui reste ouvert.',
};

/**
 * MANDAT-24 (E1) : ce que la page du refus dit pour la route demandée (`matchRoute` de l'adresse tapée, `null` si
 * aucune) et l'état du profil (`{ status, profile }` du store). Le cas :
 *   - `unknown` : l'adresse ne mène à aucune page ;
 *   - `unreadable` : le profil n'a pas été lu — ce n'est JAMAIS un refus (la page offre « Réessayer ») ;
 *   - `loading` : le profil se lit ;
 *   - `reduced` : le profil `dossier` (DEC-366) sur une page ouverte aux étudiants — jamais « réservée aux étudiants » ;
 *   - `refused` : la page est réservée à d'autres profils, nommés une fois chacun ;
 *   - `admitted` : la garde admet la route (la page rejoue alors l'adresse).
 * Le nom évite l'homonyme `refusalSentence` des présences (`components/attendance/api.js`).
 */
export function routeRefusal(route, { status, profile } = {}) {
  if (!route) return { kind: 'unknown', sentence: ROUTE_REFUSAL_SENTENCES.unknown };
  if (status === 'error') return { kind: 'unreadable', sentence: ROUTE_REFUSAL_SENTENCES.unreadable };
  if (status !== 'loaded') return { kind: 'loading', sentence: ROUTE_REFUSAL_SENTENCES.loading };
  if (routeAdmits(route, profile)) return { kind: 'admitted', sentence: '' };
  const admitted = route.meta.requiresProfile;
  if (profile === 'dossier' && admitted.includes('student')) {
    return { kind: 'reduced', sentence: ROUTE_REFUSAL_SENTENCES.reduced };
  }
  const audiences = [...new Set(admitted.map((p) => AUDIENCES[p]).filter(Boolean))];
  const compte = PROFILE_LABELS[profile] || 'Utilisateur';
  // Audit G4 (D4) : au-delà de deux publics, la liste ne se lit plus, et « aux utilisateurs » se contredit (le compte
  // refusé en est un) : la phrase nomme alors le seul compte.
  if (audiences.length > 2 || admitted.includes('generic')) {
    return { kind: 'refused', sentence: `Cette page n’est pas ouverte à votre compte (${compte}).` };
  }
  return {
    kind: 'refused',
    sentence: `Cette page est réservée ${enumerer(audiences)} : votre compte (${compte}) n’y a pas accès.`,
  };
}

/**
 * LA garde de profil (P8) : une route sans `requiresProfile` admet tout profil connecté ;
 * sinon, seulement les profils listés. Le routeur l'applique à la navigation, les menus au rendu.
 */
export function routeAdmits(route, profile) {
  const required = route?.meta?.requiresProfile;
  return !required || required.includes(profile);
}

/** La route d'un chemin STATIQUE (sans paramètre), tel qu'un menu le déclare ; `null` si aucune. */
export function findStaticRoute(path) {
  return routes.find((r) => r.path === path && !r.redirect) || null;
}

/** La route d'un chemin réel, paramètres compris (`/modules/X/submit` → `/modules/:course/submit`) ; `null` si aucune. */
export function matchRoute(path) {
  const segments = String(path).split('?')[0].split('/').filter(Boolean);
  return routes.find((r) => {
    if (r.redirect) return false;
    const pattern = r.path.split('/').filter(Boolean);
    // MANDAT-24 (audit G4, B3) : les segments fixes se comparent sans la casse, comme `vue-router` (`sensitive: false`) :
    // `/Results` ouvre la page des résultats, la page du refus doit la retrouver aussi.
    return pattern.length === segments.length
      && pattern.every((p, i) => p.startsWith(':') || p.toLowerCase() === segments[i].toLowerCase());
  }) || null;
}

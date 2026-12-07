// Self-service/src/components/attendance/access.js — LE DROIT D'OUVRIR une page de présences vient du serveur
// (MANDAT-18, E4, Q6).
//
// `attendance_app.lanem_attendance.api.attendance_access.get_my_attendance_access` rend, pour chaque page,
// `{ open, reason, message, label, path }`, calculé avec LES MÊMES listes de rôles que les API de la page, et le
// réglage `Attendance Settings.pilotage_pages_enabled` (les cinq pages de pilotage et les indicateurs, fermés en
// janvier). Le routeur (`router/index.js`) et les menus (`components/layout/navItems.js`) lisent cet état : une entrée
// ne s'affiche que si sa page est ouverte au compte ; une adresse tapée d'une page fermée ou refusée affiche la phrase
// du serveur (`AttendancePageGate.vue`), sans appeler l'API de la page.
import { reactive } from 'vue';
import { callAttendanceApi } from './api.js';

export const ACCESS_METHOD = 'attendance_app.lanem_attendance.api.attendance_access.get_my_attendance_access';

/** Les clés de page du contrat, dans l'ordre du menu. */
export const ATTENDANCE_PAGES = [
  'leaves', 'corrections', 'paper', 'thresholds',
  'kpis', 'antifraud', 'sync_anomalies', 'pdfs', 'compliance', 'observability',
];

export const attendanceAccess = reactive({ status: 'idle', pages: {}, error: '' });

let enCours = null;

export function loadAttendanceAccess({ force = false } = {}) {
  if (!force && attendanceAccess.status === 'loaded') return Promise.resolve(attendanceAccess);
  if (!force && enCours) return enCours;
  attendanceAccess.status = 'loading';
  attendanceAccess.error = '';
  enCours = callAttendanceApi(ACCESS_METHOD)
    .then((out) => {
      attendanceAccess.pages = out?.pages || {};
      attendanceAccess.status = 'loaded';
      return attendanceAccess;
    })
    .catch((err) => {
      attendanceAccess.pages = {};
      attendanceAccess.status = 'error';
      attendanceAccess.error = err.message;
      return attendanceAccess;
    })
    .finally(() => {
      enCours = null;
    });
  return enCours;
}

export function pageAccess(key) {
  return attendanceAccess.pages[key] || null;
}

export function attendancePageOpen(key) {
  return Boolean(attendanceAccess.pages[key]?.open);
}

/** Les pages de présences ouvertes au compte, pour la phrase d'une page fermée (« ce qui reste ouvert »). */
export function openAttendancePages() {
  return ATTENDANCE_PAGES
    .map((key) => ({ key, ...(attendanceAccess.pages[key] || {}) }))
    .filter((p) => p.open && p.path);
}

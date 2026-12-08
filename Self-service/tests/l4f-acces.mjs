// tests/l4f-acces.mjs — le droit d'ouvrir une page de présences vient du serveur (MANDAT-18, E4, Q5, Q6).
//
// 1. Chaque page du contrat `get_my_attendance_access` a UNE route et UNE entrée de menu, au chemin et au libellé que
//    rend le serveur (`attendance_access.LIBELLES`, recopié ci-dessous : un écart se voit des deux côtés).
// 2. Aucune route de présences n'échappe à sa porte : le routeur la pose devant chacune, et attend les droits avant
//    d'y entrer ; la porte ne charge la page (et n'appelle ses API) que si le serveur l'ouvre.
// 3. `access.js` : une seule lecture à la fois ; une erreur ferme tout (rien au menu) et garde la phrase.
// 4. C4 : le personnel est « Personnel » dans la coquille, plus « Utilisateur ».
//   Exécution : `node --test tests/l4f-*.mjs`

import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routes, ATTENDANCE_PROFILES, PROFILES } from '../src/router/routes.js';
import { SIDE_NAV_ITEMS, BOTTOM_NAV_ITEMS } from '../src/components/layout/navItems.js';
import {
  ACCESS_METHOD, ATTENDANCE_PAGES, attendanceAccess, attendancePageOpen, loadAttendanceAccess, openAttendancePages,
  pageAccess,
} from '../src/components/attendance/access.js';

const lire = (chemin) => readFileSync(new URL(`../src/${chemin}`, import.meta.url), 'utf8');

/** `attendance_app/lanem_attendance/api/attendance_access.py`, LIBELLES : la clé, le libellé, le chemin. */
const DU_SERVEUR = {
  leaves: ['Absences justifiées', '/attendance-leaves'],
  corrections: ['Corrections de présence', '/attendance-corrections'],
  paper: ['Présences papier', '/attendance-paper'],
  thresholds: ['Seuils d’absence', '/attendance-thresholds'],
  kpis: ['Indicateurs de présence', '/attendance-kpis'],
  antifraud: ['Revue antifraude', '/attendance-antifraud'],
  sync_anomalies: ['Anomalies de synchronisation', '/attendance-sync-anomalies'],
  pdfs: ['Feuilles de présence', '/attendance-pdfs'],
  compliance: ['Conformité des présences', '/attendance-compliance'],
  observability: ['Santé des présences', '/attendance-observability'],
};

test('les pages du contrat sont celles du serveur, dans l’ordre du menu', () => {
  assert.deepEqual(ATTENDANCE_PAGES, Object.keys(DU_SERVEUR));
  assert.equal(ACCESS_METHOD, 'attendance_app.lanem_attendance.api.attendance_access.get_my_attendance_access');
});

test('chaque page a une route et une entrée de menu, au chemin et au libellé du serveur', () => {
  for (const [key, [label, path]] of Object.entries(DU_SERVEUR)) {
    const parRoute = routes.filter((r) => r.meta?.attendancePage === key);
    assert.equal(parRoute.length, 1, `${key} : ${parRoute.length} route(s)`);
    assert.equal(parRoute[0].path, path, `${key} : route ${parRoute[0].path}, le serveur dit ${path}`);
    assert.deepEqual(parRoute[0].meta.requiresProfile, ATTENDANCE_PROFILES, `${key} : garde de la route`);

    const parMenu = SIDE_NAV_ITEMS.filter((i) => i.attendancePage === key);
    assert.equal(parMenu.length, 1, `${key} : ${parMenu.length} entrée(s) au menu latéral`);
    assert.equal(parMenu[0].to, path, `${key} : le menu mène à ${parMenu[0].to}`);
    assert.equal(parMenu[0].label, label, `${key} : le menu dit « ${parMenu[0].label} », le serveur « ${label} »`);
  }
  assert.ok(!BOTTOM_NAV_ITEMS.some((i) => i.attendancePage), 'la barre basse ne porte pas de page de présences');
});

test('aucune route de présences n’échappe à sa porte', () => {
  for (const r of routes) {
    if (r.path.startsWith('/attendance-')) {
      assert.ok(ATTENDANCE_PAGES.includes(r.meta?.attendancePage), `${r.path} n’a pas de page de présences`);
    }
  }
  for (const item of SIDE_NAV_ITEMS) {
    if (item.to.startsWith('/attendance-')) assert.ok(item.attendancePage, `menu : ${item.to} sans attendancePage`);
  }
});

test('les profils de l’espace qui peuvent porter un rôle de présences', () => {
  assert.deepEqual([...ATTENDANCE_PROFILES].sort(), ['director', 'employee', 'generic', 'instructor', 'student']);
  for (const p of ATTENDANCE_PROFILES) assert.ok(PROFILES.includes(p), p);
  // DEC-366 : l'étudiant à accès réduit et le candidat n'ont aucune page de présences.
  assert.ok(!ATTENDANCE_PROFILES.includes('dossier'));
  assert.ok(!ATTENDANCE_PROFILES.includes('candidate'));
});

test('le routeur pose la porte devant chaque route de présences et attend les droits avant d’y entrer', () => {
  const index = lire('router/index.js');
  assert.match(index, /import\('@\/components\/attendance\/AttendancePageGate\.vue'\)/);
  assert.match(index, /r\.meta\?\.attendancePage\s*\n?\s*\?\s*\{\s*\.\.\.r,\s*component:\s*AttendancePageGate,\s*props:\s*\{\s*page:\s*r\.meta\.attendancePage,\s*load:\s*r\.component\s*\}/);
  assert.match(index, /if \(to\.meta\?\.attendancePage\) await loadAttendanceAccess\(\);/);
});

test('la porte ne charge la page que si le serveur l’ouvre ; sinon sa phrase, et ce qui reste ouvert', () => {
  const porte = lire('components/attendance/AttendancePageGate.vue');
  // Revue H1 : la page suit la route (calculée, chargée une fois par page), plus figée à la création de la porte.
  // Revue AC-21 (bas) : chargée avec un état de chargement et un état d'erreur (`l4f-revue.mjs`).
  assert.match(porte, /defineAsyncComponent\(\{\s*loader:\s*load,/);
  assert.match(porte, /const Inner = computed\(\(\) => pageDe\(props\.load\)\);/);
  const usages = porte.match(/<component :is="Inner"[^>]*>/g) || [];
  assert.equal(usages.length, 1, 'la page n’est montée qu’à un endroit');
  assert.match(usages[0], /v-else-if="acc && acc\.open"/);
  assert.match(porte, /\{\{ acc\?\.message \|\|/);
  assert.match(porte, /openAttendancePages\(\)/);
  assert.match(porte, /data-gate="erreur"/);
  assert.match(porte, /:data-gate="closed \? 'fermee' : 'refusee'"/);
  assert.match(porte, /closed_until_after_mes1/);
  assert.doesNotMatch(porte, /router\.(push|replace)|next\('\/'\)/, 'jamais un renvoi muet à l’accueil');
});

// ── access.js, contre un faux serveur ────────────────────────────────────────────────────────────────────────────

const fetchReel = globalThis.fetch;

function fauxServeur(repondre) {
  const appels = [];
  globalThis.window = {};
  globalThis.fetch = async (url, init) => {
    appels.push(url);
    return repondre(url, init);
  };
  return appels;
}

afterEach(() => {
  globalThis.fetch = fetchReel;
  delete globalThis.window;
  attendanceAccess.status = 'idle';
  attendanceAccess.pages = {};
  attendanceAccess.error = '';
});

test('access.js : une lecture à la fois, puis les pages ouvertes, avec leur chemin', async () => {
  const pages = {
    leaves: { open: true, reason: 'open', label: 'Absences justifiées', path: '/attendance-leaves' },
    corrections: { open: true, reason: 'open', label: 'Corrections de présence', path: '/attendance-corrections' },
    kpis: { open: false, reason: 'closed_until_after_mes1', message: '« Indicateurs de présence » ouvrira après…' },
    paper: { open: false, reason: 'refused_role', message: 'Votre compte n’a aucun de ces rôles.' },
  };
  const appels = fauxServeur(() => new Response(JSON.stringify({ message: { pages, pilotage_pages_enabled: false } }),
    { status: 200 }));
  await Promise.all([loadAttendanceAccess(), loadAttendanceAccess(), loadAttendanceAccess()]);
  assert.equal(appels.length, 1, 'trois demandes simultanées, une seule lecture');
  assert.deepEqual(appels, [`/api/method/${ACCESS_METHOD}`]);
  assert.equal(attendanceAccess.status, 'loaded');
  assert.equal(attendancePageOpen('leaves'), true);
  assert.equal(attendancePageOpen('kpis'), false);
  assert.equal(attendancePageOpen('paper'), false);
  assert.equal(attendancePageOpen('inconnue'), false);
  assert.equal(pageAccess('kpis').reason, 'closed_until_after_mes1');
  assert.deepEqual(openAttendancePages().map((p) => p.key), ['leaves', 'corrections']);

  await loadAttendanceAccess();
  assert.equal(appels.length, 1, 'une fois lus, les droits ne se relisent pas sans force');
  await loadAttendanceAccess({ force: true });
  assert.equal(appels.length, 2);
});

test('access.js : une erreur ferme toutes les pages et garde la phrase', async () => {
  fauxServeur(() => new Response(JSON.stringify({}), { status: 403 }));
  await loadAttendanceAccess({ force: true });
  assert.equal(attendanceAccess.status, 'error');
  assert.match(attendanceAccess.error, /^Votre compte n’a pas le droit/);
  for (const key of ATTENDANCE_PAGES) assert.equal(attendancePageOpen(key), false, key);
  assert.deepEqual(openAttendancePages(), []);
});

test('C4 : le personnel est « Personnel » dans la coquille', async () => {
  const { createPinia, setActivePinia } = await import('pinia');
  const { useProfileStore } = await import('../src/stores/profile.js');
  setActivePinia(createPinia());
  const profil = useProfileStore();
  profil.profile = 'employee';
  assert.equal(profil.profileLabel, 'Personnel');
  profil.profile = 'generic';
  assert.equal(profil.profileLabel, 'Utilisateur');
});

// tests/navigation-contracts.mjs — le menu suit la garde du routeur (MANDAT-14, P8 de VERDICT-MANDAT-14-PC1 §7).
//
// Une entrée de menu ne s'affiche qu'aux profils que la garde de sa route admet. Ce test parcourt les deux
// menus (latéral et barre basse) pour CHAQUE profil, et prouve que chaque entrée rendue mène à une route qui
// l'admet — donc sans le renvoi silencieux vers l'accueil (`next('/')`) que faisait « KPI présences ».
// Il refuse aussi une liste `profiles` qui déborde de la garde : la donnée elle-même ne peut plus diverger.
//   Exécution : `npm run test:contracts` (ou `node --test tests/navigation-contracts.mjs`)

//
// MANDAT-18 (E4, Q5, Q6) : une entrée de présences suit AUSSI le droit que rend le serveur
// (`get_my_attendance_access`). Les accès ci-dessous imitent ses réponses ; l'inverse de P8 est prouvé pour chaque
// profil : une page fermée ou refusée n'est jamais au menu, une page ouverte y est dès que sa route admet le profil.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILES, ATTENDANCE_PROFILES, routes, routeAdmits, findStaticRoute, matchRoute,
} from '../src/router/routes.js';
import {
  SIDE_NAV_ITEMS, BOTTOM_NAV_ITEMS, BOTTOM_NAV_MAX, navItemsFor, isNavActive,
} from '../src/components/layout/navItems.js';
import { attendanceAccess, ATTENDANCE_PAGES } from '../src/components/attendance/access.js';

const MENUS = { 'menu latéral': SIDE_NAV_ITEMS, 'barre basse': BOTTOM_NAV_ITEMS };

const PILOTAGE = ['kpis', 'antifraud', 'sync_anomalies', 'pdfs', 'compliance', 'observability'];

/** Une réponse de `get_my_attendance_access` : les pages nommées sont ouvertes, les autres fermées ou refusées. */
function acces(ouvertes, { pilotageFerme = true } = {}) {
  return Object.fromEntries(ATTENDANCE_PAGES.map((key) => {
    if (ouvertes.includes(key)) return [key, { open: true, reason: 'open' }];
    const reason = pilotageFerme && PILOTAGE.includes(key) ? 'closed_until_after_mes1' : 'refused_role';
    return [key, { open: false, reason, message: 'phrase du serveur' }];
  }));
}

/** Janvier, d'après les maquettes validées par la MOA (MANDAT-18, E4) : ce que le serveur ouvre à chaque profil. */
const JANVIER = {
  student: acces(['leaves', 'corrections']),
  instructor: acces(['corrections', 'paper']),
  employee: acces(['leaves', 'corrections', 'paper', 'thresholds']), // la scolarité (EM, GA)
  director: acces([]), // M2 : rien en janvier
  generic: acces([]),
  dossier: acces([]),
  candidate: acces([]),
};
const TOUT_OUVERT = acces(ATTENDANCE_PAGES);
const TOUT_FERME = acces([]);

function avecAcces(pages, fn) {
  const avant = { status: attendanceAccess.status, pages: attendanceAccess.pages };
  attendanceAccess.status = 'loaded';
  attendanceAccess.pages = pages;
  try {
    return fn();
  } finally {
    attendanceAccess.status = avant.status;
    attendanceAccess.pages = avant.pages;
  }
}

test('chaque entrée de menu mène à une route existante (aucun chemin orphelin)', () => {
  for (const [menu, items] of Object.entries(MENUS)) {
    for (const item of items) {
      assert.ok(findStaticRoute(item.to), `${menu} : « ${item.label} » → ${item.to} ne mène à aucune route`);
    }
  }
});

test('les profils déclarés par une entrée sont tous admis par la garde de sa route', () => {
  for (const [menu, items] of Object.entries(MENUS)) {
    for (const item of items) {
      const route = findStaticRoute(item.to);
      for (const p of item.profiles) {
        assert.ok(PROFILES.includes(p), `${menu} : « ${item.label} » déclare un profil inconnu « ${p} »`);
        assert.ok(routeAdmits(route, p),
          `${menu} : « ${item.label} » est offerte à « ${p} », que la garde de ${item.to} refuse`);
      }
    }
  }
});

test('pour chaque profil, chaque entrée rendue est admise par la garde (aucune redirection)', () => {
  // Toutes les pages de présences ouvertes par le serveur : le cas le plus large pour le menu.
  avecAcces(TOUT_OUVERT, () => {
    for (const profile of PROFILES) {
      for (const [menu, items] of Object.entries(MENUS)) {
        for (const item of navItemsFor(items, profile, { canAccessDesk: true })) {
          assert.ok(routeAdmits(findStaticRoute(item.to), profile),
            `${menu}, profil ${profile} : « ${item.label} » mènerait à un renvoi vers l'accueil`);
        }
      }
    }
  });
});

// MANDAT-18 (E4, Q6) : avant, « KPI présences » n'était qu'au directeur, par la seule garde du routeur (R1). Le droit
// vient désormais du serveur : l'entrée est au menu de qui la page est OUVERTE, et la garde ne laisse passer que les
// profils de l'espace qui peuvent porter un rôle de présences (`ATTENDANCE_PROFILES`).
test('KPI présences : au menu de qui le serveur l’ouvre, jamais quand la page est fermée (MANDAT-18, Q6)', () => {
  const kpi = (profile) => navItemsFor(SIDE_NAV_ITEMS, profile).some((i) => i.to === '/attendance-kpis');
  avecAcces(acces(['kpis']), () => {
    for (const profile of ATTENDANCE_PROFILES) assert.equal(kpi(profile), true, `KPI présences ouverte à ${profile}`);
    for (const profile of ['candidate', 'dossier']) assert.equal(kpi(profile), false, `KPI présences offerte à ${profile}`);
  });
  avecAcces(TOUT_FERME, () => {
    for (const profile of PROFILES) assert.equal(kpi(profile), false, `KPI présences fermée, offerte à ${profile}`);
  });
});

test('inverse de P8 (MANDAT-18, Q5) : une page de présences fermée ou refusée n’est jamais au menu', () => {
  const entrees = SIDE_NAV_ITEMS.filter((i) => i.attendancePage);
  assert.equal(entrees.length, ATTENDANCE_PAGES.length, 'une entrée de menu par page de présences');
  for (const [nom, parProfil] of [
    ['janvier', JANVIER],
    ['tout ouvert', Object.fromEntries(PROFILES.map((p) => [p, TOUT_OUVERT]))],
    ['tout fermé', Object.fromEntries(PROFILES.map((p) => [p, TOUT_FERME]))],
  ]) {
    for (const profile of PROFILES) {
      const pages = parProfil[profile] || TOUT_FERME;
      avecAcces(pages, () => {
        const menu = navItemsFor(SIDE_NAV_ITEMS, profile).map((i) => i.to);
        for (const item of entrees) {
          const attendu = Boolean(pages[item.attendancePage]?.open) && routeAdmits(findStaticRoute(item.to), profile);
          assert.equal(menu.includes(item.to), attendu,
            `${nom}, profil ${profile} : « ${item.label} » ${attendu ? 'manque au menu' : 'est au menu, page fermée'}`);
        }
      });
    }
  }
});

test('janvier (maquettes validées) : le menu de présences de chaque profil', () => {
  const presences = (profile) => avecAcces(JANVIER[profile], () => navItemsFor(SIDE_NAV_ITEMS, profile)
    .filter((i) => i.attendancePage).map((i) => i.attendancePage));
  assert.deepEqual(presences('student'), ['leaves', 'corrections']);
  assert.deepEqual(presences('instructor'), ['corrections', 'paper']);
  assert.deepEqual(presences('employee'), ['leaves', 'corrections', 'paper', 'thresholds']);
  assert.deepEqual(presences('director'), []);
  assert.deepEqual(presences('dossier'), []);
  assert.deepEqual(presences('candidate'), []);
});

test('sans réponse du serveur (non lue ou en erreur), aucune page de présences au menu', () => {
  for (const status of ['idle', 'error']) {
    const avant = { status: attendanceAccess.status, pages: attendanceAccess.pages };
    attendanceAccess.status = status;
    attendanceAccess.pages = {};
    try {
      for (const profile of PROFILES) {
        assert.ok(!navItemsFor(SIDE_NAV_ITEMS, profile).some((i) => i.attendancePage), `${status}, ${profile}`);
      }
    } finally {
      attendanceAccess.status = avant.status;
      attendanceAccess.pages = avant.pages;
    }
  }
});

test('la barre basse tient en cinq entrées pour chaque profil', () => {
  for (const profile of PROFILES) {
    assert.ok(navItemsFor(BOTTOM_NAV_ITEMS, profile).length <= BOTTOM_NAV_MAX, `barre basse de ${profile}`);
  }
});

test('la garde : une route sans requiresProfile admet tout profil, sinon la liste seule', () => {
  const accueil = findStaticRoute('/');
  const kpis = findStaticRoute('/attendance-kpis');
  for (const p of PROFILES) assert.equal(routeAdmits(accueil, p), true);
  // MANDAT-18 (E4) : la garde d'une page de présences admet les profils de l'espace qui peuvent porter un rôle de
  // présences ; le serveur décide ensuite de la page (sa porte, `AttendancePageGate.vue`).
  for (const p of ATTENDANCE_PROFILES) assert.equal(routeAdmits(kpis, p), true, p);
  assert.equal(routeAdmits(kpis, 'candidate'), false);
  assert.equal(routeAdmits(kpis, 'dossier'), false);
  assert.ok(routes.some((r) => r.redirect), 'la route de repli existe');
});

// ── MANDAT-14, VERDICT-MANDAT-14-PC1B ─────────────────────────────────────────────────────────────

test('Q19 : le planning, le planning des collègues et le dossier étudiant ne sont plus au directeur', () => {
  for (const path of ['/planning', '/planning/search', '/students/ETU-1']) {
    const route = matchRoute(path);
    assert.ok(route, `${path} ne mène à aucune route`);
    assert.equal(routeAdmits(route, 'director'), false, `${path} admet encore le directeur`);
  }
  assert.equal(routeAdmits(matchRoute('/planning'), 'student'), true);
  assert.equal(routeAdmits(matchRoute('/planning/search'), 'instructor'), true);
  assert.equal(routeAdmits(matchRoute('/students/ETU-1'), 'instructor'), true);
  for (const items of Object.values(MENUS)) {
    assert.ok(!navItemsFor(items, 'director').some((i) => i.to.startsWith('/planning')),
      'une entrée de planning reste offerte au directeur');
  }
});

test('Q20 : « Mes démarches » remplace « Congé académique » au menu de l’étudiant', () => {
  const student = navItemsFor(SIDE_NAV_ITEMS, 'student').map((i) => i.to);
  assert.ok(student.includes('/demarches'));
  assert.ok(!student.includes('/account/leave-requests'));
});

test('E-M9 : l’enseignant a ses modules et ses heures au menu (P7)', () => {
  const instructor = navItemsFor(SIDE_NAV_ITEMS, 'instructor').map((i) => i.to);
  assert.ok(instructor.includes('/modules'));
  assert.ok(instructor.includes('/hours'));
});

test('P23 : une page atteinte par « Mes démarches » allume « Mes démarches », et elle seule', () => {
  const lit = (path, profile) => navItemsFor(SIDE_NAV_ITEMS, profile)
    .filter((i) => isNavActive(i, { path, meta: matchRoute(path)?.meta || {} }))
    .map((i) => i.label);
  for (const path of ['/demarches', '/account/leave-requests', '/demarches/reorientation',
    '/demarches/retour-conge', '/demarches/demission', '/demarches/abandon', '/demarches/discipline']) {
    assert.deepEqual(lit(path, 'student'), ['Mes démarches'], path);
  }
  assert.deepEqual(lit('/account', 'student'), ['Mon compte']);
  assert.deepEqual(lit('/modules/GL-S3-ALGO2/submit', 'instructor'), ['Mes modules']);
  // E-M10 (PC1C) : la page du module allume « Mes modules » ; le planning d'un collègue ouvert depuis elle, « Planning ».
  assert.deepEqual(lit('/modules/GL-S3-ALGO2', 'instructor'), ['Mes modules']);
  assert.deepEqual(lit('/planning/search?enseignant=ENS-00002', 'instructor'), ['Planning']);
  assert.deepEqual(lit('/planning/search', 'instructor'), ['Planning']);
  assert.deepEqual(lit('/', 'student'), ['Accueil']);
});

test('P16 : aucun libellé anglais au menu ni au titre des routes', () => {
  const ANGLAIS = /\b(Leaves|attendance|sync|Email|KPI)\b/;
  for (const item of [...SIDE_NAV_ITEMS, ...BOTTOM_NAV_ITEMS]) {
    assert.ok(!ANGLAIS.test(item.label), `menu : « ${item.label} »`);
  }
  for (const r of routes) {
    if (r.meta?.label) assert.ok(!ANGLAIS.test(r.meta.label), `route ${r.path} : « ${r.meta.label} »`);
  }
});

// DEC-366 (E-M11, X8) : l'étudiant à accès réduit — profil de navigation `dossier`. Son menu et la garde du routeur
// se réduisent aux six entrées de DEC-366 ; la page Congé et la réorientation (lectures fermées au MINIMAL, DEC-333)
// et toute page de participation lui restent refusées.
test('DEC-366 : le profil « dossier » ne voit et n’ouvre que l’espace réduit', () => {
  const menu = navItemsFor(SIDE_NAV_ITEMS, 'dossier').map((i) => i.to).sort();
  assert.deepEqual(menu, ['/', '/account', '/demarches', '/documents', '/notifications', '/partage', '/support']); // S2 — MANDAT-42 (E-42-4) : /partage
  const barre = navItemsFor(BOTTOM_NAV_ITEMS, 'dossier').map((i) => i.to);
  assert.ok(barre.length <= BOTTOM_NAV_MAX, `barre basse : ${barre.length} entrées`);
  const admises = routes.filter((r) => !r.redirect && routeAdmits(r, 'dossier')).map((r) => r.path).sort();
  assert.deepEqual(admises, ['/', '/account', '/account/password', '/account/preferences', '/demarches',
    '/demarches/abandon', '/demarches/demission', '/demarches/discipline', '/demarches/retour-conge', '/documents',
    '/notifications', '/partage', '/support', '/support/:id'].sort());
  for (const p of ['/account/leave-requests', '/demarches/reorientation', '/planning', '/results', '/evals', '/internship']) {
    assert.ok(!routeAdmits(findStaticRoute(p), 'dossier'), `${p} doit rester fermé au profil « dossier »`);
  }
});

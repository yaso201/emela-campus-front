// L4I (MANDAT-24) · E1 — un refus de la garde se dit, à l'adresse tapée ; jamais un renvoi muet à l'accueil.
// D-ESPACE-REFUS-ROUTE-01. Le contrat lit la table (`routes.js`) et la garde (`index.js`), puis joue le vrai `vue-router`
// de l'espace (createMemoryHistory) sur la vraie table, composants remplacés par un factice :
//   - pour chaque route gardée et chaque profil qu'elle refuse, une phrase non vide, qui nomme les profils admis une
//     fois chacun ; le profil `dossier` reçoit la phrase de l'accès réduit, jamais « réservée aux étudiants » ;
//   - un profil illisible ne reçoit AUCUNE phrase de refus ;
//   - un refus mène à la page du refus sous l'adresse tapée (requête, ancre, segment encodé compris) ;
//   - une adresse inconnue y mène aussi (Q-24-6), une route admise passe.
// Sur main (ddf71fd) : rouge — les exports n'existent pas, et la garde fait `next('/')`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRouter, createMemoryHistory } from 'vue-router';
import * as table from '../src/router/routes.js';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (chemin) => readFileSync(resolve(racine, chemin), 'utf8');

const { PROFILES, routes, routeAdmits, matchRoute } = table;
const GARDEES = routes.filter((r) => r.meta?.requiresProfile);
const etat = (profile) => ({ status: 'loaded', profile });

test('E1 : la garde ne renvoie plus à l\'accueil ; elle mène à la page du refus', () => {
  const garde = lire('src/router/index.js');
  assert.ok(!/next\(\s*['"]\/['"]\s*\)/.test(garde), 'la garde renvoie encore à l\'accueil (`next(\'/\')`)');
  assert.match(garde, /next\(\s*refusalTarget\(\s*to\s*\)\s*\)/, 'la garde ne mène pas à `refusalTarget(to)`');
  assert.match(garde, /refusalRoute\(/, 'index.js n\'ajoute pas la route du refus');
  assert.equal(typeof table.refusalTarget, 'function', 'routes.js n\'exporte pas refusalTarget');
  assert.equal(typeof table.routeRefusal, 'function', 'routes.js n\'exporte pas routeRefusal');
  assert.ok(!routes.some((r) => r.name === table.REFUSAL_ROUTE), 'la route du refus est hors de la table (menus, matchRoute)');
});

test('E1 : chaque refus a sa phrase, qui nomme les profils admis une fois chacun', () => {
  const { routeRefusal, PROFILE_LABELS } = table;
  let cas = 0;
  for (const route of GARDEES) {
    for (const profile of PROFILES) {
      if (routeAdmits(route, profile)) continue;
      const r = routeRefusal(route, etat(profile));
      cas += 1;
      assert.ok(['refused', 'reduced'].includes(r.kind), `${route.path} · ${profile} : cas ${r.kind}`);
      assert.ok(r.sentence && r.sentence.trim().length > 20, `${route.path} · ${profile} : phrase vide`);
      if (r.kind === 'refused') {
        assert.ok(r.sentence.includes(`(${PROFILE_LABELS[profile]})`), `${route.path} · ${profile} : le compte n'est pas nommé`);
        for (const mot of ['étudiants', 'enseignants', 'direction', 'candidats', 'utilisateurs', 'personnel']) {
          const n = r.sentence.split(mot).length - 1;
          assert.ok(n <= 1, `${route.path} · ${profile} : « ${mot} » ${n} fois — ${r.sentence}`);
        }
      }
    }
  }
  assert.ok(cas > 100, `trop peu de cas joués (${cas})`);
});

test('E1 : le profil « dossier » reçoit l\'accès réduit, jamais « réservée aux étudiants »', () => {
  const { routeRefusal, ROUTE_REFUSAL_SENTENCES } = table;
  let reduits = 0;
  for (const route of GARDEES) {
    if (routeAdmits(route, 'dossier')) continue;
    const r = routeRefusal(route, etat('dossier'));
    assert.ok(!/réservée aux étudiants/.test(r.sentence), `${route.path} : ${r.sentence}`);
    if (route.meta.requiresProfile.includes('student')) {
      reduits += 1;
      assert.equal(r.kind, 'reduced', route.path);
      assert.equal(r.sentence, ROUTE_REFUSAL_SENTENCES.reduced);
    }
  }
  assert.equal(reduits, 18, 'les dix-huit routes ouvertes aux étudiants et fermées au profil « dossier » (DEC-366)');
});

test('E1 : un profil illisible n\'est jamais un refus', () => {
  const { routeRefusal } = table;
  for (const route of GARDEES) {
    const r = routeRefusal(route, { status: 'error', profile: null });
    assert.equal(r.kind, 'unreadable', route.path);
    assert.ok(!/réservée|pas accès|n’est pas ouverte|n'est pas ouverte/.test(r.sentence), `${route.path} : ${r.sentence}`);
  }
  assert.equal(routeRefusal(matchRoute('/results'), { status: 'loading', profile: null }).kind, 'loading');
  assert.equal(routeRefusal(null, { status: 'error', profile: null }).kind, 'unknown', 'une adresse inconnue reste inconnue');
});

// Le vrai routeur sur la vraie table, la garde de profil d'index.js reproduite (`routeAdmits` → `refusalTarget`).
function routeur(profile) {
  const C = { render: () => null };
  const avecFactice = routes.map((r) => (r.component ? { ...r, component: C } : r));
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...avecFactice, table.refusalRoute(C)],
  });
  router.beforeEach((to) => {
    if (!to.meta?.requiresProfile) return true;
    return routeAdmits(to, profile) ? true : table.refusalTarget(to);
  });
  return router;
}

async function aller(router, adresse) {
  await router.push(adresse);
  const r = router.currentRoute.value;
  return { name: r.name, fullPath: r.fullPath, path: r.path };
}

test('E1 : avec le vrai vue-router, le refus garde l\'adresse tapée — requête, ancre, segment encodé', async () => {
  const avertissements = [];
  const warn = console.warn;
  console.warn = (...a) => { avertissements.push(a.join(' ')); };
  try {
    const enseignant = routeur('instructor');
    await enseignant.push('/');
    assert.deepEqual(await aller(enseignant, '/results?x=1#h'), { name: table.REFUSAL_ROUTE, fullPath: '/results?x=1#h', path: '/results' });
    assert.equal((await aller(enseignant, '/modules/M1/submit')).name, 'grade-submission', 'une route admise passe');

    const etudiant = routeur('student');
    await etudiant.push('/');
    const encode = await aller(etudiant, '/students/ETU%201');
    assert.equal(encode.name, table.REFUSAL_ROUTE);
    assert.equal(encode.path, '/students/ETU%201', 'le segment encodé n\'est pas réencodé');
    assert.equal(matchRoute(encode.path)?.path, '/students/:id', 'la page retrouve la route demandée');

    const candidat = routeur('candidate');
    await candidat.push('/');
    assert.equal((await aller(candidat, '/attendance-kpis')).name, table.REFUSAL_ROUTE, 'Q-24-10 : les présences aussi');
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(avertissements.filter((a) => /pathMatch|No match|invalid/i.test(a)), []);
});

test('E1 (Q-24-6) : une adresse inconnue mène à la page qui le dit, sous l\'adresse tapée', async () => {
  const router = routeur('student');
  await router.push('/');
  const inconnue = await aller(router, '/nulle/part?x=1');
  assert.deepEqual(inconnue, { name: table.REFUSAL_ROUTE, fullPath: '/nulle/part?x=1', path: '/nulle/part' });
  assert.equal(matchRoute(inconnue.path), null);
  assert.equal(table.routeRefusal(null, etat('student')).kind, 'unknown');
  assert.ok(routes.some((r) => r.redirect), 'l\'attrape-tout de la table reste une redirection');
  assert.equal((await aller(router, '/')).name, 'cockpit');
});

test('E1 : la page du refus a un titre de niveau 1, pas de <main>, un retour et « Réessayer » de 44 px', () => {
  const page = lire('src/router/RouteRefusee.vue');
  assert.match(page, /<h1\b/);
  assert.ok(!/<main\b/.test(page), 'la coquille porte déjà le <main>');
  assert.match(page, /Retour à l’accueil/);
  assert.match(page, /Réessayer/);
  assert.equal((page.match(/min-h-\[44px\]/g) || []).length, 2, 'le bouton et le lien font 44 px');
  assert.match(page, /routeRefusal\(/, 'la page lit la phrase de routes.js');
});

// ── Constats de l'audit G4 (17/12) ──────────────────────────────────────

test('G4 (D4) : au-delà de deux publics, ou « aux utilisateurs », la phrase ne liste plus : elle nomme le compte', () => {
  const { routeRefusal, PROFILE_LABELS } = table;
  let longues = 0;
  for (const route of GARDEES) {
    for (const profile of table.PROFILES) {
      if (routeAdmits(route, profile)) continue;
      const r = routeRefusal(route, etat(profile));
      if (r.kind !== 'refused') continue;
      assert.ok(!/aux utilisateurs/.test(r.sentence), `${route.path} · ${profile} : « aux utilisateurs » — ${r.sentence}`);
      assert.ok((r.sentence.match(/, /g) || []).length === 0, `${route.path} · ${profile} : une liste — ${r.sentence}`);
      if (/n’est pas ouverte à votre compte/.test(r.sentence)) {
        longues += 1;
        assert.equal(r.sentence, `Cette page n’est pas ouverte à votre compte (${PROFILE_LABELS[profile]}).`);
      }
    }
  }
  assert.ok(longues > 0, 'aucun cas à plus de deux publics joué');
  const candidat = routeRefusal(matchRoute('/attendance-kpis'), etat('candidate'));
  assert.equal(candidat.sentence, 'Cette page n’est pas ouverte à votre compte (Candidat).');
});

test('G4 (B3) : la page retrouve la route quelle que soit la casse, comme vue-router', () => {
  assert.equal(matchRoute('/Results')?.path, '/results');
  assert.equal(matchRoute('/INSIGHTS')?.path, matchRoute('/insights')?.path);
  assert.equal(matchRoute('/students/ETU%201')?.path, '/students/:id', 'les paramètres gardent leur casse');
});

test('G4 (A3, A1, D3) : la page s\'annonce, garde le focus en réessayant, et ne montre le refus qu\'au refus', () => {
  const page = lire('src/router/RouteRefusee.vue');
  const gabarit = page.slice(page.indexOf('<template>'));
  assert.match(gabarit, /<h1\b[^>]*tabindex="-1"/, 'le titre ne reçoit pas le focus');
  assert.match(page, /onMounted\([^)]*\)/, 'le focus n\'est pas posé au montage');
  assert.match(gabarit, /<p\b[^>]*role="status"/, 'la phrase n\'est pas une région annoncée permanente');
  assert.ok(!/:role="refusal\.kind === 'loading'/.test(gabarit), 'la région n\'existe que pendant la lecture');
  assert.match(page, /page non accessible/, 'le titre d\'un refus nomme la page comme ouverte');
  assert.ok(!/:disabled="retrying"/.test(gabarit), '« Réessayer » se désactive et renvoie le focus au corps');
  assert.match(gabarit, /:aria-disabled="retrying/);
  assert.match(gabarit, /<ShieldX v-else-if="refusal\.kind === 'refused' \|\| refusal\.kind === 'reduced'"/,
    'le bouclier barré s\'affiche pendant la lecture du profil');
});

// Revue des commits d'après l'audit (17/12) : la vue du routeur de la coquille n'a pas de clé (`AppShell.vue`, hors du
// bloc). D'une adresse refusée ou inconnue à une autre (précédent, suivant), la page est réutilisée : le focus posé au
// seul montage ne revient pas, et rien ne s'annonce. Rouge sur `5265d48`.
test('Revue (A3) : d\'une adresse refusée à une autre, le titre reprend le focus', () => {
  const page = lire('src/router/RouteRefusee.vue').replace(/^\s*\/\/.*$/gm, '');
  assert.match(page, /watch\(\s*\(\)\s*=>\s*route\.fullPath\s*,[^;]*titre\.value\?\.focus\(\)/,
    'le focus n\'est posé qu\'au montage : une page réutilisée ne s\'annonce pas');
});

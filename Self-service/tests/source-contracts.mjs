// tests/source-contracts.mjs
// Contrats STATIQUES du source front (garde-fous).
// F1 (02/07/2026) : migrés depuis la suite BACK portal_app (option A) — ces
// contrats portent sur le SOURCE FRONT et vivent désormais avec le front.
//   - ex test_planning_fixes.py::TestPlanningFrontendContracts (2)
//   - ex test_routing_architecture.py::test_change_password_success_stays_in_spa_no_hard_redirect (1)
// Toolchain front native : node:test (aucune dépendance ajoutée).
//   Exécution : `npm run test:contracts`  (ou `node --test tests/source-contracts.mjs`)
//
// NB contrat partagé : `payload?.sessions` (PlanningPage) décrit la FORME de la
// réponse API back ; la moitié BACK de ce contrat reste testée côté back
// (portal_app/tests/test_planning_fixes.py — API planning). Ici on ne vérifie
// que la CONSOMMATION côté front.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');

test('planning utils : dates calendrier locales, pas de toISOString UTC', () => {
  const source = src('utils/planning.js');
  assert.ok(source.includes('function toLocalIsoDate'), 'toLocalIsoDate manquant');
  assert.ok(!source.includes('.toISOString('), '.toISOString( interdit pour les dates calendrier');
});

test('PlanningPage : normalise les sessions avant rendu (forme payload.sessions)', () => {
  const source = src('pages/PlanningPage.vue');
  assert.ok(source.includes('normalizePlanningSession'), 'normalizePlanningSession manquant');
  assert.ok(source.includes('planning.data?.payload?.sessions'), 'lecture payload.sessions manquante');
});

test('ChangePasswordPage : succès reste dans la SPA (router.push, pas de hard-redirect)', () => {
  const source = src('pages/ChangePasswordPage.vue');
  // Pas de hard-redirect
  assert.ok(!source.includes("window.location.href = '/emela/login'"), 'hard-redirect login interdit');
  assert.ok(!source.includes("window.location.href = '/app-emela/'"), 'hard-redirect accueil interdit');
  // Navigation via Vue Router
  assert.ok(source.includes("router.push({ name: 'cockpit' })"), 'router.push(cockpit) manquant');
  // Message de succès sans auto-redirect
  assert.ok(source.includes('Mot de passe modifié'), 'message succès manquant');
  assert.ok(source.includes('Retourner'), 'lien retour manquant');
  // Blocage nouveau == ancien
  assert.ok(source.includes('isSameAsOld'), 'garde isSameAsOld manquant');
});

// MANDAT-14 (lot 6) : la tuile d'une page SERVEUR de l'espace (`/app-emela/attendance-scan`) est un lien ordinaire ;
// en router-link, elle menait à `/app-emela/app-emela/…` (la tuile « Scanner pour émarger » ne menait nulle part).
test('ServiceTile : une page serveur de l’espace s’ouvre par un lien ordinaire, jamais par le routeur', () => {
  const source = src('components/ui/ServiceTile.vue');
  const decl = source.split('\n').find((l) => l.includes('const isServerPage = computed(')) || '';
  assert.ok(decl.includes("startsWith('/app-emela/')"), 'isServerPage manquant');
  assert.ok(source.includes('!isServerPage.value'), 'une page serveur ne doit pas passer par router-link');
  assert.ok(/v-else-if="isServerPage"\s*:href="url"/.test(source), 'le lien ordinaire de la page serveur manque');
});

// MANDAT-16 (D-FRONT-POLITIQUE-ESPACE-REDUIT-01) : à l'accès réduit, le type du statut et les démarches ouvertes sont
// RENDUS par le serveur (`status_kind`, `open_procedures` de la facette `dossier`). Les deux écrans n'écrivent aucun
// code de statut académique : ni « COA », ni la liste des sorties.
const CODE_DE_STATUT = /['"`](ACT|COA|EXC|DEM|DIP|RED|PCO|REO|SUS)['"`]/;
test('Espace réduit : « Mes démarches » suit les démarches rendues par le serveur, sans statut écrit', () => {
  const source = src('pages/DemarchesPage.vue');
  assert.ok(!CODE_DE_STATUT.test(source), `code de statut écrit dans DemarchesPage : ${source.match(CODE_DE_STATUT)?.[0]}`);
  assert.ok(!source.includes('academic_status'), 'DemarchesPage ne lit pas le statut : il lit open_procedures');
  assert.ok(source.includes('profile.dossier?.open_procedures'), 'la lecture de open_procedures manque');
});
test('Espace réduit : l’accueil lit le type du statut et les démarches du serveur, sans liste de statuts', () => {
  const source = src('components/blocks/DossierAccueil.vue');
  assert.ok(!CODE_DE_STATUT.test(source), `code de statut écrit dans DossierAccueil : ${source.match(CODE_DE_STATUT)?.[0]}`);
  assert.ok(!source.includes('SORTIES'), 'la liste des sorties est rendue par le serveur (status_kind)');
  for (const kind of ['conge', 'sortie', 'suspension']) {
    assert.ok(source.includes(`status_kind === '${kind}'`), `le type « ${kind} » doit se lire dans status_kind`);
  }
  assert.ok(source.includes('f.value.open_procedures'), 'l’entrée « Mes démarches » doit dire les démarches rendues');
});

// MANDAT-16 (X11, D-LIBELLES-STATUT-ESPACE-01) : « Mon parcours » montre le libellé RENDU par sa lecture
// (`academic_status_label`, description du champ) ; le composant ne garde aucune table de libellés de statut.
test('Mon parcours : le libellé du statut vient du serveur, aucune table de libellés dans le composant', () => {
  const source = src('components/blocks/AcademicContextBlock.vue');
  assert.ok(source.includes('academic_status_label'), 'la lecture de academic_status_label manque');
  assert.ok(!/STATUS_LABELS/.test(source), 'table de libellés de statut dans le composant');
  for (const libelle of ['Actif', 'Suspendu', 'Exclu', 'Démissionn', 'Diplômé', 'Congé académique', 'Redoublant',
    'Passage conditionnel', 'Réorienté']) {
    assert.ok(!new RegExp(`['"\`]${libelle}`).test(source), `libellé de statut écrit dans le composant : ${libelle}`);
  }
  assert.ok(!/\bSUS\b/.test(source), 'SUS n’est plus un statut (DEC-334)');
});

// MANDAT-16 (D-ACCUEIL-EMPLOYE-CONGES-01, M02 §35) : quand le serveur dit les congés non lisibles ici
// (`available: false`), le bloc montre SA phrase — ni erreur, ni solde, ni lien de demande ; la phrase n'est pas écrite
// dans le composant.
test('Mes congés : à MES-1, la phrase du serveur à la place des congés, sans erreur ni lien', () => {
  const source = src('components/blocks/LeaveBlock.vue');
  assert.ok(source.includes('leaveData.data?.available === false'), 'le bloc ne lit pas available');
  const branche = source.split('v-else-if="indisponible"')[1]?.split('</div>')[0] || '';
  assert.ok(branche.includes('leaveData.data.message'), 'la branche « indisponible » ne montre pas la phrase du serveur');
  assert.ok(!/href|BlockError|Demander/.test(branche), 'la branche « indisponible » ne doit offrir ni lien ni erreur');
  assert.ok(!/ressources humaines/i.test(source), 'la phrase est rendue par le serveur, pas écrite dans le composant');
});

// MANDAT-16 (E-E2 ; D-STATS-MODULE-PERIMETRE-01, D-STATS-MODULE-ETAT-VIDE-01 ; E-3.15) : le contrat de la page que le
// plan validé promettait. Sans note pour la période, la page dit « Aucune note pour cette période » et ne montre aucun
// chiffre : la branche de l'état vide vient avant celle des chiffres, et « 100 − taux » ne vit que dans celle-ci.
// Le nombre d'étudiants évalués s'accorde (« 1 étudiant évalué »).
test('Statistiques du module : l’état vide sans chiffres, « 100 − taux » sous garde, l’accord suit le nombre', () => {
  const source = src('pages/StatistiquesPage.vue');
  const vide = source.indexOf('v-else-if="stats && stats.empty"');
  const chiffres = source.indexOf('v-else-if="stats"');
  assert.ok(vide >= 0, 'branche de l’état vide (stats.empty) manquante');
  assert.ok(chiffres > vide, 'la branche des chiffres doit suivre celle de l’état vide');
  assert.ok(source.slice(vide, chiffres).includes('Aucune note pour cette période'), 'phrase de l’état vide manquante');
  const nonValide = source.indexOf('100 - (stats.pass_rate');
  assert.ok(nonValide === -1 || nonValide > chiffres, '« 100 − taux » hors de la branche des chiffres : sans garde');
  assert.ok(!/student_count \}\}\s*étudiants évalués/.test(source), 'accord figé « étudiants évalués »');
});

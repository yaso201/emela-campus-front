// L4I (MANDAT-24) · Q-24-16, X2 de VERDICT-MANDAT-24-PC2 : l'amorce muette de l'espace
// (D-ESPACE-AMORCE-PROFIL-ILLISIBLE-01).
//
// Avant : la coquille (`AppShell.vue`) n'avait que deux états, `authenticated` (profil lu) et `bootstrap`. Un profil
// illisible gardait l'amorce « Chargement de votre espace... » pour toujours : ni phrase, ni « Réessayer ». La branche
// « profil illisible » de la page du refus (E1) n'était jamais rendue (constaté par clic le 17/12, capture `l4i-02`).
// Après : un troisième état, `illisible`. La coquille rend la page du refus, qui le dit et propose « Réessayer » ; une
// relecture garde cette page, jamais l'amorce, et le bouton reste visible (il dit « Nouvelle tentative… »).
// La coquille garde ses deux `router-view` (`shell-contracts.mjs`) : la page du refus est rendue sans eux, car la page
// demandée ne s'ouvre pas sans profil, même une page que la garde n'exige pas (`/`, `/support`, `/account`).
//   Exécution : `node --test tests/l4i-coquille.mjs`. Rouge sur `d43ba41`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (rel) => readFileSync(resolve(racine, 'src', rel), 'utf8');
const sansCommentaires = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
const gabarit = (s) => sansCommentaires((s.match(/<template>[\s\S]*<\/template>/) || [''])[0]);
const script = (s) => sansCommentaires((s.match(/<script setup>[\s\S]*?<\/script>/) || [''])[0]);
// Importé dans chaque cas : sur `main`, le module manque, et chaque cas le dit.
const coquille = () => import(pathToFileURL(resolve(racine, 'src/utils/coquille.js')).href);

test('Q-24-16 : la coquille a trois états — un profil illisible n’est plus une amorce', async () => {
  const { etatCoquille } = await coquille();
  assert.equal(etatCoquille('loaded', false), 'authenticated');
  assert.equal(etatCoquille('error', false), 'illisible', 'un profil illisible garde l’amorce muette');
  assert.equal(etatCoquille('idle', false), 'bootstrap');
  assert.equal(etatCoquille('loading', false), 'bootstrap', 'la première lecture garde l’amorce');
  assert.equal(etatCoquille('guest', false), 'bootstrap', 'un invité reste à l’amorce : la coquille le renvoie à la connexion');
});

test('Q-24-16 : une relecture après un échec garde la page du refus, jamais l’amorce', async () => {
  const { etatCoquille, profilIllisible } = await coquille();
  const suite = ['idle', 'loading', 'error', 'loading', 'error', 'loading', 'loaded', 'loading'];
  let illisible = false;
  const etats = suite.map((s) => {
    illisible = profilIllisible(s, illisible);
    return etatCoquille(s, illisible);
  });
  assert.deepEqual(etats, ['bootstrap', 'bootstrap', 'illisible', 'illisible', 'illisible', 'illisible', 'authenticated', 'bootstrap']);
});

test('Q-24-16 : pendant la relecture, la page du refus garde « profil illisible » et son « Réessayer »', async () => {
  const { statutLu } = await coquille();
  const { matchRoute, routeRefusal } = await import(pathToFileURL(resolve(racine, 'src/router/routes.js')).href);
  const accueil = matchRoute('/');
  assert.equal(routeRefusal(accueil, { status: statutLu('loading', true) }).kind, 'unreadable',
    'la relecture repasse à « Lecture de votre profil… » : le bouton disparaît, le focus tombe au corps de la page');
  assert.equal(routeRefusal(accueil, { status: statutLu('loading', false) }).kind, 'loading', 'la première lecture ne change pas');
  assert.equal(statutLu('error', true), 'error');
  assert.equal(statutLu('loaded', true), 'loaded');
});

test('Q-24-16 : AppShell rend la page du refus dans son main, sans menu, et garde ses deux router-view', () => {
  const s = lire('components/layout/AppShell.vue');
  const js = script(s);
  const g = gabarit(s);
  assert.match(js, /etatCoquille\(\s*profile\.status\s*,/, 'l’état de la coquille ne passe pas par etatCoquille');
  assert.match(js, /watch\(\s*\(\)\s*=>\s*profile\.status\s*,[^;]*profilIllisible\(/, 'l’échec n’est pas gardé pendant la relecture');
  assert.doesNotMatch(js, /if \(profile\.status === 'loaded'\) return 'authenticated';\s*return 'bootstrap';/,
    'la coquille a encore deux états');
  const bloc = /<main v-else-if="shellState === 'illisible'" id="main-content"[^>]*>([\s\S]*?)<\/main>/.exec(g);
  assert.ok(bloc, 'aucun main pour le profil illisible');
  assert.match(bloc[1], /<RouteRefusee\s*\/>/, 'le profil illisible ne rend pas la page du refus');
  assert.doesNotMatch(bloc[1], /<SideNav|<TopBar|<BottomNav|<router-view/, 'les menus suivent le profil : aucun sans lui');
  assert.ok(g.indexOf('shellState === \'bootstrap\'') < g.indexOf('shellState === \'illisible\''));
  assert.equal((g.match(/<router-view\b/g) || []).length, 2, 'un router-view par mise en page (shell-contracts)');
  assert.match(g, /<OnboardingModal\s+:is-open="showOnboarding && shellState === 'authenticated'"/,
    'la fenêtre d’accueil couvre la page du profil illisible');
});

test('Q-24-16 : la page du refus lit le statut par statutLu', () => {
  const js = script(lire('router/RouteRefusee.vue'));
  assert.match(js, /routeRefusal\(\s*requested\.value\s*,\s*\{\s*status:\s*statutLu\(\s*profile\.status\s*,/,
    'la page du refus lit le statut brut : la relecture ôte le « Réessayer »');
  assert.match(js, /watch\(\s*\(\)\s*=>\s*profile\.status\s*,[^;]*profilIllisible\(/);
});

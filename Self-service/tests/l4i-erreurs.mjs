// tests/l4i-erreurs.mjs — un refus du serveur se dit en UNE PHRASE française, hors présences aussi (MANDAT-24, E5).
//
// 1. `utils/refus.js` rend la MÊME phrase que le décodeur des présences (`components/attendance/api.js`, lu et non
//    modifié) sur une grille de réponses de Frappe ; deux écarts voulus : le 5xx générique, et la phrase qu'un appelant
//    donne pour un statut (le 401 de `update_password` : « Incorrect password », pas une session expirée).
// 2. L'échec du réseau, un corps non JSON (la page HTML d'un 502) : une phrase, jamais « Failed to fetch » ni du HTML.
// 3. Les quatorze appelants (les neuf de la fiche D-ESPACE-ERREURS-BRUTES-01, les cinq de X1) passent par ce décodage :
//    aucun accès à `_server_messages`, `exc` ou `exception`, aucun « HTTP n », aucun `fetch` nu.
//   Exécution : `node --test tests/l4i-*.mjs`

import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PHRASES, Refus, fetchWithRefusal, isRefusalPayload, readPayload, refusFromPayload, refusFromResponse,
  refusalSentence,
} from '../src/utils/refus.js';
import { refusalSentence as phraseDesPresences } from '../src/components/attendance/api.js';

const SRC = new URL('../src/', import.meta.url);
const source = (rel) => readFileSync(new URL(rel, SRC), 'utf8');

const serveur = (...messages) => JSON.stringify(messages.map((m) => JSON.stringify({ message: m })));
const TRACE = 'Traceback (most recent call last):\n  File "apps/frappe/frappe/app.py", line 95\nfrappe.exceptions.ValidationError';

// La grille : ce que Frappe rend vraiment (corps d'un `frappe.throw`, d'un refus de droit, d'une exception).
const GRILLE = [
  ['refus métier (417)', 417, { exc_type: 'ValidationError', _server_messages: serveur('Le groupe est clos : aucun ajout possible.') }],
  ['deux messages, dont un en double', 417, { _server_messages: serveur('Pièce manquante.', 'Pièce manquante.', 'Date passée.') }],
  ['message avec balises', 417, { _server_messages: serveur('La note <b>doit</b> être entre 0 et 20.<br>Corrigez-la.') }],
  ['message déjà décodé (liste)', 417, { _server_messages: ['Le dossier est déjà validé.'] }],
  ['trace dans les messages', 417, { _server_messages: serveur(TRACE), exc: TRACE }],
  ['trace seule', 417, { exc: TRACE, exception: 'frappe.exceptions.ValidationError: x' }],
  ['droit, anglais', 403, { exc_type: 'PermissionError', _server_messages: serveur('Not permitted') }],
  ['droit, français', 403, { exc_type: 'PermissionError', _server_messages: serveur('Cette demande n’est pas à vous.') }],
  ['droit, sans message', 403, { exc_type: 'PermissionError' }],
  ['introuvable (anglais, type)', 404, { exc_type: 'DoesNotExistError', _server_messages: serveur('Student EDU-STU-0001 not found') }],
  ['session', 401, { exc_type: 'AuthenticationError', message: 'Not logged in' }],
  ['trop de tentatives', 429, { _server_messages: serveur('Too many requests') }],
  ['document changé', 417, { exc_type: 'TimestampMismatchError', _server_messages: serveur('Document has been modified') }],
  ['sans corps (400)', 400, {}],
  ['sans corps (409)', 409, {}],
  ['sans corps (404)', 404, {}],
  ['_server_messages illisible', 417, { _server_messages: '[pas du json' }],
];

const TECHNIQUE_A_L_ECRAN = /Traceback|frappe\.exceptions|Exception|exc_type|\{|\}|HTTP|Failed|<\/?[a-z]/;

test('E5 : sur la grille de Frappe, le décodage commun rend la phrase des présences', () => {
  for (const [nom, status, payload] of GRILLE) {
    assert.equal(refusalSentence(status, payload), phraseDesPresences(status, payload), nom);
  }
});

test('E5 : jamais vide, jamais technique', () => {
  const cas = [...GRILLE, ['500 avec trace', 500, { exc: TRACE }], ['502 sans corps', 502, {}]];
  for (const [nom, status, payload] of cas) {
    const phrase = refusalSentence(status, payload);
    assert.ok(phrase && phrase.trim().length > 10, `${nom} : phrase vide`);
    assert.doesNotMatch(phrase, TECHNIQUE_A_L_ECRAN, `${nom} : « ${phrase} »`);
  }
});

test('E5 : le 5xx a une phrase générique, qui ne nomme pas les présences', () => {
  for (const status of [500, 502, 503, 504]) {
    assert.equal(refusalSentence(status, { exc: TRACE }), PHRASES[500]);
    assert.doesNotMatch(refusalSentence(status, {}), /présences/);
  }
  // Une phrase française du serveur reste la sienne, même en 5xx (comme aux présences).
  const p = { _server_messages: serveur('La base est en maintenance jusqu’à 14 h.') };
  assert.equal(refusalSentence(500, p), 'La base est en maintenance jusqu’à 14 h.');
  assert.equal(refusalSentence(500, p), phraseDesPresences(500, p));
});

test('E5 : un appelant donne sa phrase pour un statut — le 401 du mot de passe actuel n’est pas une session expirée', () => {
  const frappe = { message: 'Incorrect password', exc_type: 'AuthenticationError' };
  const phrase = refusalSentence(401, frappe, { 401: 'Le mot de passe actuel est incorrect.' });
  assert.equal(phrase, 'Le mot de passe actuel est incorrect.');
  assert.doesNotMatch(phrase, /session/i);
  assert.equal(refusalSentence(401, frappe), PHRASES[401], 'sans option, le 401 reste la session');
});

test('E5 : refusFromPayload et le classement de useFrappeCall (auth, forbidden, error)', () => {
  assert.ok(refusFromPayload(417, GRILLE[0][2]) instanceof Refus);
  assert.equal(refusFromPayload(401, {}).category, 'auth');
  assert.equal(refusFromPayload(403, {}).category, 'forbidden');
  assert.equal(refusFromPayload(500, {}).category, 'error');
  assert.equal(refusFromPayload(417, {}).status, 417);
  assert.ok(isRefusalPayload({ exc: TRACE }));
  assert.ok(isRefusalPayload({ exc_type: 'ValidationError' }));
  assert.ok(!isRefusalPayload({ message: { ok: 1 } }));
  assert.ok(!isRefusalPayload(null));
});

test('E5 : un corps non JSON (la page HTML d’un 502) ne s’affiche jamais', async () => {
  const html = new Response('<html><body><h1>502 Bad Gateway</h1></body></html>', { status: 502 });
  const err = await refusFromResponse(html);
  assert.equal(err.message, PHRASES[500]);
  assert.equal(err.status, 502);
  assert.deepEqual(await readPayload(new Response('pas du json', { status: 500 })), {});
  assert.deepEqual(await readPayload(new Response(null, { status: 204 })), {});
  // Audit G4 (B4) : un 2xx illisible (la page d'un portail captif, d'un mandataire) n'est jamais un succès — sur
  // `ddf71fd`, `response.json()` levait ; `{}` ferait afficher un succès que le serveur n'a pas confirmé.
  for (const corps of ['<html><body>Connexion au réseau Wi-Fi</body></html>', '']) {
    await assert.rejects(readPayload(new Response(corps, { status: 200 })), (e) => {
      assert.equal(e.message, PHRASES.illisible);
      assert.equal(e.status, 200);
      return true;
    }, `un 200 au corps « ${corps.slice(0, 20)} » passe pour un succès`);
  }
  const refus = await refusFromResponse(new Response(JSON.stringify(GRILLE[6][2]), { status: 403 }));
  assert.equal(refus.message, PHRASES[403]);
  assert.equal(refus.category, 'forbidden');
});

const fetchOrigine = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOrigine; });

test('E5 : l’échec du réseau devient la phrase du réseau, quel que soit le texte du navigateur', async () => {
  for (const texte of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']) {
    globalThis.fetch = async () => { throw new TypeError(texte); };
    await assert.rejects(fetchWithRefusal('/api/method/x', {}), (e) => {
      assert.ok(e instanceof Refus);
      assert.equal(e.message, PHRASES.reseau);
      assert.equal(e.category, 'network');
      return true;
    });
  }
  globalThis.fetch = async () => new Response('{}', { status: 200 });
  assert.equal((await fetchWithRefusal('/api/method/x', {})).status, 200, 'une réponse passe telle quelle');
});

// ── Les appelants ──────────────────────────────────────────────────────────────────────────────────────────────────
const FICHE = [
  'composables/useFrappeCall.js',
  'composables/useCockpitBlock.js',
  'pages/NotificationsPage.vue',
  'composables/useEvals.js',
  'composables/useInternship.js',
  'composables/useMandatoryDocuments.js',
  'components/blocks/RecentRequestsBlock.vue',
  'pages/ChangePasswordPage.vue',
  'components/ui/GradeModificationModal.vue',
];
// X1 (VERDICT-MANDAT-24-PC1, Q-24-3) : même défaut, même geste.
const X1 = [
  'composables/useDemarche.js',
  'composables/useSupportApi.js',
  'pages/AcademicLeaveRequestsPage.vue',
  'pages/InternshipPage.vue',
  'pages/GradeSubmissionPage.vue',
];
// Repris de tests/l4f-refus.mjs:48 : l'accès au corps brut d'une exception de Frappe.
const ACCES_BRUT = /(?:\?\.|\.)\s*(?:_server_messages|exc|exception)\b/;

test('E5 : les quatorze appelants passent par le décodage commun', () => {
  for (const rel of [...FICHE, ...X1]) {
    const src = source(rel);
    assert.doesNotMatch(src, ACCES_BRUT, `${rel} lit _server_messages, exc ou exception`);
    assert.doesNotMatch(src, /`HTTP \$\{/, `${rel} fabrique un message « HTTP n »`);
    assert.match(src, /from '@\/utils\/refus(?:\.js)?'/, `${rel} n'importe pas @/utils/refus.js`);
    assert.doesNotMatch(src, /(?<![A-Za-z])fetch\(/, `${rel} appelle fetch sans fetchWithRefusal`);
  }
});

test('E5 : ChangePasswordPage dit le mot de passe actuel faux, jamais « session expirée »', () => {
  const src = source('pages/ChangePasswordPage.vue');
  assert.match(src, /401: 'Le mot de passe actuel est incorrect\.'/);
});

test('E5 : NotificationsPage ne lit plus un corps par un JSON.parse non gardé', () => {
  assert.doesNotMatch(source('pages/NotificationsPage.vue'), /JSON\.parse\(/);
});

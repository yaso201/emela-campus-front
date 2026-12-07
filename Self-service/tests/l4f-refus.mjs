// tests/l4f-refus.mjs — un refus du serveur se dit en UNE PHRASE française (MANDAT-18, E4).
//
// 1. Chaque page de présences, et la page du PIN, passe par l'appelant unique (`components/attendance/api.js`) : aucun
//    `fetch` à elle, aucun accès à `_server_messages`, `exc` ou `exception` du corps rendu par Frappe.
// 2. `refusalSentence` décode les refus de Frappe (`_server_messages`, 401, 403, 417, 429, 5xx) : jamais vide, jamais
//    technique (ni trace, ni JSON), et la phrase du serveur quand il en donne une.
// 3. `callAttendanceApi` et `uploadPrivateFile` lèvent un `AttendanceRefusal` qui porte cette phrase.
//   Exécution : `node --test tests/l4f-*.mjs`

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  AttendanceRefusal, callAttendanceApi, refusalSentence, uploadPrivateFile,
} from '../src/components/attendance/api.js';

const PAGES_DIR = new URL('../src/pages/', import.meta.url);
const source = (name) => readFileSync(new URL(name, PAGES_DIR), 'utf8');

// La liste est écrite : une page de présences ajoutée doit être ajoutée ici, donc passer par ces contrats.
const PAGES_DE_PRESENCES = [
  'AttendanceAntifraudPage.vue',
  'AttendanceCompliancePage.vue',
  'AttendanceCorrectionsPage.vue',
  'AttendanceKpiPage.vue',
  'AttendanceLeavesPage.vue',
  'AttendanceObservabilityPage.vue',
  'AttendancePaperPage.vue',
  'AttendancePdfPage.vue',
  'AttendanceSyncAnomaliesPage.vue',
  'AttendanceThresholdsPage.vue',
  'TeacherPinForm.vue',
];

/** Un message Frappe tel que `frappe.throw` le range : une liste JSON de messages eux-mêmes en JSON. */
function serverMessages(...messages) {
  return JSON.stringify(messages.map((message) => JSON.stringify({ message, indicator: 'red' })));
}

const TECHNIQUE = /Traceback|frappe\.exceptions|_server_messages|"exc|\{|\[|HTTP \d/;

test('les pages de présences sont celles que ces contrats couvrent', () => {
  const surDisque = readdirSync(PAGES_DIR).filter((f) => /^Attendance.*\.vue$/.test(f)).concat('TeacherPinForm.vue');
  assert.deepEqual(surDisque.sort(), [...PAGES_DE_PRESENCES].sort());
});

test('chaque page de présences passe par l’appelant unique, sans lire le corps brut du serveur', () => {
  const ACCES_BRUT = /(?:\?\.|\.)\s*(?:_server_messages|exc|exception)\b/;
  for (const page of PAGES_DE_PRESENCES) {
    const src = source(page);
    assert.match(src, /from '@\/components\/attendance\/api\.js'/, `${page} n’importe pas l’appelant unique`);
    assert.doesNotMatch(src, /\bfetch\s*\(/, `${page} appelle le serveur sans l’appelant unique`);
    assert.doesNotMatch(src, ACCES_BRUT, `${page} lit _server_messages, exc ou exception`);
    assert.doesNotMatch(src, /`HTTP \$\{/, `${page} affiche un statut HTTP brut`);
  }
});

test('refusalSentence : la phrase du serveur, débarrassée de ses balises', () => {
  const payload = { _server_messages: serverMessages('Le <b>motif</b> est obligatoire.&nbsp;') };
  assert.equal(refusalSentence(417, payload), 'Le motif est obligatoire.');
  assert.equal(refusalSentence(403, { _server_messages: serverMessages('Votre compte n&#39;a aucun de ces rôles.') }),
    'Votre compte n’a aucun de ces rôles.');
});

test('refusalSentence : un message répété ne se dit qu’une fois ; plusieurs messages se suivent', () => {
  assert.equal(refusalSentence(417, { _server_messages: serverMessages('Séance close.', 'Séance close.') }), 'Séance close.');
  assert.equal(refusalSentence(417, { _server_messages: serverMessages('Un.', 'Deux.') }), 'Un. Deux.');
});

test('refusalSentence : 429 et 401 disent NOTRE phrase, même si le serveur en donne une (en anglais)', () => {
  const anglais = { _server_messages: serverMessages('Too Many Requests'), exc_type: 'TooManyRequestsError' };
  assert.match(refusalSentence(429, anglais), /^Trop de tentatives/);
  assert.match(refusalSentence(401, { _server_messages: serverMessages('Not permitted') }), /^Votre session a expiré/);
});

test('refusalSentence : une trace technique n’est jamais montrée', () => {
  const trace = {
    exc: '["Traceback (most recent call last):\\n  File \\"apps/frappe\\"..."]',
    _server_messages: serverMessages('Traceback (most recent call last): File "x.py"'),
  };
  assert.match(refusalSentence(500, trace), /^Le service des présences est momentanément indisponible/);
  assert.match(refusalSentence(417, trace), /^Le serveur a refusé cette action/);
});

test('refusalSentence : sans phrase du serveur, une phrase par statut, jamais vide', () => {
  assert.match(refusalSentence(403, {}), /^Votre compte n’a pas le droit/);
  assert.match(refusalSentence(404, {}), /^Cette action n’existe pas/);
  assert.match(refusalSentence(502, {}), /^Le service des présences est momentanément indisponible/);
  // Un refus qui n'est pas un défaut de droit ne se dit pas « pas le droit ».
  for (const status of [400, 409, 413, 417]) assert.match(refusalSentence(status, {}), /^Le serveur a refusé/, `${status}`);
});

test('refusalSentence : un corps illisible ne passe jamais tel quel', () => {
  const corps = [
    undefined, null, {}, { _server_messages: 'pas du json' }, { _server_messages: '{"message": 1}' },
    { _server_messages: JSON.stringify(['{"message": ""}']) }, { exc: '["boom"]' }, { message: { a: 1 } },
  ];
  for (const status of [400, 401, 403, 404, 409, 417, 429, 500, 503]) {
    for (const payload of corps) {
      const phrase = refusalSentence(status, payload);
      assert.equal(typeof phrase, 'string');
      assert.ok(phrase.trim().length > 10, `${status} ${JSON.stringify(payload)} : phrase vide`);
      assert.doesNotMatch(phrase, TECHNIQUE, `${status} ${JSON.stringify(payload)} : « ${phrase} »`);
    }
  }
});

// ── L'appelant, contre un faux serveur ───────────────────────────────────────────────────────────────────────────

const fetchReel = globalThis.fetch;
// Une valeur de test, pas un secret : l'en-tête CSRF doit porter ce que la page a reçu du serveur.
const JETON_DE_TEST = 'valeur-de-test';
let appels;

function fauxServeur(repondre) {
  appels = [];
  globalThis.fetch = async (url, init) => {
    appels.push({ url, init });
    return repondre(url, init);
  };
}

beforeEach(() => {
  globalThis.window = { csrf_token: JETON_DE_TEST };
});

afterEach(() => {
  globalThis.fetch = fetchReel;
  delete globalThis.window;
});

test('callAttendanceApi : rend `message`, envoie le jeton CSRF et un corps sans champs vides', async () => {
  fauxServeur(() => new Response(JSON.stringify({ message: { ok: 1 } }), { status: 200 }));
  const out = await callAttendanceApi('app.api.m', { a: 'x', vide: '', rien: null, absent: undefined, liste: ['A', 'B'] });
  assert.deepEqual(out, { ok: 1 });
  assert.equal(appels[0].url, '/api/method/app.api.m');
  assert.equal(appels[0].init.headers['X-Frappe-CSRF-Token'], JETON_DE_TEST);
  const corps = new URLSearchParams(appels[0].init.body);
  assert.deepEqual([...corps.keys()], ['a', 'liste']);
  assert.equal(corps.get('liste'), '["A","B"]');
});

test('callAttendanceApi : un refus 417 lève la phrase du serveur, jamais sa trace', async () => {
  fauxServeur(() => new Response(JSON.stringify({
    exc_type: 'ValidationError',
    exc: '["Traceback (most recent call last): ..."]',
    _server_messages: serverMessages('Le PIN est incorrect. Encore 4 essais avant que vos corrections soient verrouillées quinze minutes.'),
  }), { status: 417 }));
  await assert.rejects(callAttendanceApi('app.api.m'), (err) => {
    assert.ok(err instanceof AttendanceRefusal);
    assert.equal(err.status, 417);
    assert.match(err.message, /^Le PIN est incorrect\. Encore 4 essais/);
    assert.doesNotMatch(err.message, TECHNIQUE);
    return true;
  });
});

test('callAttendanceApi : une page d’erreur HTML (502) et l’absence de réseau ont leur phrase', async () => {
  fauxServeur(() => new Response('<html><body>Bad Gateway</body></html>', { status: 502 }));
  await assert.rejects(callAttendanceApi('app.api.m'), /momentanément indisponible/);
  fauxServeur(() => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(callAttendanceApi('app.api.m'), (err) => {
    assert.equal(err.kind, 'reseau');
    assert.match(err.message, /^Le serveur ne répond pas/);
    return true;
  });
});

test('uploadPrivateFile : une pièce privée, jointe au document demandé, et son refus en une phrase', async () => {
  fauxServeur(() => new Response(JSON.stringify({ message: { file_url: '/private/files/scan.pdf', file_name: 'scan.pdf' } }),
    { status: 200 }));
  const fichier = new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' });
  const joint = await uploadPrivateFile(fichier, { doctype: 'Attendance Session', docname: 'ATT-0001' });
  assert.deepEqual(joint, { file_url: '/private/files/scan.pdf', file_name: 'scan.pdf' });
  const envoye = appels[0].init.body;
  assert.equal(envoye.get('is_private'), '1');
  assert.equal(envoye.get('doctype'), 'Attendance Session');
  assert.equal(envoye.get('docname'), 'ATT-0001');

  await uploadPrivateFile(fichier);
  assert.equal(appels.length, 2);
  assert.equal(appels[1].init.body.get('doctype'), null, 'sans attachTo, la pièce n’est jointe à rien');

  fauxServeur(() => new Response(JSON.stringify({
    exc_type: 'MaxFileSizeReachedError', _server_messages: serverMessages('Fichier trop volumineux : 10 Mo au plus.'),
  }), { status: 413 }));
  await assert.rejects(uploadPrivateFile(fichier), /^AttendanceRefusal: Fichier trop volumineux : 10 Mo au plus\.$/);
});

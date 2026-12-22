// tests/lb2-presences.mjs — les dettes d'écran des présences du lot B2 (MANDAT-28).
//
// Sur le comportement, jamais sur une ligne citée (V-LEARN-M24-08) : les fonctions de l'appelant et du menu sont
// appelées ; les pages sont lues par l'arbre de leur gabarit (`@vue/compiler-sfc`), pas par leur texte. Les clics,
// sur la version servie, complètent la preuve (RAPPORT-MANDAT-28, G2).
//
// - D-PRESENCE-ANNULATION-CONFIRMATION-01 : « Annuler la demande » ouvre une confirmation dans la carte ; l'acte ne part
//   que de « Confirmer l'annulation » ; « Garder la demande » reçoit le focus.
// - D-PAPIER-LISTE-GAUCHE-360-01 : aucune phrase de la page papier ne situe la liste (« de gauche »).
// - D-LIBELLES-PRESENCES-NOM-01 : les pages PDF et conformité disent le nom, l'identifiant en repli.
// - D-PRESENCE-FINITIONS-ECRAN-01 (AC-22, AC-23) : le 401 propose de se reconnecter ; le menu annonce les présences
//   qui se chargent ; « Au » avant « Du » se dit et bloque l'envoi ; les filtres sont un groupe ; « Refuser… »
//   nomme ce qu'il ouvre ; les boutons œil du PIN font 44 px ; « Actualiser » désactivé se voit.
// - L'audit de conception du lot (G5) : l'anneau de focus des boutons du lot est opaque (3:1 mesuré sur son fond) ;
//   les boutons œil gardent leur libellé ; le panneau « Décider… » des seuils (AC-22) a le traitement des autres.
// - La ligne sans présence de la file des corrections (Q-28-18 a, Q-28-19 a, VERDICT-MANDAT-28-STOP-DIAG) : deux
//   lignes sans présence n'ont pas la même clé ; leur demande de modification propose « Présent » ; chaque ligne des
//   deux files dit sa présence (« absent », « non noté »), sans rien du congé (G3).
//
//   Exécution : `node --test tests/lb2-*.mjs`

import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';
// Les modules s'importent entiers : sur `main`, un symbole neuf manque, et chaque test tombe seul, en échec, plutôt
// que le fichier à l'import (V-LEARN-M25-03, pour le front).
import * as api from '../src/components/attendance/api.js';
import { attendanceAccess } from '../src/components/attendance/access.js';
import * as nav from '../src/components/layout/navItems.js';

const { callAttendanceApi, refusalSentence } = api;
const { SIDE_NAV_ITEMS, navItemsFor } = nav;
const estSessionExpiree = (phrase) => typeof api.estSessionExpiree === 'function' && api.estSessionExpiree(phrase);
function adresseDeReconnexion(loc) {
  assert.equal(typeof api.adresseDeReconnexion, 'function', 'adresseDeReconnexion manque');
  return api.adresseDeReconnexion(loc);
}
function withAttendanceLoading(items, visible, profile) {
  assert.equal(typeof nav.withAttendanceLoading, 'function', 'withAttendanceLoading manque');
  return nav.withAttendanceLoading(items, visible, profile);
}

const SRC = new URL('../src/', import.meta.url);
const sfc = (rel) => parse(readFileSync(new URL(rel, SRC), 'utf8'), { filename: rel }).descriptor;

// ── L'arbre d'un gabarit ─────────────────────────────────────────────────────────────────────────────────────────

const ELEMENT = 1;
const TEXTE = 2;
const INTERPOLATION = 5;
const ATTRIBUT = 6;
const DIRECTIVE = 7;

function* noeuds(node) {
  yield node;
  for (const enfant of node.children || []) yield* noeuds(enfant);
  for (const branche of node.branches || []) yield* noeuds(branche);
}

const elements = (descriptor) => [...noeuds(descriptor.template.ast)].filter((n) => n.type === ELEMENT);

function attribut(el, nom) {
  const a = el.props.find((p) => p.type === ATTRIBUT && p.name === nom);
  return a ? (a.value?.content ?? '') : undefined;
}

function liaison(el, nom) {
  const d = el.props.find((p) => p.type === DIRECTIVE && p.name === 'bind' && p.arg?.content === nom);
  return d ? d.exp?.content : undefined;
}

function surClic(el) {
  const d = el.props.find((p) => p.type === DIRECTIVE && p.name === 'on' && p.arg?.content === 'click');
  return d ? d.exp?.content : undefined;
}

function texte(el) {
  return [...noeuds(el)]
    .map((n) => (n.type === TEXTE ? n.content : n.type === INTERPOLATION ? `{{${n.content.content}}}` : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const classes = (el) => `${attribut(el, 'class') || ''} ${liaison(el, 'class') || ''}`;

// ── L'appelant : le 401 propose de se reconnecter ────────────────────────────────────────────────────────────────

const fetchReel = globalThis.fetch;
// Une valeur de test, pas un secret (le patron de tests/l4f-refus.mjs).
const JETON_DE_TEST = 'valeur-de-test';
afterEach(() => {
  globalThis.fetch = fetchReel;
  delete globalThis.window;
});

function fenetre() {
  const evenements = [];
  globalThis.window = {
    csrf_token: JETON_DE_TEST,
    location: { pathname: '/app-emela/attendance-leaves', search: '?filtre=a decider', hash: '#demande' },
    dispatchEvent: (e) => { evenements.push(e.type); return true; },
  };
  return evenements;
}

test('AC-23 : un 401 signale la session expirée, une fois, et garde sa phrase', async () => {
  const evenements = fenetre();
  globalThis.fetch = async () => new Response(JSON.stringify({ exc_type: 'AuthenticationError' }), { status: 401 });
  await assert.rejects(callAttendanceApi('app.api.m'), (err) => {
    assert.equal(err.status, 401);
    assert.ok(estSessionExpiree(err.message), err.message);
    return true;
  });
  assert.ok(api.SESSION_EXPIREE, 'SESSION_EXPIREE manque');
  assert.deepEqual(evenements, [api.SESSION_EXPIREE]);
});

test('AC-23 : un autre refus (403, 417, 500) ne dit pas la session expirée', async () => {
  for (const status of [403, 417, 429, 500]) {
    const evenements = fenetre();
    globalThis.fetch = async () => new Response('{}', { status });
    await assert.rejects(callAttendanceApi('app.api.m'), (err) => !estSessionExpiree(err.message));
    assert.deepEqual(evenements, [], `statut ${status}`);
  }
});

test('AC-23 (revue G5, lot entier) : le dépôt d’une pièce refusé par un 401 le signale aussi ; un autre refus, non', async () => {
  assert.equal(typeof api.uploadPrivateFile, 'function');
  const piece = () => new Blob(['%PDF-'], { type: 'application/pdf' });
  for (const [status, attendu] of [[401, [api.SESSION_EXPIREE]], [403, []], [500, []]]) {
    const evenements = fenetre();
    globalThis.fetch = async () => new Response('{}', { status });
    await assert.rejects(api.uploadPrivateFile(Object.assign(piece(), { name: 'piece.pdf' })), (err) => {
      assert.equal(err.status, status);
      assert.equal(estSessionExpiree(err.message), status === 401, err.message);
      assert.equal(err.kind, status === 401 ? 'session' : 'refus');
      return true;
    });
    assert.deepEqual(evenements, attendu, `statut ${status}`);
  }
});

test('AC-23 : sans fenêtre (le serveur, un test), le 401 se dit sans lever autre chose', async () => {
  globalThis.window = { csrf_token: JETON_DE_TEST };
  globalThis.fetch = async () => new Response('{}', { status: 401 });
  await assert.rejects(callAttendanceApi('app.api.m'), (err) => {
    assert.ok(estSessionExpiree(err.message), err.message);
    return true;
  });
});

test('AC-23 : la connexion ramène à la page ouverte, adresse encodée', () => {
  const adresse = adresseDeReconnexion({ pathname: '/app-emela/attendance-leaves', search: '?a=1&b=2', hash: '#x' });
  assert.equal(adresse, `/emela/login?redirect-to=${encodeURIComponent('/app-emela/attendance-leaves?a=1&b=2#x')}`);
  assert.equal(adresseDeReconnexion(undefined), `/emela/login?redirect-to=${encodeURIComponent('/')}`);
  assert.ok(estSessionExpiree(refusalSentence(401, {})));
  assert.ok(!estSessionExpiree(refusalSentence(403, {})));
});

test('AC-23 : la porte des présences montre « Se reconnecter » quand l’appelant le signale', () => {
  const porte = sfc('components/attendance/AttendancePageGate.vue');
  assert.match(porte.scriptSetup.content, /addEventListener\(SESSION_EXPIREE/);
  assert.match(porte.scriptSetup.content, /removeEventListener\(SESSION_EXPIREE/);
  const bandeau = elements(porte).find((el) => attribut(el, 'data-gate') === 'session-expiree');
  assert.ok(bandeau, 'le bandeau de session expirée manque');
  assert.equal(attribut(bandeau, 'role'), 'alert');
  const lien = [...noeuds(bandeau)].find((n) => n.type === ELEMENT && n.tag === 'a');
  assert.ok(lien && liaison(lien, 'href'), 'le bandeau n’a pas de lien');
  assert.equal(texte(lien), 'Se reconnecter');
});

test('AC-23 (revue G5) : un 401 des droits, levé avant que la porte soit montée, montre aussi « Se reconnecter »', () => {
  assert.equal(typeof api.sessionExpireeALaPorte, 'function', 'sessionExpireeALaPorte manque');
  const aLaPorte = api.sessionExpireeALaPorte;
  assert.equal(aLaPorte({ status: 'error', error: refusalSentence(401, {}) }), true);
  assert.equal(aLaPorte({ status: 'error', error: refusalSentence(403, {}) }), false);
  assert.equal(aLaPorte({ status: 'loaded', error: '' }), false);
  assert.equal(aLaPorte({ status: 'loaded', error: '' }, true), true);
  assert.equal(aLaPorte(undefined), false);
  // La porte lit les droits que le routeur a attendus avant de la monter.
  const porte = sfc('components/attendance/AttendancePageGate.vue');
  assert.match(porte.scriptSetup.content, /sessionExpireeALaPorte\(attendanceAccess/);
  // Seule la phrase du 401 (déjà dite par le bandeau) se tait ; une autre raison (le réseau) se lit toujours.
  const erreur = elements(porte).find((el) => attribut(el, 'data-gate') === 'erreur');
  const phrase = [...noeuds(erreur)].find((n) => n.type === ELEMENT && /attendanceAccess\.error/.test(texte(n))
    && n.tag === 'p');
  assert.ok(phrase, 'la phrase des droits refusés manque');
  assert.match(siDe(phrase), /estSessionExpiree\(attendanceAccess\.error\)/);
});

// ── Le menu annonce les présences qui se chargent ────────────────────────────────────────────────────────────────

function avecAcces(status, pages, fn) {
  const avant = { status: attendanceAccess.status, pages: attendanceAccess.pages };
  attendanceAccess.status = status;
  attendanceAccess.pages = pages;
  try {
    return fn();
  } finally {
    attendanceAccess.status = avant.status;
    attendanceAccess.pages = avant.pages;
  }
}

const menu = (profile) => withAttendanceLoading(SIDE_NAV_ITEMS, navItemsFor(SIDE_NAV_ITEMS, profile), profile);

test('AC-23 : pendant la lecture des droits, une entrée d’attente tient la place des présences', () => {
  avecAcces('loading', {}, () => {
    for (const profile of ['employee', 'director', 'instructor', 'student']) {
      const items = menu(profile);
      const attente = items.filter((i) => i.loading);
      assert.equal(attente.length, 1, profile);
      assert.equal(attente[0], nav.ATTENDANCE_MENU_LOADING);
      // À la place des présences : après ce qui les précède, avant ce qui les suit.
      const index = items.indexOf(nav.ATTENDANCE_MENU_LOADING);
      const premiere = SIDE_NAV_ITEMS.findIndex((i) => i.attendancePage);
      const ordre = (item) => SIDE_NAV_ITEMS.indexOf(item);
      assert.ok(items.slice(0, index).every((i) => ordre(i) < premiere), profile);
      assert.ok(items.slice(index + 1).every((i) => ordre(i) > premiere), profile);
    }
  });
});

test('AC-23 : l’entrée d’attente ne mène nulle part, et ne promet rien', () => {
  assert.ok(nav.ATTENDANCE_MENU_LOADING, 'ATTENDANCE_MENU_LOADING manque');
  assert.ok(nav.ATTENDANCE_MENU_LOADING.to.startsWith('#'));
  assert.ok(!nav.ATTENDANCE_MENU_LOADING.attendancePage);
  const menuLateral = sfc('components/layout/SideNav.vue');
  const attentes = elements(menuLateral).filter((el) => attribut(el, 'data-nav-presences') === 'chargement');
  assert.equal(attentes.length, 2, 'les deux menus (bureau, surimpression)');
  for (const el of attentes) {
    assert.equal(el.tag, 'div');
    assert.equal(attribut(el, 'role'), 'status');
  }
});

test('AC-23 : sans pages de présences possibles, ou une fois lues, pas d’attente', () => {
  avecAcces('loading', {}, () => {
    for (const profile of ['dossier', 'candidate']) {
      assert.ok(!menu(profile).some((i) => i.loading), profile);
    }
  });
  for (const status of ['idle', 'loaded', 'error']) {
    avecAcces(status, { leaves: { open: true } }, () => {
      assert.ok(!menu('employee').some((i) => i.loading), status);
    });
  }
  avecAcces('loaded', { leaves: { open: true } }, () => {
    assert.ok(menu('employee').some((i) => i.to === '/attendance-leaves'));
  });
});

// ── La confirmation de l'annulation (Q-28-8) ─────────────────────────────────────────────────────────────────────

test('D-PRESENCE-ANNULATION-CONFIRMATION-01 : l’acte de la demande ouvre la confirmation, il ne part pas', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const actes = elements(page).filter((el) => el.tag === 'button' && /req\.available_acts/.test(
    el.props.find((p) => p.type === DIRECTIVE && p.name === 'for')?.exp?.content || '',
  ));
  assert.equal(actes.length, 1);
  const bouton = actes[0];
  assert.match(surClic(bouton), /^startAct\(/);
  assert.ok(liaison(bouton, 'aria-expanded'), 'aria-expanded');
  assert.ok(liaison(bouton, 'aria-controls'), 'aria-controls');
  // L'annulation se confirme : `startAct` ne rend la main à `runAct` que pour un acte sans confirmation.
  assert.match(page.scriptSetup.content, /if \(!CONFIRMATIONS\[a\.act\]\) return runAct\(req, a\);/);
});

test('D-PRESENCE-ANNULATION-CONFIRMATION-01 : la confirmation est dans la carte, deux choix, le focus sur « Garder »', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const groupe = elements(page).find((el) => attribut(el, 'data-confirmation') === 'annulation');
  assert.ok(groupe, 'la confirmation manque');
  assert.equal(attribut(groupe, 'role'), 'group');
  assert.ok(liaison(groupe, 'aria-labelledby'));
  assert.ok(liaison(groupe, 'id'), 'l’identifiant que nomme aria-controls');
  const boutons = [...noeuds(groupe)].filter((n) => n.type === ELEMENT && n.tag === 'button');
  assert.deepEqual(boutons.map(surClic), ['confirmAct(req, a)', 'keepRequest(req, a)']);
  assert.match(liaison(boutons[1], 'id'), /garder-/);
  assert.match(page.scriptSetup.content, /focusById\(`garder-\$\{req\.name\}`\)/);
  // Pendant l'acte, « Garder » est indisponible ; Échap aussi (revue G5, lot entier) : rien ne dit « gardée » d'une
  // demande dont l'annulation est partie.
  assert.equal(liaison(boutons[1], 'disabled'), '!!acting');
  const echap = groupe.props.find((p) => p.type === DIRECTIVE && p.name === 'on' && p.arg?.content === 'keydown'
    && p.modifiers.some((m) => (m.content ?? m) === 'esc'));
  assert.ok(echap, 'Échap ferme la confirmation');
  assert.match(echap.exp.content, /^!acting && keepRequest\(req, a\)$/);
  // Les mots de la maquette accordée (Q-28-8), avec leurs espaces typographiques (audit de conception) : U+202F
  // avant « ? », U+00A0 avant « : ».
  for (const mot of ['Annuler cette demande ?', 'Confirmer l’annulation', 'Garder la demande',
    'Elle ne pourra pas être reprise : il faudra en déposer une nouvelle.']) {
    assert.ok(page.scriptSetup.content.includes(mot), mot);
  }
  // Un refus du serveur se lit DANS la confirmation.
  assert.ok([...noeuds(groupe)].some((n) => n.type === ELEMENT && n.tag === 'AlertBlock'));
});

// ── Les finitions de la page des absences (AC-22, AC-23) ─────────────────────────────────────────────────────────

test('AC-22 : les filtres sont un groupe, pas une navigation ; « Refuser… » nomme ce qu’il ouvre', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const els = elements(page);
  assert.ok(!els.some((el) => el.tag === 'nav'), 'un <nav> reste dans la page');
  const filtres = els.find((el) => attribut(el, 'aria-label') === 'Filtrer les demandes');
  assert.equal(attribut(filtres, 'role'), 'group');
  const refuser = els.find((el) => el.tag === 'button' && /^startRefuse\(/.test(surClic(el) || ''));
  const formulaire = els.find((el) => el.tag === 'form' && /refuse\(item\)/.test(
    el.props.find((p) => p.type === DIRECTIVE && p.name === 'on')?.exp?.content || '',
  ));
  assert.equal(liaison(refuser, 'aria-controls'), liaison(formulaire, 'id'));
});

test('AC-22 : les compteurs d’en-tête se lisent avec leur nom', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const caches = elements(page).filter((el) => /sr-only/.test(classes(el)) && /pending\.length|requests\.length/.test(texte(el)));
  assert.equal(caches.length, 2);
  assert.ok(caches.some((el) => /à justifier/.test(texte(el))));
  assert.ok(caches.some((el) => /demande/.test(texte(el))));
});

const siDe = (el) => el.props.find((p) => p.type === DIRECTIVE && p.name === 'if')?.exp?.content || '';
const erreursDans = (conteneur) => [...noeuds(conteneur)]
  .filter((n) => n.type === ELEMENT && n.tag === 'AlertBlock' && /actionError/.test(siDe(n)));

test('AC-22 (revue G5) : l’erreur d’un acte se lit dans SON formulaire ; en haut s’il n’est pas à l’écran', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const els = elements(page);
  const formulaires = [
    ["'declare'", els.find((el) => attribut(el, 'data-panel') === 'prevue')],
    ["'justify'", els.find((el) => attribut(el, 'data-panel') === 'justificatif')],
    ['`${a.act}:${req.name}`', els.find((el) => attribut(el, 'data-confirmation') === 'annulation')],
    ['`refuse:${item.name}`', els.find((el) => el.tag === 'form' && /refus-/.test(liaison(el, 'id') || ''))],
  ];
  for (const [acte, formulaire] of formulaires) {
    assert.ok(formulaire, `le formulaire de ${acte} manque`);
    const erreurs = erreursDans(formulaire);
    assert.equal(erreurs.length, 1, `une erreur dans le formulaire de ${acte}`);
    // l'erreur d'un autre acte ne s'y lit pas : la condition nomme l'acte de ce formulaire
    assert.ok(siDe(erreurs[0]).includes(`actionErrorAt === ${acte}`), `${acte} : ${siDe(erreurs[0])}`);
  }
  const enHaut = els.filter((el) => el.tag === 'AlertBlock' && /actionError/.test(siDe(el)) && /!errorNearForm/.test(siDe(el)));
  assert.equal(enHaut.length, 1, 'l’erreur en haut, quand son formulaire n’est pas à l’écran');
});

test('AC-23 : « Au » avant « Du » se dit par une phrase de la page et bloque l’envoi', () => {
  const page = sfc('pages/AttendanceLeavesPage.vue');
  const phrase = elements(page).find((el) => attribut(el, 'data-dates-inversees') !== undefined);
  assert.ok(phrase, 'la phrase manque');
  assert.equal(attribut(phrase, 'role'), 'alert');
  assert.match(texte(phrase), /« Au » précède la date « Du »/);
  assert.match(page.scriptSetup.content, /const canDeclare = computed\(\(\) => [^;]*!datesInversees\.value/s);
});

// ── La page papier, les noms, le PIN, les seuils ─────────────────────────────────────────────────────────────────

test('D-PAPIER-LISTE-GAUCHE-360-01 : aucune phrase de la page papier ne situe la liste', () => {
  const page = sfc('pages/AttendancePaperPage.vue');
  const phrases = elements(page).flatMap((el) => [texte(el), ...el.props.filter((p) => p.type === ATTRIBUT).map((p) => p.value?.content || '')]);
  assert.ok(!phrases.some((p) => /\b(de|à) (gauche|droite)\b/i.test(p)), 'une phrase situe encore un élément');
  assert.ok(phrases.some((p) => p.includes('Les séances activées apparaissent dans la liste des séances.')));
});

test('D-LIBELLES-PRESENCES-NOM-01 : le nom, l’identifiant en repli', () => {
  const lus = (rel) => [...noeuds(sfc(rel).template.ast)].filter((n) => n.type === INTERPOLATION).map((n) => n.content.content.trim());
  assert.ok(lus('pages/AttendancePdfPage.vue').includes('version.generated_by_name || version.generated_by'));
  assert.ok(!lus('pages/AttendancePdfPage.vue').includes('version.generated_by'));
  assert.ok(lus('pages/AttendanceCompliancePage.vue').includes('row.requested_by_name || row.requested_by'));
  assert.ok(!lus('pages/AttendanceCompliancePage.vue').includes('row.requested_by'));
});

test('AC-22 : les boutons œil du PIN font 44 px ; AC-23 : la lecture du PIN se voit', () => {
  const pin = sfc('pages/TeacherPinForm.vue');
  const oeils = elements(pin).filter((el) => el.tag === 'button' && /show(Pin|Confirm) = !/.test(surClic(el) || ''));
  assert.equal(oeils.length, 2);
  for (const el of oeils) {
    assert.match(classes(el), /\bh-11\b/);
    assert.match(classes(el), /\bw-11\b/);
    assert.ok(liaison(el, 'aria-pressed'));
  }
  const chargement = elements(pin).find((el) => attribut(el, 'data-pin-chargement') !== undefined);
  assert.ok(chargement, 'l’état de chargement manque');
  assert.equal(attribut(chargement, 'role'), 'status');
  const liens = elements(pin).filter((el) => el.tag === 'a' && /estSessionExpiree\(error\)/.test(
    el.props.find((p) => p.type === DIRECTIVE && p.name === 'if')?.exp?.content || '',
  ));
  assert.equal(liens.length, 2, 'le lien de connexion, dans les deux phrases d’erreur');
});

test('AC-23 : « Actualiser » des seuils se voit désactivé', () => {
  const page = sfc('pages/AttendanceThresholdsPage.vue');
  const bouton = elements(page).find((el) => el.tag === 'button' && surClic(el) === 'load');
  assert.equal(liaison(bouton, 'disabled'), 'loading');
  assert.match(page.scriptSetup.content, /const secondaryClass = [^;]*disabled:cursor-not-allowed disabled:opacity-50/s);
});

// ── L'audit de conception du lot (G5) ────────────────────────────────────────────────────────────────────────────

// Les jetons de couleur (`ln-blue: {600: …}` devient `ln-blue-600`) et le contraste WCAG 2.x, comme
// tests/l4i-contraste.mjs (MANDAT-24, E6) : l'anneau de focus se MESURE, il ne se lit pas à l'œil.
const { default: tailwind } = await import(new URL('../tailwind.config.js', import.meta.url));
const JETONS = { white: '#FFFFFF', black: '#000000' };
(function aplatir(objet, prefixe) {
  for (const [cle, valeur] of Object.entries(objet)) {
    const nom = cle === 'DEFAULT' ? prefixe : (prefixe ? `${prefixe}-${cle}` : cle);
    if (typeof valeur === 'string') JETONS[nom] = valeur;
    else aplatir(valeur, nom);
  }
})(tailwind.theme.extend.colors, '');
const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contraste = (a, b) => {
  const [x, y] = [luminance(rvb(a)), luminance(rvb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** Les classes `focus:ring-<couleur>[/alpha]` d'un élément : seules celles qui nomment un jeton de couleur. */
const anneaux = (el) => [...classes(el).matchAll(/(?:^|\s)focus:ring-([a-z0-9-]+)(?:\/(\d+))?(?=\s|$)/g)]
  .filter(([, jeton]) => JETONS[jeton])
  .map(([, jeton, alpha]) => ({ jeton, alpha }));

test('AC-22 (audit de conception) : les boutons œil gardent leur libellé ; l’anneau de focus des boutons du lot est opaque, 3:1 sur son fond', () => {
  const pin = sfc('pages/TeacherPinForm.vue');
  const oeils = elements(pin).filter((el) => el.tag === 'button' && /show(Pin|Confirm) = !/.test(surClic(el) || ''));
  assert.equal(oeils.length, 2);
  for (const el of oeils) {
    // un bouton bascule : le libellé ne change pas, `aria-pressed` dit l'état
    assert.equal(liaison(el, 'aria-label'), undefined, 'le libellé change avec l’état');
    assert.match(attribut(el, 'aria-label') || '', /^Afficher /);
  }
  const bandeau = elements(sfc('components/attendance/AttendancePageGate.vue'))
    .find((el) => attribut(el, 'data-gate') === 'session-expiree');
  const reconnexion = bandeau && [...noeuds(bandeau)].find((n) => n.type === ELEMENT && n.tag === 'a');
  assert.ok(reconnexion, '« Se reconnecter » manque au bandeau');
  for (const [el, fonds, nom] of [
    [oeils[0], ['white'], 'œil du PIN'],
    [oeils[1], ['white'], 'œil de la confirmation'],
    [reconnexion, ['white', 'ln-error-bg'], '« Se reconnecter »'],
  ]) {
    const trouves = anneaux(el);
    assert.equal(trouves.length, 1, `${nom} : un anneau de focus coloré`);
    assert.equal(trouves[0].alpha, undefined, `${nom} : l’anneau est translucide (/${trouves[0].alpha})`);
    for (const fond of fonds) {
      const r = contraste(JETONS[trouves[0].jeton], JETONS[fond]);
      assert.ok(r >= 3, `${nom} : ${trouves[0].jeton} sur ${fond} = ${r.toFixed(2)}:1`);
    }
  }
});

test('AC-22 (audit de conception) : « Décider… » des seuils — le premier champ reçoit le focus, le formulaire est nommé, son erreur se lit en lui, le compteur se dit', () => {
  const page = sfc('pages/AttendanceThresholdsPage.vue');
  const els = elements(page);
  const decider = els.find((el) => el.tag === 'button' && surClic(el) === 'start(rv)');
  const formulaire = els.find((el) => el.tag === 'form' && /decide\(rv\)/.test(
    el.props.find((p) => p.type === DIRECTIVE && p.name === 'on')?.exp?.content || '',
  ));
  assert.ok(decider && formulaire, '« Décider… » ou son formulaire manque');
  assert.ok(liaison(decider, 'aria-controls'), 'aria-controls');
  assert.equal(liaison(decider, 'aria-controls'), liaison(formulaire, 'id'));
  // À l'ouverture, le focus va au premier champ (« Suite donnée »).
  const suite = [...noeuds(formulaire)].find((n) => n.type === ELEMENT && n.tag === 'select');
  const idSuite = liaison(suite, 'id');
  assert.ok(idSuite, '« Suite donnée » n’a pas d’identifiant');
  assert.ok(page.scriptSetup.content.includes(`focusById(${idSuite.replace('rv.', 'review.')})`), 'le focus à l’ouverture');
  // L'erreur d'une décision se lit dans le formulaire ; en haut seulement s'il n'est plus à l'écran.
  assert.equal(erreursDans(formulaire).length, 1, 'l’erreur dans le formulaire');
  const toutes = els.filter((el) => el.tag === 'AlertBlock' && /actionError/.test(siDe(el)));
  assert.equal(toutes.length, 2);
  assert.equal(toutes.filter((el) => /!formOuvert/.test(siDe(el))).length, 1, 'l’erreur en haut, formulaire fermé');
  // Le compteur « Revues ouvertes » se lit avec son nom.
  const caches = els.filter((el) => /sr-only/.test(classes(el)) && /reviews\.length/.test(texte(el)));
  assert.equal(caches.length, 1);
  assert.match(texte(caches[0]), /revue/);
});

// ── La ligne sans présence de la file des corrections (Q-28-18 a, Q-28-19 a) ─────────────────────────────────────────

const CORRECTIONS = sfc('pages/AttendanceCorrectionsPage.vue');

function pourChaque(el) {
  const d = el.props.find((p) => p.type === DIRECTIVE && p.name === 'for');
  return d ? d.exp?.content : undefined;
}

/** Les lignes des deux files : l'enseignant (J à J+7) et la scolarité (J+8 à J+14). */
const lignesDesFiles = () =>
  elements(CORRECTIONS).filter((el) => el.tag === 'article' && /^row in (teacherRows|adminRows)$/.test(pourChaque(el) || ''));

/** Les expressions d'un élément et de ses enfants : [directive, expression], et ['{{}}', …] pour une interpolation. */
function expressions(el) {
  const sortie = [];
  for (const n of noeuds(el)) {
    if (n.type === INTERPOLATION) sortie.push(['{{}}', n.content.content]);
    if (n.type !== ELEMENT) continue;
    for (const p of n.props) if (p.type === DIRECTIVE && p.exp) sortie.push([`${p.name}:${p.arg?.content ?? ''}`, p.exp.content]);
  }
  return sortie;
}

/** Une fonction du script de la page, appelée pour de vrai : son texte, ses seules dépendances en paramètres. Absente
 *  (sur `main`), le test tombe en échec, pas en erreur. Le texte compilé est celui de la page du dépôt, lu par le
 *  test : jamais une entrée venue d'ailleurs. */
function fonctionDeLaPage(nom, dependances = []) {
  const m = CORRECTIONS.scriptSetup.content.match(new RegExp(`\\nfunction ${nom}\\((\\w*)\\) \\{\\n([\\s\\S]*?)\\n\\}\\n`));
  assert.ok(m, `${nom} manque à la page (ou n’a plus la forme \`function ${nom}(x) {…}\`)`);
  const fabrique = new Function(...dependances, `return function ${nom}(${m[1]}) {\n${m[2]}\n};`);
  // Une dépendance neuve de la fonction, que le test ne lui donne pas : un échec qui le dit, pas une erreur.
  return (...valeurs) => {
    const fonction = fabrique(...valeurs);
    return (...args) => {
      try {
        return fonction(...args);
      } catch (erreur) {
        if (erreur instanceof ReferenceError) assert.fail(`${nom} lit une dépendance que le test ne lui donne pas : ${erreur.message}`);
        throw erreur;
      }
    };
  };
}

/** Le script de la page, sans ses commentaires. */
const scriptSansCommentaires = () =>
  CORRECTIONS.scriptSetup.content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('Q-28-18 : deux lignes sans présence ont chacune leur clé, pour la liste, l’acte en cours et la confirmation', () => {
  const cleDeLigne = fonctionDeLaPage('cleDeLigne')();
  const sans = (student) => ({ student_attendance: null, attendance_session: 'S1', student });
  assert.ok(cleDeLigne(sans('E1')), 'une ligne sans présence n’a pas de clé');
  assert.notEqual(cleDeLigne(sans('E1')), cleDeLigne(sans('E2')), 'deux lignes sans présence ont la même clé');
  // Un congé de plusieurs jours : le même étudiant, sans présence, dans deux séances de la file.
  assert.notEqual(
    cleDeLigne(sans('E1')),
    cleDeLigne({ student_attendance: null, attendance_session: 'S2', student: 'E1' }),
    'le même étudiant sans présence a la même clé dans deux séances',
  );
  assert.equal(cleDeLigne({ student_attendance: 'P1', attendance_session: 'S1', student: 'E1' }), 'P1');

  const lignes = lignesDesFiles();
  assert.equal(lignes.length, 2, 'les deux files');
  for (const ligne of lignes) {
    assert.equal(liaison(ligne, 'key'), 'cleDeLigne(row)');
    // `data-ligne` reste la présence (l4f-revue.mjs, M15) ; rien d'autre ne lit `student_attendance`.
    assert.equal(liaison(ligne, 'data-ligne'), 'row.student_attendance');
    const autres = expressions(ligne).filter(([nom, exp]) => nom !== 'bind:data-ligne' && /student_attendance/.test(exp));
    assert.deepEqual(autres, [], 'une expression de la ligne lit encore student_attendance');
  }
  const script = scriptSansCommentaires().replace(/\nfunction cleDeLigne\([\s\S]*?\n\}\n/, '\n');
  assert.doesNotMatch(script, /row\.student_attendance/, 'un acte se range encore par student_attendance');
});

test('Q-28-18 : la demande de modification d’une ligne sans présence propose « Présent », le seul statut qu’elle accepte', () => {
  const ticketForm = { requested_status: 'Leave' };
  const piece = { value: 'piece.pdf' };
  const useRowForTicket = fonctionDeLaPage('useRowForTicket', ['ticketForm', 'ticketUploadedFilename'])(ticketForm, piece);

  useRowForTicket({ attendance_session: 'S1', student: 'E1', student_attendance: null, current_status: '' });
  assert.equal(ticketForm.requested_status, 'Present', 'une ligne sans présence propose un autre statut');
  assert.equal(ticketForm.attendance_session, 'S1');
  assert.equal(ticketForm.student, 'E1');
  assert.equal(piece.value, '');

  useRowForTicket({ attendance_session: 'S1', student: 'E1', student_attendance: 'P1', current_status: 'Absent' });
  assert.equal(ticketForm.requested_status, 'Present');
  useRowForTicket({ attendance_session: 'S1', student: 'E1', student_attendance: 'P1', current_status: 'Present' });
  assert.equal(ticketForm.requested_status, 'Leave');
});

test('Q-28-19 : chaque ligne des deux files dit sa présence, sans rien du congé (G3)', () => {
  const lignes = lignesDesFiles();
  assert.equal(lignes.length, 2, 'les deux files');
  for (const ligne of lignes) {
    const presence = [...noeuds(ligne)].find((n) => n.type === ELEMENT && attribut(n, 'data-presence-ligne') !== undefined);
    assert.ok(presence, 'la ligne ne dit pas sa présence');
    assert.match(texte(presence), /^Présence : \{\{\s*row\.current_status_label\s*\}\}$/);
    // Ni dans son texte, ni dans un attribut (`title`, `aria-label`…), ni dans une expression liée.
    const attributs = [...noeuds(ligne)]
      .filter((n) => n.type === ELEMENT)
      .flatMap((n) => n.props.filter((p) => p.type === ATTRIBUT).map((p) => `${p.name}=${p.value?.content ?? ''}`));
    const tout = [texte(ligne), ...attributs, ...expressions(ligne).map(([, exp]) => exp)].join(' ');
    assert.doesNotMatch(tout, /cong[ée]|leave/i, 'la ligne parle du congé');
  }
});

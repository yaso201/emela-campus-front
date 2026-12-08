// tests/l4f-revue.mjs — les constats des revues de MANDAT-18 sur les pages de présences (RAPPORT-MANDAT-18 §3.9).
//
// Lot 1, « Absences justifiées » (`AttendanceLeavesPage.vue`) :
// - M5 (CR-06) : la pièce n'est un lien que vers un fichier privé du site (`/private/files/…`) ; une autre adresse
//   (`javascript:…`, un site tiers) s'affiche en nom, sans lien ;
// - M15 (AC-10) : une séance dit le nom de sa salle (`room_name`), jamais son identifiant (`HTL-ROOM-…`) ;
// - M18 (AC-13) : le choix d'une pièce a un nom accessible propre, est décrit par la pièce attendue, et son focus au
//   clavier se voit.
//
// Lot 3, « Corrections » (`AttendanceCorrectionsPage.vue`) :
// - M8 (AC-03) : le message d'un acte survit au rechargement qui le suit, et vient du serveur, en français ;
// - M11 (AC-06) : l'état d'une demande en français (`status_label`) ;
// - M12 (AC-07) : aucun identifiant technique ni ancien format dans les libellés (« Attendance Session », « ETU-… ») ;
// - M13 (AC-08) : chaque champ a un nom accessible ;
// - M14 (AC-09) : décider une demande passe par un formulaire de la page (motif, effet dit), jamais `window.prompt` ;
//   la correction administrative se confirme ;
// - M15 (AC-10) : les lignes disent le nom de l'étudiant, du cours et de la salle ; elles se repèrent par
//   `data-ligne`, pas par un texte d'identifiants ;
// - M19 (AC-14) : un lexique — « demande de modification », « accepter / refuser », « J+7 ».
//
// Lot 2, « Seuils d'absence » (`AttendanceThresholdsPage.vue`) :
// - M10 (AC-05) : la ligne de la maquette validée — le dernier et le prochain calcul (`schedule_note`, lu sur
//   l'ordonnanceur par le serveur) ; chaque revue dit son programme et sa période (`group_label`), et quand elle a été
//   ouverte (`opened_label`), plus « semestre du … au … ».
//
// Lot 5, la porte et la page papier :
// - H1 (AC-01) : toutes les routes de présences ont le même composant, la porte (`AttendancePageGate.vue`), et la vue
//   de la coquille n'a pas de clé : la porte est réutilisée d'une route à l'autre. Sa page doit donc se recalculer à
//   chaque changement de route, et être clée par elle ; sinon l'ancienne page reste affichée, et une page fermée
//   s'ouvre sous l'adresse d'une autre ;
// - H2 (AC-02) : un acte refusé de la page papier (scan, impression, envoi) se dit en « Action refusée », sans
//   rechargement ; « Réessayer », qui recharge la feuille et remplace la ressaisie, ne sert qu'aux lectures.
//   Exécution : `node --test tests/l4f-*.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as format from '../src/components/attendance/format.js';

const page = (name) => readFileSync(new URL(`../src/pages/${name}`, import.meta.url), 'utf8');
const LEAVES = 'AttendanceLeavesPage.vue';

test('M5 : lienDePiece ne rend une adresse que pour un fichier privé du site', () => {
  assert.equal(typeof format.lienDePiece, 'function', 'format.js n’exporte pas lienDePiece');
  assert.equal(format.lienDePiece('/private/files/certificat.pdf'), '/private/files/certificat.pdf');
  for (const autre of ['javascript:alert(1)', ' javascript:alert(1)', 'https://exemple.test/x.pdf',
    '/files/public.pdf', '//exemple.test/private/files/x.pdf', '', null, undefined, 42]) {
    assert.equal(format.lienDePiece(autre), null, `lien rendu pour ${String(autre)}`);
  }
});

test('M5 : la page ne fait de la pièce un lien que par lienDePiece', () => {
  const src = page(LEAVES);
  const liens = [...src.matchAll(/<a\b[^>]*:href="([^"]+)"[^>]*>/g)];
  const pieces = liens.filter(([, href]) => /attachment/.test(href));
  assert.ok(pieces.length > 0, 'aucun lien de pièce trouvé');
  for (const [balise, href] of pieces) {
    assert.match(href, /^lienDePiece\(/, `lien de pièce hors lienDePiece : ${balise}`);
    assert.match(balise, /v-if="lienDePiece\(/, `lien de pièce rendu sans garde : ${balise}`);
  }
});

test('M15 : une séance dit le nom de sa salle, pas son identifiant', () => {
  const src = page(LEAVES);
  assert.match(src, /\broom_name\b/, 'la page ne lit pas room_name');
  assert.doesNotMatch(src, /\bs\.room\b(?!_)/, 'la page affiche encore l’identifiant de la salle (s.room)');
});

test('M18 : chaque choix de pièce a son nom, sa description et un focus visible', () => {
  const src = page(LEAVES);
  const choix = [...src.matchAll(/<label\b([^>]*)>((?:(?!<\/label>)[\s\S])*?<input\b[^>]*type="file"[^>]*>)/g)];
  assert.ok(choix.length >= 2, `deux choix de pièce attendus, ${choix.length} trouvé(s)`);
  for (const [, attributsLabel, contenu] of choix) {
    const input = contenu.match(/<input\b[^>]*type="file"[^>]*>/)[0];
    assert.match(input, /\baria-label="[^"]{8,}"/, `nom accessible générique : ${input}`);
    const decrit = input.match(/\baria-describedby="([^"]+)"/);
    assert.ok(decrit, `choix de pièce sans description : ${input}`);
    assert.match(src, new RegExp(`\\bid="${decrit[1]}"`), `description ${decrit[1]} absente de la page`);
    assert.match(attributsLabel, /focus-within:ring-2/, `focus au clavier invisible : <label${attributsLabel}>`);
  }
});

// ── Lot 3 : « Corrections » ─────────────────────────────────────────────────────────────────────────────────────────

const CORRECTIONS = 'AttendanceCorrectionsPage.vue';
const script = (src) => src.slice(src.indexOf('<script'), src.indexOf('</script>'));
const gabarit = (src) => src.slice(src.indexOf('<template>'));

/** Le corps d'une fonction du script (de sa signature à la suivante). */
function corps(src, nom) {
  const debut = src.search(new RegExp(`(?:async\\s+)?function\\s+${nom}\\s*\\(`));
  assert.ok(debut >= 0, `fonction ${nom} absente`);
  const suite = src.slice(debut + 1).search(/\n(?:async\s+)?function\s+\w+\s*\(/);
  return suite < 0 ? src.slice(debut) : src.slice(debut, debut + 1 + suite);
}

/** Le texte que lit l'utilisateur : le gabarit sans ses expressions ni ses attributs liés, ni les noms d'icônes. */
function texteVisible(src) {
  return gabarit(src)
    .replace(/\{\{[\s\S]*?\}\}/g, ' ')
    .replace(/\s(?::|@|v-)[\w:.-]+="[^"]*"/g, ' ')
    .replace(/\s(?:icon|class|type|id|for|data-[\w-]+)="[^"]*"/g, ' ');
}

test('M8 : le message d’un acte survit au rechargement, et vient du serveur', () => {
  const src = script(page(CORRECTIONS));
  assert.doesNotMatch(corps(src, 'loadDashboard'), /success\.value\s*=/, 'loadDashboard efface le message de l’acte');
  assert.doesNotMatch(src, /result\.status\s*\}/, 'un message compose la valeur anglaise du statut');
  assert.match(src, /result\??\.message/, 'le message de l’acte ne vient pas du serveur');
});

test('M11 : l’état d’une demande se lit en français', () => {
  const src = gabarit(page(CORRECTIONS));
  assert.match(src, /:label="ticket\.status_label"/, 'le badge d’une demande n’affiche pas status_label');
  assert.doesNotMatch(src, /:label="ticket\.status"/, 'le badge affiche la valeur anglaise');
});

test('M12 : ni identifiant technique ni ancien format dans les libellés', () => {
  const texte = texteVisible(page(CORRECTIONS));
  assert.doesNotMatch(texte, /Attendance Session|ETU-|GRP-/, 'libellé technique ou ancien format');
});

test('M13 : chaque champ de la page a un nom accessible', () => {
  const src = gabarit(page(CORRECTIONS));
  const champs = [...src.matchAll(/<(input|select|textarea)\b[^>]*>/g)];
  assert.ok(champs.length > 0);
  for (const champ of champs) {
    if (/\baria-label(?:ledby)?="/.test(champ[0])) continue;
    const avant = src.slice(0, champ.index);
    const ouvert = avant.lastIndexOf('<label');
    assert.ok(ouvert >= 0 && avant.lastIndexOf('</label>') < ouvert, `champ sans nom accessible : ${champ[0]}`);
  }
});

test('M14 : décider passe par un formulaire de la page ; la correction administrative se confirme', () => {
  const src = page(CORRECTIONS);
  assert.doesNotMatch(src, /window\.(prompt|confirm|alert)\s*\(/, 'boîte du navigateur');
  const g = gabarit(src);
  assert.match(g, /data-decision-demande/, 'pas de formulaire de décision');
  assert.match(g, /<textarea\b[^>]*v-model="decision\.motif"[^>]*\brequired\b/, 'le motif de la décision n’est pas exigé');
  assert.match(g, /accept_effect/, 'l’effet d’une acceptation n’est pas dit');
  assert.match(g, /refuse_effect/, 'l’effet d’un refus n’est pas dit');
  assert.match(g, /data-confirmer-correction/, 'la correction administrative ne se confirme pas');
});

test('M15 : les lignes disent les noms et se repèrent par data-ligne', () => {
  const g = gabarit(page(CORRECTIONS));
  assert.match(g, /course_name/, 'le cours n’est pas nommé');
  assert.match(g, /room_name/, 'la salle n’est pas nommée');
  assert.doesNotMatch(g, /\{\{\s*row\.student\s*\}\}\s*·\s*\{\{\s*row\.session_id\s*\}\}/, 'identifiants à la place des noms');
  assert.match(g, /:data-ligne="row\.student_attendance"/, 'une ligne ne se repère pas par data-ligne');
});

test('M19 : le lexique des pages de présences', () => {
  const texte = texteVisible(page(CORRECTIONS));
  assert.doesNotMatch(texte, /\bTickets?\b|\bticket\b/i, '« ticket » au lieu de « demande de modification »');
  assert.doesNotMatch(texte, /Approuver|Rejeter/, '« approuver / rejeter » au lieu de « accepter / refuser »');
  assert.doesNotMatch(texte, /\bD\+\d/, '« D+… » au lieu de « J+… »');
});

// ── Lot 2 : « Seuils d'absence » ───────────────────────────────────────────────────────────────────────────────────

const SEUILS = 'AttendanceThresholdsPage.vue';

test('M10 : la page dit le dernier et le prochain calcul, lus sur le serveur', () => {
  const g = gabarit(page(SEUILS));
  assert.match(g, /\{\{\s*data\.schedule_note\s*\}\}/, 'le dernier et le prochain calcul ne sont pas dits');
});

test('M10 : une revue dit son programme, sa période et quand elle a été ouverte, comme la maquette', () => {
  const g = gabarit(page(SEUILS));
  assert.match(g, /rv\.group_label/, 'la revue ne dit pas son programme et sa période');
  assert.match(g, /\{\{\s*rv\.opened_label\s*\}\}/, 'la revue ne dit pas quand elle a été ouverte');
  assert.doesNotMatch(g, /semestre du \{\{/, 'la ligne de la revue n’est pas celle de la maquette validée');
});

// ── Lot 5 : la porte des pages, la page papier ─────────────────────────────────────────────────────────────────────

const composant = (chemin) => readFileSync(new URL(`../src/${chemin}`, import.meta.url), 'utf8');

test('H1 : la porte recalcule sa page quand la route change, et la clé par elle', () => {
  const src = composant('components/attendance/AttendancePageGate.vue');
  const s = script(src);
  assert.doesNotMatch(s, /const\s+Inner\s*=\s*defineAsyncComponent\(/, 'la page de la porte est figée à sa création');
  assert.match(s, /const\s+Inner\s*=\s*computed\(/, 'la page de la porte ne suit pas la route');
  assert.match(gabarit(src), /<component\s+:is="Inner"[^>]*\s:key="(?:props\.)?page"/, 'la page n’est pas clée par sa route');
});

const PAPIER = 'AttendancePaperPage.vue';

test('H2 : un acte refusé de la page papier se dit sans « Réessayer » ni rechargement', () => {
  const src = page(PAPIER);
  const s = script(src);
  for (const nom of ['handleScanFileChange', 'printSheet', 'openPrintableHtml', 'submitRows']) {
    const c = corps(s, nom);
    assert.doesNotMatch(c, /(?<!action)[Ee]rror\.value\s*=/, `${nom} écrit dans l’erreur de lecture, qui recharge la feuille`);
    assert.match(c, /actionError\.value\s*=/, `${nom} ne dit pas son refus`);
  }
  const g = gabarit(src);
  const alerte = g.match(/<AlertBlock\b[^>]*\bv-if="actionError"[^>]*>/);
  assert.ok(alerte, 'aucune alerte pour un acte refusé');
  assert.doesNotMatch(alerte[0], /action-label|on-action|:retry/, 'l’acte refusé offre « Réessayer »');
});

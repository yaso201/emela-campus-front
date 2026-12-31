// S2 — MANDAT-42, lot 4 (Q-39-17, Q-39-18) — « Faire l'appel ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findStaticRoute, routeAdmits } from '../src/router/routes.js';
import { avantRelecture, compter, ditTotaux, imageDuCarre, ETATS } from '../src/components/attendance/appel.js';
import { telechargement } from '../src/components/attendance/format.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const ecran = lire('components/attendance/AppelSeance.vue');
const usage = lire('components/attendance/appel.js');

test('l’enseignant y entre, personne d’autre ; le menu y mène', () => {
  const r = findStaticRoute('/appel');
  assert.deepEqual(['student', 'dossier', 'instructor', 'candidate', 'director', 'generic', 'employee'].filter((p) => routeAdmits(r, p)), ['instructor']);
  assert.match(lire('pages/AttendancePaperPage.vue'), /<RouterLink v-if="profile\.profile === 'instructor'" to="\/appel"/);
});

test('le carré se relit avant de périmer, et au plus tard toutes les dix secondes', () => {
  assert.deepEqual([{ reste: 28 }, { reste: 9 }, { reste: 4 }, { reste: 0 }, null].map(avantRelecture), [10, 10, 5, 1, 10]);
  assert.match(usage, /if \(ouverte !== schedule\) return;/); // une lecture tardive n'écrase pas une autre séance
  assert.match(usage, /onBeforeUnmount\(\(\) => \{ clearTimeout\(minuterie\)/);
});

test('le carré est une image, jamais du HTML', () => {
  assert.equal(imageDuCarre('<svg onload="x"/>'), 'data:image/svg+xml;charset=utf-8,%3Csvg%20onload%3D%22x%22%2F%3E');
  assert.equal(imageDuCarre(''), '');
  assert.doesNotMatch(ecran, /v-html/);
});

test('le compte du groupe et la phrase de fin', () => {
  const groupe = [{ statut: 'Present' }, { statut: 'Present' }, { statut: 'Leave' }, { statut: null }];
  assert.deepEqual(compter(groupe), { total: 4, presents: 2, conges: 1, restent: 1 });
  assert.equal(compter().total, 0);
  assert.equal(ditTotaux({ present: 1, absent: 2, leave: 0 }), '1 présent, 2 absents');
  assert.equal(ditTotaux({ present: 12, absent: 0, leave: 3 }), '12 présents, 0 absent, 3 en congé');
});

test('chaque geste a son point d’entrée ; un refus rendu en réponse se dit comme un refus', () => {
  for (const nom of ['list_my_sessions', 'get_roll_call', 'mark_student', 'close_roll_call']) assert.match(usage, new RegExp(`attendance\\.roll_call\\.${nom}'`));
  assert.match(usage, /campus_services\.open_attendance_qr_session'/);
  assert.match(usage, /if \(rendu\?\.status === 'error'\) throw new Error\(rendu\.message\);/);
});

test('terminer se confirme et dit combien seront absents ; seule une présence marquée à la main se retire', () => {
  assert.match(ecran, /v-else-if="!aConfirmer"[^>]*@click="aConfirmer = true"/);
  assert.match(ecran, /compte\.restent/);
  assert.match(ecran, /e\.statut === 'Present' && e\.a_la_main" type="button"/);
});

test('terminée, la séance a sa feuille : produite une fois, puis ouverte', () => {
  assert.match(usage, /attendance_pdf\.generate_attendance_pdf'/);
  assert.match(ecran, /<a v-if="appel\.feuille" :href="telechargement\(appel\.feuille\.file_url\)"[\s\S]{0,260}<button v-else type="button"[^>]*@click="produire\(choisie\)"/);
});

test('un fichier privé se télécharge par l’API : l’adresse directe renvoie l’enseignant à l’accueil', () => {
  assert.equal(telechargement('/private/files/a b.pdf'), '/api/method/download_file?file_url=%2Fprivate%2Ffiles%2Fa%20b.pdf');
  for (const autre of ['https://exemple.test/x.pdf', '/files/x.pdf', '', null]) assert.equal(telechargement(autre), null);
  assert.doesNotMatch(lire('pages/AttendancePdfPage.vue'), /:href="row\.file_url"/);
});

test('un appel resté ouvert se retrouve, avec son jour', () => {
  const ecran = lire('components/attendance/AppelSeance.vue');
  assert.match(ecran, /v-for="x in seances\.restees_ouvertes"/);
  assert.match(ecran, /formatDay\(x\.date\)/);
});

test('chaque état d’une séance a son nom', () => {
  for (const etat of ['a_venir', 'a_ouvrir', 'en_cours', 'terminee', 'passee', 'annulee']) assert.ok(ETATS[etat]);
});

test('l’enseignant sait dire à ses étudiants comment lire le carré', () => {
  assert.match(lire('components/attendance/AppelSeance.vue'), /L’étudiant le vise avec l’appareil photo de son téléphone/);
});

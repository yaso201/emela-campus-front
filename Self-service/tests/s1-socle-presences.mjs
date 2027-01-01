// S1 — MANDAT-39, lot 21 (E-39-20) : l'étudiant lit ses présences, séance par séance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decompte, lireSeance, parMois } from '../src/components/attendance/historique.js';
import { findStaticRoute, routeAdmits, PROFILES } from '../src/router/routes.js';
import { SIDE_NAV_ITEMS } from '../src/components/layout/navItems.js';

const e = (x) => ({ course_schedule: null, date: '2026-12-10', consolidated_status: 'present', source: 'mode_a_only', mode_a_status: 'Present',
  mode_a_record: 'EDU-ATT-1', mode_b_scan: null, leave_application: null, course_name: 'Algèbre', from_time: '08:00:00', to_time: '10:00:00',
  room_name: 'Amphi A', instructor_name: 'P. Essai', late: false, to_justify: false, ...x });
const historique = { entries: [e({}), e({ mode_a_record: 'EDU-ATT-2', late: true }), e({ mode_a_record: 'EDU-ATT-3', date: '2026-11-20', consolidated_status: 'absent', to_justify: true }),
  e({ mode_a_record: 'EDU-ATT-4', date: '2026-11-19', consolidated_status: 'leave' })],
summary: { total_sessions: 4, present: 2, absent: 1, leave: 1, to_review: 0, scanned_only: 0, presence_rate: 0.5 } };

test('une séance se lit : le module, l’heure, qui et où, jamais un identifiant', () => {
  const s = lireSeance(e({}));
  assert.equal(s.module, 'Algèbre');
  assert.match(s.quand, /10 déc.* · 8 h–10 h/);
  assert.equal(s.ou, 'P. Essai · Amphi A');
  const nue = lireSeance(e({ course_name: null, from_time: null, room_name: null, instructor_name: null }));
  assert.deepEqual([nue.module, nue.ou], ['Séance sans module', '']);
  assert.doesNotMatch(nue.quand, /EDU|—/);
});

test('chaque état a son mot ; le retard et la contradiction se disent', () => {
  const mot = (x) => lireSeance(e(x)).libelle;
  assert.deepEqual(['present', 'absent', 'leave', 'to_review', 'scanned_only'].map((c) => mot({ consolidated_status: c })),
    ['Présent', 'Absent', 'Absence justifiée', 'À vérifier', 'Signature reçue']);
  assert.equal(mot({ late: true }), 'Présent, en retard');
  assert.match(lireSeance(e({ consolidated_status: 'to_review' })).note, /scolarité/);
});

test('par mois, et les absences seules', () => {
  assert.deepEqual(parMois(historique).map((m) => [m.titre, m.seances.length]), [['décembre 2026', 2], ['novembre 2026', 2]]);
  const abs = parMois(historique, { absences: true });
  assert.deepEqual(abs.map((m) => m.seances.map((s) => s.aJustifier)), [[true, false]]);
  assert.deepEqual(parMois(null), []);
});

test('le décompte est celui du serveur ; un compte nul ne s’affiche pas', () => {
  assert.deepEqual(decompte(historique).map((c) => [c.libelle, c.nombre]), [['Présences', 2], ['Absences', 1], ['Absences justifiées', 1]]);
  assert.equal(decompte(historique)[0].detail, 'dont 1 en retard');
  assert.deepEqual(decompte(null), []);
});

test('la page est au seul étudiant, au menu comme à la route ; elle dit l’attente, l’échec, le vide', () => {
  assert.deepEqual(PROFILES.filter((p) => routeAdmits(findStaticRoute('/mes-presences'), p)), ['student']);
  assert.deepEqual(SIDE_NAV_ITEMS.find((i) => i.to === '/mes-presences').profiles, ['student']);
  const page = readFileSync(new URL('../src/pages/MesPresencesPage.vue', import.meta.url), 'utf8');
  assert.match(page, /attendance_reconciliation\.get_attendance_history/);
  for (const etat of ['BlockSkeleton', 'BlockError', 'EmptyState', ':retry=']) assert.ok(page.includes(etat), etat);
});

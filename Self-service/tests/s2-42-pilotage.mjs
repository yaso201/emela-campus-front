// S2 — MANDAT-42, lot 5 (DEC-396) — les pages de pilotage des présences.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  couleurStatut, ditDetails, libelleEcart, libelleGravite, libelleSignal, libelleStatut, pluriel,
} from '../src/components/attendance/pilotage.js';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const PAGES = ['Kpi', 'Antifraud', 'SyncAnomalies', 'Pdf', 'Compliance', 'Observability'].map((n) => `pages/Attendance${n}Page.vue`);

test('les codes du serveur deviennent des mots ; un code neuf reste lisible', () => {
  assert.deepEqual(['Open', 'Warning Issued', 'Replayed'].map(libelleStatut), ['Ouverte', 'Avertissement donné', 'Rejouée']);
  assert.equal(libelleGravite('Critical'), 'Critique');
  assert.equal(libelleSignal('overlapping_sessions'), 'Présent à deux séances en même temps');
  assert.equal(libelleEcart('missing_student_attendance'), 'Présence signée, jamais enregistrée');
  assert.equal(libelleSignal('un_code_neuf'), 'un code neuf');
  assert.deepEqual(['Open', 'Escalated', 'Resolved', 'Ignored', '?'].map(couleurStatut), ['open', 'compensated', 'validated', 'closed', 'pending']);
});

test('les listes proposées par chaque page ont toutes leur mot', () => {
  const codes = (page, nom) => [...lire(page).match(new RegExp(`const ${nom} = \\[([^\\]]*)\\]`))[1].matchAll(/'([\w ]+)'/g)].map((m) => m[1]);
  for (const c of codes('pages/AttendanceAntifraudPage.vue', 'patternOptions')) assert.notEqual(libelleSignal(c), c.replaceAll('_', ' '), c);
  for (const c of codes('pages/AttendanceSyncAnomaliesPage.vue', 'typeOptions')) assert.notEqual(libelleEcart(c), c.replaceAll('_', ' '), c);
  for (const p of ['Antifraud', 'SyncAnomalies']) for (const c of codes(`pages/Attendance${p}Page.vue`, 'statusOptions')) assert.notEqual(libelleStatut(c), c, c);
});

test('les détails : les faits se lisent, les identifiants techniques se comptent ou se taisent', () => {
  assert.equal(ditDetails({ event_ids: ['a', 'b'], row_status: 'Absent', event_type: 'student_signature_received' }), '2 traces · Enregistré : Absent');
  assert.equal(ditDetails({ students: ['E1', 'E2', 'E3', 'E4'], student_count: 4, signal_policy: 'weak' }), 'Étudiants : E1, E2, E3, et 1 de plus');
  assert.equal(ditDetails({ fingerprints: ['f'], signal_policy: 'weak' }), 'Pas d’autre précision');
  assert.equal(ditDetails(null), 'Pas d’autre précision');
  assert.deepEqual([0, 1, 2].map((n) => pluriel(n, 'revue', 'revues')), ['0 revue', '1 revue', '2 revues']);
});

test('chaque geste du serveur a son bouton, offert à qui en a le droit', () => {
  const kpi = lire(PAGES[0]), fraude = lire(PAGES[1]), ecarts = lire(PAGES[2]), purge = lire('components/attendance/ConservationPresences.vue');
  assert.match(kpi, /attendance_kpi\.run_leave_threshold_alerts'/);
  assert.match(kpi, /v-if="dashboard\?\.can_send_alerts && aAvertir"/);
  assert.match(fraude, /attendance_antifraud\.run_attendance_antifraud_detection'/);
  assert.match(fraude, /v-if="dashboard\?\.can_run_detection"/);
  assert.equal(fraude.match(/v-if="row\.actions\.includes\('Escalate'\)"/g).length, 2);
  assert.match(ecarts, /attendance_sync_reconciliation\.run_attendance_sync_reconciliation'/);
  assert.match(ecarts, /v-if="dashboard\?\.can_reconcile"/);
  assert.match(lire(PAGES[4]), /<ConservationPresences \/>/);
  assert.match(purge, /get_attendance_retention_policy`/);
  assert.match(purge, /run_attendance_retention_purge`/);
});

test('on ne supprime qu’après avoir compté et confirmé', () => {
  const purge = lire('components/attendance/ConservationPresences.vue');
  assert.match(purge, /v-if="compte && aSupprimer"[^>]*@click="confirme = true"/);
  assert.equal(purge.match(/passer\(false\)/g).length, 1);
  assert.match(purge, /<GesteNote v-if="confirme"[^>]*danger[\s\S]*?@valider="passer\(false\)"/);
});

test('un compte borné choisit parmi ses groupes', () => {
  assert.match(lire(PAGES[0]), /<select v-if="mesGroupes\.length" v-model="filters\.student_group"/);
});

test('ni boîte du navigateur, ni mot anglais à l’écran', () => {
  assert.match(lire(PAGES[3]), /'Cachet officiel' : 'Cachet provisoire'/);
  for (const p of PAGES) {
    const source = lire(p);
    assert.doesNotMatch(source, /window\.(prompt|confirm|alert)/, p);
    assert.doesNotMatch(source.slice(source.indexOf('<template>')).replace(/\{\{[^}]*\}\}|="[^"]*"/g, ''), /\b(KPI|Pattern|Hash|Queue|Stale|heartbeat|leave|Reporting|fingerprint)\b/i, p);
  }
});

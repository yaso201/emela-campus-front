// tests/s1-socle-presences.mjs — S1, MANDAT-39 lots 13 et 14 : le PIN oublié d'un enseignant, et le remplaçant d'une séance de présence, et sa création.
//   Exécution : `node --test tests/s1-socle-presences.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as P from '../src/views/administration/presence.js';
import * as E from '../src/views/administration/enseignant.js';
import * as M from '../src/api/mock/socle.js';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const permis = { useSession: () => ({ can: () => true }) };

test('le PIN : proposé pour un PIN posé, d’un enseignant en fonction qui a un compte', () => {
  const e = { is_active: 1, user: 'x', pin_status: 'Active', pin_label: 'actif', instructor_name: 'A B' };
  assert.equal(E.pinReinitialisable(e), true);
  for (const autre of [{ pin_status: null }, { pin_status: 'Reset Required' }, { pin_status: 'Disabled' }, { user: null }, { is_active: 0 }]) {
    assert.equal(E.pinReinitialisable({ ...e, ...autre }), false, JSON.stringify(autre));
  }
  assert.equal(E.etatDuPin({ ...e, pin_label: 'verrouillé' }), 'PIN verrouillé');
  assert.match(E.textePin(e), /Mon code PIN/);
});

test('PIN oublié : confirmé, posé au serveur, la liste relue ; un refus reste dans la fenêtre', async () => {
  const joues = []; let refuse = true;
  const ligne = { name: 'ENS-1', instructor_name: 'A B', is_active: 1, user: 'x', pin_status: 'Active', pin_label: 'actif' };
  const { l, lire } = await jouerEcran('views/administration/EnseignantsView.vue', {
    'useSession.js': permis,
    'socle.js': { listTeachers: async () => { joues.push('lire'); return { items: [{ ...ligne }] }; },
      resetTeacherPin: async (t) => { joues.push('pin ' + t); if (refuse) throw new Error('Trop de tentatives.'); ligne.pin_status = 'Reset Required'; } },
  });
  l.demanderPin(lire('items')[0]);
  await l.reinitialiserPin();
  assert.equal(lire('formError'), 'Trop de tentatives.');
  assert.ok(lire('pinDe'), 'la fenêtre s’est fermée sur un refus');
  refuse = false;
  await l.reinitialiserPin();
  assert.deepEqual(joues, ['lire', 'pin ENS-1', 'pin ENS-1', 'lire']);
  assert.equal(lire('pinDe'), null);
  assert.match(lire('done'), /A B est réinitialisé/);
  assert.equal(lire('items')[0].pin_status, 'Reset Required');
});

test('un remplacement se désigne, se relit, et le succès dit ce que le serveur a rendu', async () => {
  const demandes = [];
  const { l, lire } = await jouerEcran('views/administration/SeancesPresenceView.vue', {
    'useSession.js': permis,
    'socle.js': { listAttendanceSessions: async (p) => { demandes.push(p); return M.listAttendanceSessions(p); },
      listReplacementCandidates: async (name) => M.listReplacementCandidates({ attendance_session: name }),
      assignReplacementTeacher: async (p) => M.assignReplacementTeacher({ attendance_session: p.session, replacement_instructor: p.instructor, reason: p.reason }) },
  });
  assert.deepEqual(demandes[0], { date_from: P.jourISO(), date_to: P.jourISO(new Date(), 6) });
  const s = lire('items').find((x) => x.name === 'SEA-0002');
  await l.ouvrir(s);
  const [titulaire, qui] = lire('champs');
  assert.equal(titulaire.initial, 'Yao Modèle');
  assert.deepEqual(qui.options.map((o) => o.label), ['Sena Exemple — déjà en séance à cette heure']);
  assert.ok(qui.live({ replacement: 'Sena Exemple' }) && !qui.live({ replacement: '' }));
  await l.designer({ replacement: 'Sena Exemple', reason: 'Titulaire souffrant' });
  assert.equal(lire('choix'), null);
  assert.match(lire('fait'), /^Sena Exemple remplace Yao Modèle : Bases de données, L1 Informatique A, /);
  assert.equal(lire('items').find((x) => x.name === 'SEA-0002').replacement_reason, 'Titulaire souffrant');
  // Changer les dates relit, et retire un succès qui ne parle plus de l'écran.
  lire('dates').date_to = lire('dates').date_from;
  await calme();
  assert.equal(lire('fait'), '');
  assert.ok(lire('items').every((x) => x.session_date === P.jourISO()));
});

test('un refus de désignation reste dans la fenêtre, et rien n’est relu', async () => {
  let lectures = 0;
  const { l, lire } = await jouerEcran('views/administration/SeancesPresenceView.vue', {
    'useSession.js': permis,
    'socle.js': { listAttendanceSessions: async (p) => { lectures += 1; return M.listAttendanceSessions(p); },
      listReplacementCandidates: async (name) => M.listReplacementCandidates({ attendance_session: name }),
      assignReplacementTeacher: async () => { throw new Error('Un remplaçant ne se désigne que sur une séance prévue ou ouverte.'); } },
  });
  await l.ouvrir(lire('items')[0]);
  await l.designer({ replacement: 'Yao Modèle' });
  assert.match(lire('formError'), /prévue ou ouverte/);
  assert.ok(lire('choix'));
  assert.equal(lectures, 1);
});

test('une liste qui ne se lit pas dit sa cause, et une relecture en échec ne nomme pas l’ancien remplaçant', async () => {
  let panne = false; const ancien = { ...M.listAttendanceSessions({ date_from: P.jourISO(), date_to: P.jourISO() }).items[0], replacement: 'A', replacement_name: 'A' };
  const { l, lire } = await jouerEcran('views/administration/SeancesPresenceView.vue', {
    'useSession.js': permis,
    'socle.js': { listAttendanceSessions: async () => { if (panne) throw new Error('62 jours au plus à la fois.'); return { items: [ancien], date_from: P.jourISO(), date_to: P.jourISO() }; },
      listReplacementCandidates: async () => ({ session: ancien, items: [] }), assignReplacementTeacher: async () => { panne = true; } },
  });
  await l.ouvrir(ancien);
  await l.designer({ replacement: 'B' });
  assert.equal(lire('fait'), 'Le remplaçant est désigné.');
  assert.equal(lire('error').message, '62 jours au plus à la fois.');
  assert.match(src('views/administration/SeancesPresenceView.vue'), /state === 'error' \? \(error\?\.message/);
  lire('dates').date_from = '2031-03-03'; await calme();
  assert.equal(lire('dates').date_to, '2031-03-09');
});

test('un motif trop long se refuse avant l’envoi : le serveur le couperait sans le dire', () => {
  const [, , motif] = P.champsRemplacement({ session: {}, items: [] });
  assert.equal(motif.live({ reason: 'x'.repeat(P.MOTIF_MAX) }), null);
  assert.equal(motif.live({ reason: 'x'.repeat(P.MOTIF_MAX + 1) }).tone, 'error');
});

test('les états et les dates se lisent en français', () => {
  assert.deepEqual(['Planned', 'Open', 'Closed', 'Consolidated', 'To Review'].map((s) => P.pastille(s).label), ['Prévue', 'Ouverte', 'Fermée', 'Consolidée', 'À revoir']);
  assert.equal(P.jourLu('2031-03-03'), 'lundi 3 mars');
  assert.equal(P.jourISO(new Date(2026, 11, 30), 6), '2027-01-05');
  assert.match(P.sousTitre({ items: [1, 2], date_from: '2031-03-03', date_to: '2031-03-04', truncated: true }), /premières séances.*resserrez/);
});

test('l’écran est ouvert aux porteurs de la clé de l’acte', () => {
  assert.match(src('nav.js'), /view: 'SeancesPresenceView', need: 'assign:replacement'/);
});

test('qui n’a pas la file « À traiter » arrive sur son premier écran', async () => {
  const Vue = await import('vue'); const R = await import('../src/composables/useResource.js');
  globalThis.window = globalThis.window || { innerWidth: 1366, addEventListener() {}, location: {} };
  const ouvrir = async (cles) => {
    const vers = []; const route = Vue.reactive({ path: '/a-traiter', fullPath: '/a-traiter', name: 'queue' });
    const can = (k) => cles.includes(k); const oui = Vue.ref(true); const rien = Vue.ref(null);
    const { lire } = await jouerEcran('App.vue', {
      'vue-router': { useRoute: () => route, useRouter: () => ({ replace: (p) => { vers.push(p); route.path = p; }, push() {} }) },
      'useSession.js': { useSession: () => ({ person: rien, roles: rien, spaces: rien, open: async () => {}, can, ready: oui, failure: rien }) },
      'useAcademicContext.js': { useAcademicContext: () => ({ year: rien, term: rien, note: rien, params: Vue.ref({}), ready: oui, load: async () => {}, setYear() {}, setTerm() {}, years: rien, yearTerms: rien, candidateTerms: rien, needsTermChoice: rien, failure: rien, denied: Vue.ref(false) }),
        coquilleReglee: () => true, relireApresRefus: async () => {}, sessionFailurePhrase: () => '' },
      'useResource.js': R, 'session.js': {}, 'queues.js': { workQueueCounts: async () => ({ total: 0 }) },
    });
    return { vers, barre: lire('navGroups').flatMap((g) => g.items).map((i) => i.key), prete: lire('coquillePrete') };
  };
  const pa = await ouvrir(['assign:replacement']);
  assert.deepEqual(pa.vers, ['/presences/seances']);
  assert.ok(pa.barre.includes('presences') && !pa.barre.includes('queue') && pa.prete);
  for (const cles of [['read:structure', 'assign:replacement'], ['grant_role'], []]) {
    const o = await ouvrir(cles);
    assert.deepEqual(o.vers, [], cles.join());
    assert.ok(o.barre.includes('queue'), cles.join());
  }
});

// S2 — MANDAT-42, lot 4 (DEC-393, E-42-6)
test('une liste vide dit d’où naît une séance de présence', () => {
  const ecran = src('views/administration/SeancesPresenceView.vue');
  assert.match(ecran, /Publier une séance au planning crée la sienne/);
  assert.doesNotMatch(ecran, /n’en crée pas/);
});

test('créer depuis le planning : proposées, créées, relues ; un refus reste dans la fenêtre', async () => {
  let refuse = true; const lectures = [];
  const { l, lire } = await jouerEcran('views/administration/SeancesPresenceView.vue', {
    'useSession.js': permis,
    'socle.js': { listAttendanceSessions: async (p) => { lectures.push(p); return M.listAttendanceSessions(p); }, listPlannedSessions: async (p) => M.listPlannedSessions(p),
      createAttendanceSessions: async (schedules) => { if (refuse) throw new Error('Sa séance de présence existe déjà.'); return M.createAttendanceSessions({ schedules }); } },
  });
  await l.proposer();
  assert.deepEqual(lire('planning').items.map((s) => !!s.refusal), [false, false, true]);
  await l.creer(['EDU-CSH-0101']);
  assert.equal(lire('formError'), 'Sa séance de présence existe déjà.');
  assert.ok(lire('planning') && lectures.length === 1);
  refuse = false;
  await l.creer(['EDU-CSH-0101']);
  assert.equal(lire('planning'), null);
  assert.match(lire('fait'), /^La séance de présence est créée : Algorithmique, L1 Informatique A, /);
  assert.ok(lire('items').some((s) => s.name === 'EDU-CSH-0101' && s.replaceable));
  await l.proposer();
  assert.ok(!lire('planning').items.some((s) => s.name === 'EDU-CSH-0101'), 'une séance créée se propose encore');
});

test('« Toutes » ne prend que ce qui peut se créer', async () => {
  const rendu = M.listPlannedSessions({ date_from: P.jourISO(), date_to: P.jourISO(new Date(), 6) });
  const { lire } = await jouerEcran('views/administration/DepuisLePlanning.vue', {}, { rendu });
  assert.ok(lire('libres').length && lire('libres').every((s) => !s.refusal));
  assert.equal(lire('toutes'), false);
  assert.match(P.phrasePlanning({ ...rendu, items: [] }), /rattrapage se pose d’abord au planning/);
  assert.equal(P.libelleCreer(3), 'Créer 3 séances');
});

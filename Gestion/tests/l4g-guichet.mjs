// tests/l4g-guichet.mjs — le bouton « rejouer » du guichet S-16 (MANDAT-20, L4-G, E5 ; D7 de VERDICT-MANDAT-20-STOP-V0).
//
// 1. La carte : les deux chemins du guichet sont dans `server-signatures.json`, avec leurs paramètres.
// 2. Le module d'appel : la lecture vise `list_failed_integrations` sur le seul flux `admission_inscription` ; l'acte
//    vise `replay_admission_inscription` avec `integration_log`, et rien d'autre ; les deux passent par le simulacre
//    (le point d'appel unique) et rendent la forme que l'écran lit.
// 3. Les adaptateurs purs, sur les QUATRE formes du serveur : un refus du pont ; accepté et cascade jouée (created,
//    partial, rejected : le journal DE LA CASCADE) ; déjà inscrit, cascade lue (en_reprise, absent) ; une forme inconnue.
// 4. Les contrats de source de la vue, que l'audit ne voit pas : le chargement RÉACTIF au droit (`watch(() =>
//    can('write:groups') …, { immediate: true })`, jamais dans `onMounted`), l'issue dite par `outcome` (jamais par
//    `status`), la confirmation `alertdialog` avec son propre « Annuler », le refus gardé local (`localDenial`), la
//    section et son bouton sous le seul `can('write:groups')`, « Rien n'a été rejoué » réservé au 4xx.
// 5. La revue adversariale du front (10/12) : en erreur, les tables disent l'erreur et non la phrase de l'état vide ;
//    le badge « À reprendre » compte aussi les refus du pont ; une liste pleine (LISTE_LIMITE) le dit ; une issue sans
//    journal ni dossier ne s'écrit pas « null ».
//   Exécution : `node --test tests/l4g-guichet.mjs` (mord sur `2beb64e` : les exports n'existent pas). Le `package.json`
//   n'est pas dans le write-set du mandat : pas de script `npm test` — la ligne ci-dessus est la commande.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  admissionReplayToOutcome, failedIntegrationToRow, listAdmissionRefusals, replayAdmissionInscription,
} from '../src/api/groups.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const EN = 'portal_app.api.academic.enrollment_mgmt.';

// Le simulacre lit `location.search` (la bascule `?simulate=`) : sous node, une adresse vide.
globalThis.location ??= { search: '' };

/* ── 1. La carte ───────────────────────────────────────────────────────────── */

test('la carte des signatures porte les deux chemins du guichet, avec leurs paramètres', () => {
  const map = JSON.parse(src('api/server-signatures.json'));
  assert.deepEqual(map[EN + 'list_failed_integrations'], ['object_type', 'limit']);
  assert.deepEqual(map[EN + 'replay_admission_inscription'], ['integration_log']);
});

/* ── 2. Le module d'appel ──────────────────────────────────────────────────── */

test('la lecture vise list_failed_integrations sur le seul flux admission_inscription', () => {
  const source = src('api/groups.js');
  assert.match(source, /call\(ENROLL \+ 'list_failed_integrations', \{ object_type: 'admission_inscription', limit: p\.limit \|\| 50 \}\)/);
});

test('l’acte vise replay_admission_inscription avec integration_log, et rien d’autre', () => {
  const source = src('api/groups.js');
  assert.match(source, /call\(ENROLL \+ 'replay_admission_inscription', \{ integration_log: p\.integration_log \}\)\.then\(admissionReplayToOutcome\)/);
});

test('par le point d’appel (simulacre), la lecture rend { count, items[] } en lignes d’écran', async () => {
  const d = await listAdmissionRefusals();
  assert.equal(d.count, d.items.length);
  assert.ok(d.items.length >= 1, 'le simulacre porte au moins un refus du pont');
  const row = d.items[0];
  assert.deepEqual(Object.keys(row).sort(),
    ['failure_kind', 'id', 'last_attempt', 'log_status', 'replayable', 'status', 'subtitle', 'title'].sort());
  assert.equal(row.log_status, 'Rejeté');
  assert.equal(row.status, 'renvoyee');
  assert.equal(row.replayable, true);
});

test('par le point d’appel (simulacre), le rejeu rend une issue lue par l’adaptateur', async () => {
  const issue = await replayAdmissionInscription({ integration_log: 'LOG-2027-0452' });
  assert.equal(issue.outcome, 'traite');
  assert.equal(issue.source, 'cascade');
  assert.ok(issue.log, 'le journal de la cascade est nommé');
});

/* ── 3. Les adaptateurs, sur les quatre formes du serveur ──────────────────── */

test('forme 1 — un refus du pont : rejeté, depuis le pont, son journal et son motif', () => {
  const issue = admissionReplayToOutcome({
    status: 'error', code: 'program_unknown', message: 'Le programme « LIS-X » est inconnu.', field: 'program',
    dossier_id: 'ADM-2027-00412', event_id: 'inscription:ADM-2027-00412', integration_log: 'LOG-2027-0452',
  });
  assert.deepEqual(issue, { outcome: 'rejete', source: 'pont', log: 'LOG-2027-0452',
    message: 'Le programme « LIS-X » est inconnu.', student: null, dossier: 'ADM-2027-00412' });
  const introuvable = admissionReplayToOutcome({ status: 'not_found', code: 'person_not_found', message: 'Personne inconnue.' });
  assert.equal(introuvable.outcome, 'rejete');
  assert.equal(introuvable.log, null);
});

test('forme 2 — accepté, cascade jouée : created → traité, partial → partiel, rejected → rejeté depuis la cascade', () => {
  const base = { status: 'created_and_ins', dossier_id: 'ADM-2027-00412', student: 'E27P500412A' };
  const traite = admissionReplayToOutcome({ ...base, cascade: { status: 'created', integration_log: 'LOG-1', errors: [] } });
  assert.deepEqual(traite, { outcome: 'traite', source: 'cascade', log: 'LOG-1', message: '', student: 'E27P500412A', dossier: 'ADM-2027-00412' });
  const partiel = admissionReplayToOutcome({ ...base, cascade: { status: 'partial', integration_log: 'LOG-2', errors: ['Groupe: complet'] } });
  assert.equal(partiel.outcome, 'partiel');
  assert.equal(partiel.log, 'LOG-2');
  assert.equal(partiel.message, 'Groupe: complet');
  const rejete = admissionReplayToOutcome({ status: 'ok', dossier_id: 'ADM-2027-00413', student: null,
    cascade: { status: 'rejected', integration_log: 'LOG-3', errors: ['Student: adresse déjà portée', null] } });
  assert.deepEqual(rejete, { outcome: 'rejete', source: 'cascade', log: 'LOG-3', message: 'Student: adresse déjà portée',
    student: null, dossier: 'ADM-2027-00413' });
});

test('forme 3 — déjà inscrit, cascade lue sur son journal : en_reprise et absent, nommés, sans journal nul', () => {
  const enReprise = admissionReplayToOutcome({ status: 'already_ins', dossier_id: 'ADM-2027-00414', student: 'E27P500414C',
    cascade: { status: 'en_reprise', integration_log: 'LOG-4', errors: [] } });
  assert.equal(enReprise.outcome, 'en_reprise');
  assert.equal(enReprise.log, 'LOG-4');
  const absent = admissionReplayToOutcome({ status: 'already_ins', dossier_id: 'ADM-2027-00415', student: 'E27P500415D',
    cascade: { status: 'absent', integration_log: null, errors: [] } });
  assert.equal(absent.outcome, 'absent');
  assert.equal(absent.log, null);
  assert.equal(absent.student, 'E27P500415D');
});

test('forme 4 — une forme inconnue : issue inconnue, aucun journal nommé', () => {
  assert.deepEqual(admissionReplayToOutcome({ status: 'created_and_ins' }),
    { outcome: 'inconnu', source: null, log: null, message: '', student: null, dossier: null });
  assert.equal(admissionReplayToOutcome(null).outcome, 'inconnu');
  assert.equal(admissionReplayToOutcome({ cascade: { status: 'autre' } }).outcome, 'inconnu');
});

test('une ligne du guichet : le dossier tient lieu de titre, le motif et les tentatives de sous-titre, la pastille du journal', () => {
  const row = failedIntegrationToRow({
    name: 'LOG-2027-0452', status: 'Rejeté', failure_kind: 'critique', attempt_count: 2, replayable: true,
    motive: 'x'.repeat(150), last_attempt: '2027-03-15 08:40:00', source_name: 'ADM-2027-00412',
    pivots: { dossier_id: 'ADM-2027-00412' },
  });
  assert.equal(row.id, 'LOG-2027-0452');
  assert.equal(row.title, 'ADM-2027-00412');
  assert.equal(row.subtitle, 'x'.repeat(137) + '… · 2 tentatives');
  assert.equal(row.status, 'renvoyee');
  assert.equal(row.log_status, 'Rejeté');
  assert.equal(row.replayable, true);
  // Le SERVEUR décide du rejeu (`replayable`, enrollment_mgmt.py) ; l'écran ne déduit rien du statut : un journal
  // « En reprise » est rejouable si le serveur le dit, et sans son mot il n'y a pas de bouton.
  const reprise = failedIntegrationToRow({ name: 'L', status: 'En reprise', source_name: 'ADM-1', pivots: {}, replayable: true });
  assert.equal(reprise.title, 'ADM-1');
  assert.equal(reprise.subtitle, 'Sans motif enregistré');
  assert.equal(reprise.status, 'propose');
  assert.equal(reprise.replayable, true);
  assert.equal(failedIntegrationToRow({ name: 'L2', status: 'Rejeté', source_name: 'ADM-2', pivots: {} }).replayable, false,
    'sans le mot du serveur, pas de bouton');
});

/* ── 4. Les contrats de source de la vue ───────────────────────────────────── */

const view = src('views/EnrollmentView.vue');

test('la seconde table se charge de façon RÉACTIVE au droit, jamais dans onMounted', () => {
  assert.ok(view.includes("watch(() => can('write:groups'), (ok) => ok && loadRefusals(), { immediate: true });"),
    'le déclencheur réactif manque');
  const mounted = (view.match(/onMounted\(\(\) => \{[^}]*\}\);/) || [''])[0];
  assert.ok(mounted, 'onMounted introuvable');
  assert.ok(!mounted.includes('loadRefusals'), 'loadRefusals ne doit pas vivre dans onMounted (can() y est encore faux)');
  assert.ok(!mounted.includes('replayAdmissionInscription'), 'un acte d’écriture dans un cycle de vie');
});

test('la lecture garde son refus pour elle (localDenial) et le rend comme un chargement, pas comme une panne', () => {
  assert.ok(view.includes('useResource(listAdmissionRefusals, { localDenial: true })'));
  assert.ok(view.includes(":state=\"refusalsState === 'denied' ? 'loading' : refusalsState\""));
});

test('la section et son bouton n’existent que sous can(\'write:groups\')', () => {
  const start = view.indexOf('<section v-if="can(\'write:groups\')" class="mt-6" data-guichet="refus-du-pont">');
  const end = view.indexOf('</section>', start);
  assert.ok(start > 0 && end > start, 'la section du guichet manque');
  const section = view.slice(start, end);
  assert.ok(section.includes('@click="replayFor = r">Rejouer…</button>'), 'le bouton « Rejouer… » manque');
  assert.ok(section.includes('@click="runAdmissionReplay(replayFor)">Rejouer</button>'), 'le bouton de confirmation manque');
  // Hors de la section, aucun bouton de rejeu du pont.
  assert.ok(!view.replace(section, '').includes('runAdmissionReplay(replayFor)'));
});

test('la confirmation est un alertdialog avec son propre « Annuler » (Q8), et il y en a une par acte', () => {
  const dialogs = view.split('role="alertdialog"').length - 1;
  assert.equal(dialogs, 2, 'deux confirmations : la complétion pédagogique et le rejeu du pont');
  assert.ok(view.includes('@click="replayFor = null">Annuler</button>'));
});

test('l’issue se dit par outcome, jamais par status', () => {
  assert.ok(view.includes('ISSUE[issue.outcome]'));
  assert.ok(!view.includes('issue.status'));
  for (const key of ['traite', 'partiel', 'rejete', 'en_reprise', 'absent', 'inconnu']) {
    assert.ok(new RegExp('\\b' + key + ': \\{ variant:').test(view), 'issue sans bandeau : ' + key);
  }
});

/* ── 5. La revue adversariale du front (10/12) ─────────────────────────────── */

test('en erreur, chaque table dit l’erreur et la phrase du serveur — jamais la phrase de l’état vide', () => {
  assert.ok(view.includes(':state-title="replayBloc.title"') && view.includes(':state-message="replayBloc.message"'));
  assert.ok(view.includes(':state-title="refusalsBloc.title"') && view.includes(':state-message="refusalsBloc.message"'));
  assert.ok(!/\sstate-title="/.test(view), 'un titre d’état fixe subsiste : une panne passerait pour une liste vide');
  assert.ok(view.includes("if (state.value !== 'error') return vide;"));
  assert.ok(view.includes("res.error.value?.message || 'La lecture a échoué.'"));
});

test('le badge « À reprendre » compte les reprises ET les refus du pont ; une liste pleine le dit', () => {
  assert.ok(view.includes('count: replays.value.length + refusals.value.length'));
  assert.ok(view.includes('const LISTE_LIMITE = 50;'));
  assert.ok(view.includes('refusalsRes.load({ limit: LISTE_LIMITE })') && view.includes('replayRes.load({ limit: LISTE_LIMITE })'));
  assert.ok(view.includes('v-if="refusals.length >= LISTE_LIMITE"') && view.includes('v-if="replays.length >= LISTE_LIMITE"'));
  assert.ok(!/limit: 50 \}/.test(view), 'une limite en dur subsiste dans la vue');
});

test('une issue sans journal ni dossier ne s’écrit pas « null »', () => {
  // Les textes de l'ISSUE vivent dans la vue (le write-set n'ouvre pas de module pour eux) ; ce sont des fonctions
  // pures : le bloc `const ISSUE = { … };` est extrait de la source et évalué tel quel.
  const start = view.indexOf('const ISSUE = {');
  const end = view.indexOf('\n};', start) + 3;
  assert.ok(start > 0 && end > start, 'le bloc ISSUE manque');
  const ISSUE = new Function(view.slice(start, end) + ' return ISSUE;')();
  const r = { title: 'ADM-2027-00412' };
  for (const key of Object.keys(ISSUE)) {
    const text = ISSUE[key].text({ outcome: key, source: key === 'rejete' ? 'cascade' : null, log: null, message: '',
      student: null, dossier: null }, r);
    assert.ok(!/null|undefined/.test(text), key + ' : « ' + text + ' »');
  }
  assert.ok(ISSUE.traite.text({ dossier: null, student: null, log: null }, r).includes('ADM-2027-00412'), 'le dossier retombe sur la ligne');
  assert.equal(ISSUE.rejete.text({ source: 'pont', message: '', log: null }, r), 'Refusé par le pont.');
  assert.equal(ISSUE.traite.text({ dossier: 'ADM-1', student: 'E1', log: 'LOG-1' }, r),
    'Le dossier ADM-1 est inscrit (E1) ; journal de la cascade LOG-1.');
});

test('critique de design : une issue qui nomme un journal de la cascade l’ouvre dans le rapport, jamais un journal du pont', () => {
  assert.ok(view.includes("cascade: issue.source === 'cascade' ? issue.log : null"));
  assert.ok(view.includes('v-if="refusalIssue.cascade"'));
  assert.ok(view.includes("@click=\"pickedLog = refusalIssue.cascade; tab = 'report'\">Voir le rapport de la cascade</button>"));
  assert.ok(view.includes('<span v-if="refusals.length"'), 'le titre de la section porte le compte');
});

test('« Rien n’a été rejoué » est réservé au 4xx ; sinon l’issue est inconnue et la liste relue', () => {
  assert.ok(view.includes('err.status >= 400 && err.status < 500'));
  const branch = view.slice(view.indexOf('const refused ='), view.indexOf('} finally {', view.indexOf('const refused =')));
  assert.ok(branch.includes("lead: 'Rien n’a été rejoué.'"));
  assert.ok(branch.includes("lead: 'Résultat inconnu : la liste a été relue.'"));
  const after = view.slice(view.indexOf('} finally {', view.indexOf('const refused =')));
  assert.ok(after.includes('loadRefusals();') && after.includes('loadReplays();'), 'les deux listes sont relues');
});

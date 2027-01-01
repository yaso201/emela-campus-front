// tests/s2-41-lot22.mjs — S2, MANDAT-41, lot 22 : petits écarts trouvés en jouant la boucle à l'écran.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { racine, texteRendu } from './s1-structure-ecran.mjs';
import { adaptPlan } from '../src/api/service.js';

const src = (f) => readFileSync(path.join(racine, f), 'utf8');

test('la répartition écrit le code de l’UE tel quel, et ses crédits quand ils sont connus', () => {
  const g = adaptPlan({ lines: [{ name: 'L1', course: 'C1', ue: 'LIS-S1-01', ue_label: 'Fondements', ue_ects: 6, activity_type: 'CM' }],
    missing: [{ course: 'C2', ue: 'LIS-S1-02', ue_label: 'Réseaux', activity_type: 'TD', target_hours: 10 }, { course: 'C3', ue: null, ue_label: null, activity_type: 'TD', target_hours: 4 }] }).groups;
  assert.deepEqual(g.map((x) => [x.code, x.label, x.ects]), [['LIS-S1-01', 'Fondements', 6], ['LIS-S1-02', 'Réseaux', null], ['—', 'Module sans UE', null]]);
  assert.match(src('views/RepartitionView.vue'), /v-if="ue\.ects"> · \{\{ credits\(ue\.ects\) \}\} ECTS/);
});

test('le compte rendu d’un lot s’accorde', async () => {
  const rendu = async (ok, ko) => (await texteRendu('components/BatchReport.vue', { title: 'Publication', okLabel: 'étapes passées', koLabel: 'non publiées', report: { ok, ko, total: ok + ko, lines: [] }, retryable: true, retryLabel: '', footnote: '', orderedLines: [],
    accorder: new Function('return ' + /const accorder = (.*);/.exec(src('components/BatchReport.vue'))[1])(), emit() {} })).replace(/\s+/g, ' ');
  assert.match(await rendu(1, 1), /1 étape passée 1 non publiée 2 traitées/);
  assert.match(await rendu(3, 2), /3 étapes passées 2 non publiées 5 traitées/);
  assert.match(await rendu(1, 1), /Reprendre la ligne en échec/);
});

test('le motif gardé en trace est la phrase du choix, jamais sa clé', async () => {
  const { motifEnClair } = await import('../src/views/motif.js');
  const groupes = [{ options: [{ value: 'absence_titulaire', label: 'Absence de titulaire sur la discipline' }] }, { options: [{ value: 'autre', label: 'Autre — à préciser' }] }];
  assert.equal(motifEnClair(groupes, 'absence_titulaire', 'Poste ouvert.'), 'Absence de titulaire sur la discipline : Poste ouvert.');
  assert.equal(motifEnClair(groupes, 'autre', 'Travaux.'), 'Autre : Travaux.');
  assert.equal(motifEnClair(groupes, 'absence_titulaire', ''), 'Absence de titulaire sur la discipline');
  assert.equal(motifEnClair(groupes, 'inconnu', 'x'), 'inconnu : x');
  for (const v of ['GradeControlView', 'RepartitionValidationView', 'PlanningView', 'StructureView', 'CalendarView']) assert.doesNotMatch(src(`views/${v}.vue`), /\[reason, detail\]|reason \+ ' — '/, v);
});

test('le jury lit la règle du règlement : une unité se compense par ses modules, jamais par le semestre', () => {
  const vue = src('views/DeliberationView.vue');
  assert.doesNotMatch(vue, /par la moyenne du semestre|Compensée par le semestre|atteint 10|toFixed\(1\)/);
  assert.match(vue, /par compensation entre ses modules \(Art\. 23\.1\)/);
  assert.match(vue, /<h1 v-else[^>]*>Jury\{\{ semestreDuJury \}\} — /);
  assert.doesNotMatch(vue.replace(/<!--[\s\S]*?-->/g, ''), /Jury de fin d'année/);
});

test('aucun texte affiché ne parle du serveur ni de la fabrication de l’écran', () => {
  const fichiers = (d) => readdirSync(path.join(racine, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? fichiers(d + '/' + f.name) : f.name.endsWith('.vue') ? [d + '/' + f.name] : []));
  const fautifs = fichiers('views').filter((f) => f !== 'views/AtelierView.vue').flatMap((f) => {
    const s = src(f), t = s.slice(s.indexOf('<template>'), s.lastIndexOf('</template>')).replace(/<!--[\s\S]*?-->/g, '');
    return [...t.matchAll(/>([^<>{}]{6,})</g), ...t.matchAll(/\s(?:text|lead|title|subtitle|footnote|detail-hint)="([^"]{6,})"/g)].map((m) => m[1]).filter((v) => /serveur|acte unitaire|pas de survol|n’est pas un écran vide/i.test(v)).map((v) => f + ' : ' + v.trim().slice(0, 90));
  });
  assert.deepEqual(fautifs, []);
});

test('le jury lit les absences de chaque étudiant, et leur dépassement (DEC-292, C4)', async () => {
  const { direLesAbsences } = await import('../src/views/notes/decisions.js');
  const a = (total_sessions, passage_absence_percent, attendance_exceeded) => direLesAbsences({ attendance_exceeded, attendance: { total_sessions, passage_absence_percent, passage_threshold_percent: 20 } });
  assert.equal(a(24, 12.5, 0), 'Absences : 12,5 % sur 24 séances');
  assert.equal(a(24, 25, 1), 'Absences : 25 % (seuil de 20 % dépassé)');
  assert.equal(a(0, 0, 0), '', 'sans séance comptée, rien : un zéro se lirait comme une assiduité parfaite');
  assert.equal(direLesAbsences({}), '');
  assert.match(src('views/DeliberationView.vue'), /v-if="direLesAbsences\(r\)"/);
  assert.match(src('views/notes/DecisionForm.vue'), /direLesAbsences\(row\)/);
});

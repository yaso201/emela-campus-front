// tests/s1-evaluations.mjs — S1, MANDAT-39 lot 7 : inscrire à une épreuve, modifier son calendrier, valider les moyennes.
//   Exécution : `node --test tests/s1-evaluations.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as E from '../src/views/notes/epreuve.js';
import * as V from '../src/views/notes/moyennes.js';
import { modifications } from '../src/views/administration/modifications.js';
import * as ME from '../src/api/mock/exams.js';
import * as MG from '../src/api/mock/grades.js';

const src = (rel) => readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', rel), 'utf8');
const TYPES = [{ v: 'EXM', l: 'EXM — examen' }];
const EPREUVE = { name: 'EX-1', course: 'INF-204', course_name: 'Programmation', exam_type: 'EXM', exam_modality: 'Écrit', schedule_date: '2026-09-24',
  from_time: '8:00:00', to_time: '10:30:00', room: 'S-1', examiner: 'ENS-9', program: 'LINFO' };
const CHOIX = { rooms: [{ room: 'S-1', room_name: 'Amphi A' }, { room: 'S-2', room_name: 'Salle 2' }], instructors: [{ instructor: 'ENS-1', instructor_name: 'Awa Dossou' }] };
/** Ce que `CharpenteForm` émet en mode `modification`, sans aucun geste. */
const saisieVierge = (champs) => Object.fromEntries(champs.filter((c) => !c.fixed).map((c) => [c.key, c.initial === '' || c.initial == null ? null : c.initial]));

test('le calendrier : rien n’est envoyé si rien n’a changé, et seuls les champs changés partent', () => {
  const champs = E.champsCalendrier(EPREUVE, CHOIX, TYPES, ['Écrit', 'Mixte']);
  const enPlace = E.calendrierEnPlace(EPREUVE);
  const vierge = saisieVierge(champs);
  const libres = champs.filter((c) => !c.fixed);
  assert.equal(modifications(libres, enPlace, vierge), null);      // « 8:00:00 » du serveur et « 08:00 » du champ : la même heure
  assert.deepEqual(modifications(libres, enPlace, { ...vierge, from_time: '09:00', room: null }), { from_time: '09:00', room: null });
});

test('le module ne se change pas ; un surveillant sorti de la liste reste choisi ; l’heure de fin se contrôle', () => {
  const champs = E.champsCalendrier(EPREUVE, CHOIX, TYPES, ['Écrit']);
  assert.equal(champs.find((c) => c.key === 'module').fixed, true);
  assert.ok(champs.find((c) => c.key === 'examiner').options.some((o) => o.value === 'ENS-9'));
  const fin = champs.find((c) => c.key === 'to_time');
  assert.equal(fin.live({ from_time: '10:00', to_time: '09:00' }).tone, 'error');
  assert.equal(fin.live({ from_time: '08:00', to_time: '09:00' }), null);
});

test('l’épreuve montrée porte la publication que seule la liste rend, et le compte de ses candidats', () => {
  const e = E.epreuveComplete({ ...EPREUVE, students: [{}, {}] }, { name: 'EX-1', has_linked_schedule: true, custom_planning_status: 'Publié', student_count: 9 });
  assert.deepEqual([e.custom_planning_status, e.has_linked_schedule, e.student_count], ['Publié', true, 2]);
  assert.equal(E.epreuveComplete(null, {}), null);
  assert.match(E.avertissementSeance(e), /elle suit\. Si elle est publiée, les inscrits sont prévenus/);
  assert.equal(E.horaire({ schedule_date: '2026-09-24', from_time: '8:00:00', to_time: '10:30:00' }), '24/09/2026 · 08:00 – 10:30');
  assert.equal(E.nomSalle(null, CHOIX), '—');
  assert.equal(E.nomSalle('S-9', undefined), 'S-9');
});

test('l’inscription se relit : l’inscrit n’est plus proposé, un second envoi ne double rien, un étranger est refusé', () => {
  const avant = ME.listExamCandidates({ exam_schedule: 'EX-0045' }).items;
  assert.ok(avant.some((s) => s.student === 'ETU-24-0301'));
  const envoi = { exam_schedule: 'EX-0045', students: JSON.stringify(['ETU-24-0301', 'ETU-99']) };
  const p = E.phraseInscription(ME.addExamStudents(envoi), (s) => ({ 'ETU-24-0301': 'Estelle' })[s] || s);
  assert.equal(p.fait, 'Estelle est inscrit à l’épreuve.');
  assert.match(p.reste, /ETU-99 n’a pas été ajouté : aucune inscription/);
  assert.ok(!ME.listExamCandidates({ exam_schedule: 'EX-0045' }).items.some((s) => s.student === 'ETU-24-0301'));
  const bis = E.phraseInscription(ME.addExamStudents(envoi));
  assert.deepEqual([bis.ajoutes, bis.fait], [0, '']);
  assert.match(bis.reste, /ETU-24-0301 y figurait déjà/);
  assert.equal(ME.relire({ name: 'EX-0045', students: [] }).student_count, 1);
});

test('une inscription d’une année passée se dit sous le nom', () => {
  assert.equal(E.precisionsCandidat({ student: 'E1', academic_status: 'ACT', enrolled_this_year: 1 }), 'E1');
  assert.match(E.precisionsCandidat({ student: 'E1', academic_status: 'RED', academic_status_label: 'Redoublant', enrolled_this_year: 0, enrolled_year: '2024-2025' }),
    /Redoublant · inscrit en 2024-2025, pas cette année/);
});

test('l’écran des épreuves ne promet plus une convocation que le serveur ne fait pas', () => {
  const vue = src('views/ExamView.vue').split('<script setup>')[0];
  assert.doesNotMatch(vue, /le convoque à son tour|chaque ajout convoque/);
  assert.match(vue, /Ajouter un candidat maintenant ne le prévient pas/);
});

const M = { course: 'INF-204', student_group: 'LINFO-L2-A' };

test('rien n’est coché d’office ; « tout cocher » ne prend que le complet, ouvert, pas encore validé', () => {
  const { rows } = MG.getModuleAverages(M);
  const s = V.saisiesInitiales(rows);
  assert.ok(Object.values(s).every((x) => !x.choisi));
  assert.deepEqual(V.decisions(rows, s), []);
  assert.equal(s['ETU-24-0188'].moyenne, '13,8');
  assert.equal(s['ETU-23-0091'].moyenne, '');                      // incomplète : aucune des deux lectures n'est choisie à sa place
  assert.deepEqual(V.aCocher(rows).map((r) => r.student), ['ETU-24-0188', 'ETU-24-0147']);
});

test('le motif : dû sur un écart ou une proposition incomplète, tu quand la moyenne est la proposée', () => {
  const complet = { status: 'complete', proposed_average: 13.8 };
  assert.equal(V.motifRequis(complet, '13,8'), false);
  assert.equal(V.motifRequis(complet, '13.80'), false);
  assert.equal(V.motifRequis(complet, '13,81'), true);
  assert.equal(V.motifRequis({ status: 'incomplete', proposed_average: null }, '4,8'), true);
  assert.equal(V.manque(complet, { moyenne: '14', motif: ' ' }), 'un motif');
  assert.equal(V.manque(complet, { moyenne: '', motif: '' }), 'une moyenne de 0 à 20');
  for (const v of ['21', '-1', 'abc', '12,345', '']) assert.equal(V.moyenneValable(v), false, v);
  for (const v of ['0', '20', '9,5', '13.25']) assert.equal(V.moyenneValable(v), true, v);
});

test('une ligne fermée ne part jamais, même cochée', () => {
  const { rows } = MG.getModuleAverages(M);
  const s = V.saisiesInitiales(rows);
  s['ETU-24-0203'].choisi = true;
  assert.deepEqual(V.decisions(rows, s), []);
});

test('valider se relit : la moyenne en place, l’ajustement et son motif, le compte du module', () => {
  const { rows } = MG.getModuleAverages(M);
  const s = V.saisiesInitiales(rows);
  s['ETU-24-0188'].choisi = true;
  Object.assign(s['ETU-23-0091'], { choisi: true, moyenne: '4,8', motif: 'Absence non justifiée' });
  const envoi = V.decisions(rows, s);
  assert.deepEqual(envoi, [{ student: 'ETU-24-0188', module_average: 13.8 }, { student: 'ETU-23-0091', module_average: 4.8, reason: 'Absence non justifiée' }]);
  assert.match(V.phraseValidation(MG.validateModuleAverage({ ...M, decisions: JSON.stringify(envoi) })).fait, /^2 moyennes validées/);
  const lu = MG.getModuleAverages(M).rows.find((r) => r.student === 'ETU-23-0091');
  assert.deepEqual([lu.current.module_average, lu.current.is_adjusted, lu.current.adjustment_reason], [4.8, 1, 'Absence non justifiée']);
  assert.equal(MG.listModuleAverages({}).items[0].validated_count, 3);
  assert.throws(() => MG.validateModuleAverage({ ...M, decisions: JSON.stringify([{ student: 'ETU-24-0147', module_average: 12 }]) }), /MOTIF/);
});

test('une composante sans aucune note dans le groupe se distingue d’une absence', () => {
  assert.deepEqual(V.jamaisNotees(MG.getModuleAverages({ course: 'MAT-118', student_group: 'LINFO-L2-A' }).rows), ['Devoir Encadré / Examen Final (DE/EF) (60 %)']);
  assert.deepEqual(V.jamaisNotees(MG.getModuleAverages(M).rows), []);
});

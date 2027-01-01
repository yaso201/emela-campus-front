// tests/s2-41-lot23.mjs — S2, MANDAT-41, lot 23 : la page « Résultats » se lit sans code interne, et dit l'état d'un module après le jury.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { calculEnClair, decisionDuJury, etatDuModule } from '../src/components/results/note.js';

const lire = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('la décision du jury se lit en toutes lettres (Art. 33), un code inconnu reste lisible', () => {
  assert.deepEqual(['APD', 'PCO', 'RED', 'XYZ', null].map(decisionDuJury), ['Admission de plein droit', 'Passage conditionnel', 'Redoublement', 'XYZ', '']);
  assert.match(lire('components/results/SemesterBlock.vue'), /Jury : \$\{decisionDuJury\(semester\.jury_decision\)\}/);
});

test('le calcul de l’UE se lit avec des virgules, sans toucher aux séparateurs', () => {
  assert.equal(calculEnClair('(12.8×9 + 14.2×9) / 18 = 13.50 /20'), '(12,8×9 + 14,2×9) / 18 = 13,50 /20');
  assert.equal(calculEnClair(null), '');
});

test('après le jury, un module sous 12 n’est plus « À rattraper » (Art. 31.1)', () => {
  const bas = { status: 'failed_compensable', status_label: 'À rattraper' };
  assert.deepEqual(etatDuModule(bas, { is_compensated: true, is_validated: true }), { ton: 'validated', mot: 'Compensé' });
  assert.deepEqual(etatDuModule(bas, { is_validated: true }), { ton: 'unknown', mot: 'Sous 12/20' });
  assert.deepEqual(etatDuModule(bas, { is_validated: false }), { ton: 'failed_compensable', mot: 'Non validé' });
  assert.deepEqual(etatDuModule({ status: 'validated', status_label: 'Validé' }), { ton: 'validated', mot: 'Validé' });
  assert.deepEqual(etatDuModule({}), { ton: 'unknown', mot: '—' });
  assert.doesNotMatch(lire('components/results/UEBlock.vue'), /rattrapage obligatoire/);
});

test('le niveau se lit par son nom, et un module dont le nom est le code ne se répète pas', () => {
  assert.match(lire('components/results/SemesterBlock.vue'), /academic_level_label \|\| semester\.academic_level/);
  assert.match(lire('components/results/ModulesTable.vue'), /v-if="mod\.module_code && mod\.module_code !== mod\.module_name"/);
});

test('une UE acquise par un reliquat le dit, comme sur le relevé (DEC-370)', () => {
  assert.match(lire('components/results/UEBlock.vue'), /\{\{ ue\.debt_mention \|\| 'Validée par décision de jury \(Art\. 25\.3\)' \}\}/);
});

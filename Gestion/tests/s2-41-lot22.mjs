// tests/s2-41-lot22.mjs — S2, MANDAT-41, lot 22 : petits écarts trouvés en jouant la boucle à l'écran.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine, texteRendu } from './s1-structure-ecran.mjs';
import { adaptPlan } from '../src/api/service.js';

const src = (f) => readFileSync(path.join(racine, f), 'utf8');

test('la répartition écrit le code de l’UE tel quel, et ses crédits quand ils sont connus', () => {
  const g = adaptPlan({ lines: [{ name: 'L1', course: 'C1', ue: 'LIS-S1-01', ue_label: 'Fondements', ue_ects: 6, activity_type: 'CM' }],
    missing: [{ course: 'C2', ue: 'LIS-S1-02', ue_label: 'Réseaux', activity_type: 'TD', target_hours: 10 }, { course: 'C3', ue: null, ue_label: null, activity_type: 'TD', target_hours: 4 }] }).groups;
  assert.deepEqual(g.map((x) => [x.code, x.label, x.ects]), [['LIS-S1-01', 'Fondements', 6], ['LIS-S1-02', 'Réseaux', null], ['—', 'Module sans UE', null]]);
  assert.match(src('views/RepartitionView.vue'), /v-if="ue\.ects"> · \{\{ ue\.ects \}\} ECTS/);
});

test('le compte rendu d’un lot s’accorde', async () => {
  const rendu = async (ok, ko) => (await texteRendu('components/BatchReport.vue', { title: 'Publication', okLabel: 'étapes passées', koLabel: 'non publiées', report: { ok, ko, total: ok + ko, lines: [] }, retryable: true, retryLabel: '', footnote: '', orderedLines: [],
    accorder: new Function('return ' + /const accorder = (.*);/.exec(src('components/BatchReport.vue'))[1])(), emit() {} })).replace(/\s+/g, ' ');
  assert.match(await rendu(1, 1), /1 étape passée 1 non publiée 2 traitées/);
  assert.match(await rendu(3, 2), /3 étapes passées 2 non publiées 5 traitées/);
  assert.match(await rendu(1, 1), /Reprendre la ligne en échec/);
});

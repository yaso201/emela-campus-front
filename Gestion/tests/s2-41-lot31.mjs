// S2 — MANDAT-41, lot 31 : la diplomation jouée à l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jouerEcran, calme } from './s1-structure-ecran.mjs';

const dossier = (x) => ({ name: 'GRAD-1', student: 'E1', student_name: 'Fictive', program: 'LIC', program_label: 'Licence', presented: true, eligible: true, conditions: [],
  documents: [], jury: { opened: false, members: [] }, available_acts: [], annual_average: 12, ...x });

test('ajourné : l’écran dit la suite du dossier, pas une émission', async () => {
  const e = await jouerEcran('views/GraduationView.vue', { 'graduation.js': { listGraduationDossiers: async () => ({
    items: [dossier({ status: 'Ajourné', decision: 'Ajourné' }), dossier({ name: 'GRAD-2', status: 'Diplômé', decision: 'Diplômé' })], outcomes: [], count: 2, eligible: 2, decided: 2 }) } });
  await calme();
  assert.match(e.lire('hint'), /apporte son complément.*rouvre le dossier/);
  assert.doesNotMatch(e.lire('hint'), /attestation sous 15 jours/);
  e.l.select('GRAD-2');
  await calme();
  assert.match(e.lire('hint'), /attestation sous 15 jours/);
});

// S2 — MANDAT-42, lot 32 (A-42-70, A-42-71) : les poids des épreuves d'un module se lisent et se posent dans « Structure ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { jouerEcran, calme, texteRendu } = await import('./s1-structure-ecran.mjs');
const CC = 'Contrôle Continu (CC)'; const DE = 'Devoir Encadré / Examen Final (DE/EF)'; const PJ = 'Projet (PJ)';
const rel = 'views/structure/PoidsForm.vue';

async function fenetre({ weights = [], lecture = null, refus = null } = {}) {
  const partis = []; const dits = [];
  const e = await jouerEcran(rel, { 'structure.js': {
    getModuleWeights: async () => { if (lecture) throw new Error(lecture); return { modified: 'v1', weights }; },
    updateModule: async (p) => { partis.push(structuredClone(p)); if (refus) throw refus; return { name: 'M1', modified: 'v2' }; },
  } }, { module: { id: 'M1', label: 'Architecture' }, onPose: (x) => dits.push(x) });
  await calme();
  return { e, partis, dits, poser: (i, v) => { e.lire('lignes')[i].poids = v; } };
}

test('un module sans poids le dit, propose les trois épreuves, et n’enregistre qu’à 100 %', async () => {
  const { e, partis, dits, poser } = await fenetre();
  assert.match(await texteRendu(rel, { ...e.l, module: { label: 'Architecture' } }), /Contrôle continu.*Examen final.*Projet.*Total : 0 % — il doit faire 100 %/);
  assert.equal(e.lire('sansPoids'), true);
  poser(0, 40); poser(1, 50);
  assert.equal(e.lire('juste'), false);
  await e.l.enregistrer(); assert.deepEqual(partis, [], 'un total faux est parti');
  poser(1, 60);
  await e.l.enregistrer(); await calme();
  assert.deepEqual(partis, [{ course: 'M1', modified: 'v1', values: { custom_evaluation_modalities: [
    { evaluation_type: CC, weight_percent: 40 }, { evaluation_type: DE, weight_percent: 60 }] } }], 'une épreuve sans poids ne part pas');
  assert.deepEqual(dits, [{ id: 'M1', modified: 'v2', texte: 'Module Architecture — Contrôle continu : 40 % · Examen final : 60 %.' }]);
});

test('les poids déjà posés se relisent, un autre type d’épreuve se garde', async () => {
  const { e, partis, poser } = await fenetre({ weights: [{ type: 'Soutenance', poids: 30 }, { type: PJ, poids: 70 }] });
  assert.deepEqual(e.lire('lignes').map((l) => [l.label, l.poids]), [['Contrôle continu', null], ['Examen final', null], ['Projet', 70], ['Soutenance', 30]]);
  poser(0, 20); poser(2, 50);
  await e.l.enregistrer(); await calme();
  assert.deepEqual(partis[0].values.custom_evaluation_modalities.map((l) => l.evaluation_type), [CC, PJ, 'Soutenance']);
});

test('un poids négatif ne passe pas, même si le total fait 100', async () => {
  const { e, poser } = await fenetre();
  poser(0, 120); poser(1, -20);
  assert.equal(e.lire('juste'), false);
});

test('un refus se dit et garde la saisie ; une version périmée propose de relire', async () => {
  const fige = await fenetre({ refus: new Error('Les poids sont figés.') });
  fige.poser(0, 100); await fige.e.l.enregistrer(); await calme();
  assert.deepEqual([fige.e.lire('erreur'), fige.e.lire('perimee'), fige.e.lire('lignes')[0].poids, fige.dits.length], ['Les poids sont figés.', false, 100, 0]);
  const change = await fenetre({ refus: Object.assign(new Error('Modifié ailleurs.'), { status: 409 }) });
  change.poser(0, 100); await change.e.l.enregistrer(); await calme();
  assert.equal(change.e.lire('perimee'), true);
});

test('une lecture en échec n’offre aucune saisie', async () => {
  const { e } = await fenetre({ lecture: 'Serveur muet.' });
  assert.deepEqual([e.lire('lignes'), e.lire('erreur'), e.lire('juste')], [[], 'Serveur muet.', false]);
});

test('« Poids… » est offert à qui modifie le module, et « Modifier… » repart de la version rendue', async () => {
  const vue = readFileSync(new URL('../src/views/StructureView.vue', import.meta.url), 'utf8');
  assert.match(vue, /<button v-if="can\('write:modules'\)"[^>]*:aria-label="'Poids des épreuves, ' \+ m\.label"[\s\S]{0,400}@click="poidsDe = m">Poids…/);
  assert.match(vue, /function poidsPoses[\s\S]{0,260}versionsRendues\[id\] = modified/);
});

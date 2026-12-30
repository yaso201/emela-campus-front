// S1 — MANDAT-40, lot 16 (T4-47) : l'étudiant hors cursus lit l'acte qui a posé son statut.
//   Exécution : `node --test tests/s1-file3-*.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';
import { lireCause } from '../src/components/dossier/causeStatut.js';

test('l’acte et ses dates, dans l’ordre ; une date absente ne se montre pas', () => {
  assert.deepEqual(lireCause({ category: 'Démission volontaire (Art. 38)', source_doctype: 'Resignation Request', source_name: 'DEM-1',
    decided_on: '2026-10-02 09:12:00', effect_on: '2026-10-09' }), { titre: 'Démission volontaire (Art. 38)', sansActe: false,
    dates: [{ mot: 'Décidé le', jour: '2026-10-02' }, { mot: 'Prend effet le', jour: '2026-10-09' }] });
  assert.deepEqual(lireCause({ category: 'Congé académique approuvé (Art. 37)', source_name: 'CNG-1', decided_on: '', leave_end_on: '2027-01-31' }).dates,
    [{ mot: 'Se termine le', jour: '2027-01-31' }]);
});

test('un statut sans acte au registre le dit ; pas de cause, rien à dire', () => {
  assert.equal(lireCause({ category: 'non documenté', note: 'Aucun acte fondateur au registre' }).sansActe, true);
  assert.equal(lireCause(null), null);
});

test('l’accueil du dossier réduit porte la cause, sauf pendant une suspension', () => {
  const { template } = parse(readFileSync(new URL('../src/components/blocks/DossierAccueil.vue', import.meta.url), 'utf8')).descriptor;
  const cause = template.ast.children.flatMap(function plat(n) { return [n, ...(n.children || []).flatMap(plat)]; })
    .find((n) => n.tag === 'CauseStatut');
  assert.ok(cause, 'la cause manque à l’accueil');
  assert.equal(cause.props.find((p) => p.name === 'if').exp.content, '!periode');
});

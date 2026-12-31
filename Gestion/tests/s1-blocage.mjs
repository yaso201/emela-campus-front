// S1 — MANDAT-40, lot 32 : la comptabilité et le Director lèvent un blocage financier, avec un motif.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import { bornes, dateChangee, effetMoodle, erreurDate, filtrer, montant, resultat } from '../src/views/blocages/blocages.js';
import { NAV_ITEMS } from '../src/nav.js';
import { sessionAs } from '../src/api/mock/fixtures.js';

const ligne = (n, plus = {}) => ({ student: 'ETU-' + n, student_name: ['Awa Sossa', 'Koffi Dossou'][n - 1], program_label: 'Génie civil', outstanding_amount: 350000,
  synced_at: '2027-01-04 06:00:00', since: '2026-12-01 06:00:00', moodle_closed: true, moodle_kept_closed_by: null,
  blocks: [{ name: 'BLK-' + n, reason: 'Impayé', since: '2026-12-01 06:00:00' }], ...plus });

test('ce que fera la levée se dit avant, Moodle compris', () => {
  assert.equal(effetMoodle(ligne(1)), 'Moodle se rouvre.');
  assert.match(effetMoodle(ligne(1, { moodle_closed: false })), /n’était pas fermé/);
  assert.match(effetMoodle(ligne(1, { moodle_kept_closed_by: 'status' })), /reste fermé : le statut/);
  assert.match(effetMoodle(ligne(1, { moodle_kept_closed_by: 'sanction' })), /sanction disciplinaire/);
});

test('un Moodle muet ne passe pas pour rouvert', () => {
  const dit = (moodle_status, plus) => resultat(ligne(1, plus), { blocks_resolved: 1, moodle_status, notified: true });
  assert.match(resultat(ligne(1), { blocks_resolved: 1, moodle_status: 'reactivated', notified: false }).phrase, /prévenez-le/);
  assert.match(dit('reactivated').phrase, /Moodle est rouvert/);
  assert.equal(dit('reactivated').suite, '');
  for (const s of ['error', 'reject', 'module_unavailable', 'unknown']) {
    assert.doesNotMatch(dit(s).phrase, /rouvert/, s);
    assert.match(dit(s).suite, /administration technique/, s);
  }
  assert.match(dit('kept_closed', { moodle_kept_closed_by: 'status' }).phrase, /reste fermé/);
  assert.deepEqual(dit('error', { moodle_closed: false }).suite, '');
});

test('chercher sans accents ; un montant absent ne se lit pas zéro', () => {
  assert.deepEqual(filtrer([ligne(1), ligne(2)], 'GENIE ').length, 2);
  assert.deepEqual(filtrer([ligne(1), ligne(2)], 'dossou').map((l) => l.student), ['ETU-2']);
  assert.equal(montant(null), 'non communiqué');
  assert.match(montant(350000), /^350.000 F CFA$/);
});

const FIN = bornes().max; // S2 — MANDAT-42, lot 7 : une dérogation a une date de fin (DEC-394)
async function ecran(lever, derogations = []) {
  let restants = [ligne(1), ligne(2)];
  const partis = [];
  const api = { listFinancialBlocks: async () => ({ count: restants.length, students: restants, derogations }),
    liftFinancialBlocks: async (p) => { partis.push(p); const out = await lever(p); restants = restants.filter((l) => l.student !== p.student_id); return out; } };
  return { ...(await jouerEcran('views/BlocagesView.vue', { 'blocages.js': { ...api, bornes, dateChangee, effetMoodle, erreurDate, filtrer, montant, resultat, jour: String } })), partis };
}

test('sans motif rien ne part ; levé, l’étudiant quitte la liste et le suivant se présente', async () => {
  const { l, lire, partis } = await ecran(async () => ({ blocks_resolved: 1, moodle_status: 'reactivated' }));
  assert.equal(lire('ligne').student, 'ETU-1');
  await l.ouvrir(); l.fin.value = FIN; l.motif.value = '   '; await l.lever();
  assert.deepEqual(partis, []);
  l.motif.value = ' Échéancier signé '; await l.lever(); await calme();
  assert.deepEqual(partis, [{ student_id: 'ETU-1', reason: 'Échéancier signé', until: FIN }]);
  assert.deepEqual([lire('lignes').map((x) => x.student), lire('ligne').student, lire('saisie'), lire('motif')], [['ETU-2'], 'ETU-2', false, '']);
  assert.match(lire('fait').phrase, /Awa Sossa est levé/);
});

test('un refus se dit et garde le motif ; un autre étudiant l’efface', async () => {
  const { l, lire } = await ecran(async () => { throw new Error('Droits insuffisants'); });
  await l.ouvrir(); l.fin.value = FIN; l.motif.value = 'Échéancier'; await l.lever();
  assert.deepEqual([lire('refus'), lire('motif'), lire('saisie'), lire('fait').phrase], ['Droits insuffisants', 'Échéancier', true, '']);
  await l.choisir('ETU-2');
  assert.deepEqual([lire('refus'), lire('motif'), lire('saisie')], ['', '', false]);
});

test('l’entrée est à la comptabilité et au Director, à personne d’autre', () => {
  const entree = NAV_ITEMS.find((i) => i.key === 'blocages');
  assert.equal(entree.need, 'lift:financial_block');
  const porte = (as) => sessionAs(as).permissions[entree.need];
  assert.deepEqual(['compta', 'director', 'em', 'ga', 'de', 'direction', undefined].map(porte), [true, true, false, false, false, false, false]);
});

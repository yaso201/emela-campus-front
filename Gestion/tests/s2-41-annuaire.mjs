// tests/s2-41-annuaire.mjs — S2, MANDAT-41, lot 7 (D27) : l'administration technique règle l'annuaire du support.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';
import * as annuaire from '../src/views/support/annuaire.js';
import { NAV_ITEMS } from '../src/nav.js';

const { avertissement, complet, delaisPour, lireServices, saisieDe, valeursDe } = annuaire;
const LU = { services: [
  { code: 'SCOLARITE', label: 'Service Scolarité', description: 'Attestations.', response_sla_hours: 48, is_active: true, roles: ['GA'], audience: ['Étudiant'], open_requests: 2, modified: 'M1' },
  { code: 'RH', label: 'Ressources humaines', description: 'Congés.', response_sla_hours: 0, is_active: true, roles: ['HR'], audience: ['Tous'], open_requests: 0, modified: 'M2' }],
roles: [{ value: 'GA', label: 'Gestionnaire académique', people: 2 }, { value: 'HR', label: 'Ressources humaines', people: 0 }], audiences: ['Étudiant', 'Salarié', 'Tous'] };

test('chaque service dit qui répond, à qui, sous quel délai ; et quand personne ne répond', () => {
  const [s, rh] = lireServices(LU);
  assert.deepEqual([s.qui, s.aQui, s.delai, s.enCours, s.seul], ['Gestionnaire académique', 'Étudiant', '48 h', '2 demandes à traiter', false]);
  assert.deepEqual([rh.aQui, rh.delai, rh.seul], ['Tout le monde', 'Aucun', true]);
  assert.deepEqual(lireServices(null), []);
});

test('la fiche : ce qui part est ce qui se voit ; « Tout le monde » suffit', () => {
  const f = saisieDe(LU, LU.services[0]);
  assert.deepEqual(valeursDe(f), { label: 'Service Scolarité', description: 'Attestations.', response_sla_hours: 48, is_active: 1, roles: ['GA'], audience: ['Étudiant'] });
  f.audience.find((a) => a.value === 'Tous').choisi = true;
  assert.deepEqual(valeursDe(f).audience, ['Tous']);
  assert.equal(complet(f), true);
  const neuf = saisieDe(LU, null);
  assert.equal(complet(neuf), false);
  assert.deepEqual(delaisPour(36).map(([h]) => h), [0, 24, 36, 48, 72, 120, 168], 'un délai réglé autrement ne se perd pas');
});

test('avant d’enregistrer : personne ne tient le rôle ; un service fermé garde ses demandes', () => {
  const f = saisieDe(LU, LU.services[1]);
  assert.match(avertissement(LU, f, LU.services[1]), /Personne ne tient ce rôle/);
  const s = saisieDe(LU, LU.services[0]);
  assert.equal(avertissement(LU, s, LU.services[0]), '');
  s.is_active = false;
  assert.match(avertissement(LU, s, LU.services[0]), /ne sera plus proposé\. Ses 2 demandes à traiter restent/);
});

async function ecran(refus) {
  const partis = [];
  let lectures = 0;
  const e = await jouerEcran('views/support/AnnuaireView.vue', { 'annuaire.js': annuaire, 'support.js': { getSupportDirectory: async () => { lectures += 1; return LU; },
    saveSupportService: async (p) => { partis.push(p); if (refus) throw new Error(refus); return { code: 'SCOLARITE' }; } } });
  await calme();
  return { ...e, partis, lectures: () => lectures, texte: () => texteRendu('views/support/AnnuaireView.vue', e.l) };
}

test('régler : la fiche part avec la version lue, et la page relit', async () => {
  const { l, lire, partis, lectures, texte } = await ecran();
  assert.match(await texte(), /Service Scolarité/);
  l.ouvrir(lire('lignes')[0]);
  await l.enregistrer({ label: 'Service Scolarité', is_active: 1 });
  assert.deepEqual(partis, [{ values: { label: 'Service Scolarité', is_active: 1 }, name: 'SCOLARITE', seen_modified: 'M1' }]);
  assert.deepEqual([lire('ouvert'), lectures()], [false, 2]);
  assert.match(lire('fait'), /l’espace le montre ainsi/);
});

test('un refus du serveur garde la fiche ouverte', async () => {
  const { l, lire } = await ecran('Ce service vient d’être modifié.');
  l.ouvrir(lire('lignes')[0]);
  await l.enregistrer({ label: 'X', is_active: 1 });
  assert.deepEqual([lire('ouvert'), lire('refus'), lire('fait')], [true, 'Ce service vient d’être modifié.', '']);
});

test('la page est à l’administration technique', () => {
  assert.equal(NAV_ITEMS.find((i) => i.view === 'AnnuaireView').need, 'grant_role');
});

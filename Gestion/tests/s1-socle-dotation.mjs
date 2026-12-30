// tests/s1-socle-dotation.mjs — S1, MANDAT-39 : le panneau de dotation n'affiche que la simulation du choix en cours
// (D-GESTION-SIMULATION-SANS-SEQUENCE-01). Le vrai script du panneau, joué sous node ; les réponses arrivent dans le désordre.
//   Exécution : `node --test tests/s1-socle-dotation.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

async function panneau() {
  const demandes = [];
  const actes = [];
  const acte = (nom) => async (p) => { actes.push([nom, p]); };
  const roles = {
    previewGrantEffect: (p) => new Promise((rendre, refuser) => { demandes.push({ p, rendre, refuser }); }),
    assignRoleProfile: acte('profil'), addRole: acte('ajout'), removeRole: acte('retrait'), setRoleScope: acte('portee'), clearRoleScope: acte('sans portee'),
  };
  const { l, lire } = await jouerEcran('views/administration/GrantPanel.vue', { 'roles.js': roles });
  const choisir = async (role) => { l.target.value = 'a@test.invalid'; l.kind.value = 'role_ajoute'; await calme(); l.value.value = role; await calme(); };
  return { l, lire, demandes, actes, choisir };
}
const effet = (role) => ({ would_be_noop: false, before: { roles: [] }, after: { roles: [role] }, warnings: [] });

test('une simulation lente ne s’affiche pas sur le choix suivant, et ne rend pas l’acte cliquable', async () => {
  const { lire, demandes, choisir } = await panneau();
  await choisir('Instructor');
  await choisir('System Manager');
  assert.deepEqual(demandes.map((d) => d.p.value), ['Instructor', 'System Manager']);
  demandes[0].rendre(effet('Instructor'));                       // la réponse du choix d'AVANT arrive la première
  await calme();
  assert.equal(lire('sim'), null);
  assert.equal(lire('canApply'), false);
  demandes[1].rendre(effet('System Manager'));
  await calme();
  assert.deepEqual(lire('sim').after.roles, ['System Manager']);
  assert.equal(lire('canApply'), true);
});

test('une réponse tardive n’écrase pas la bonne, un refus tardif ne se dit pas sur un autre choix', async () => {
  const { lire, demandes, choisir } = await panneau();
  await choisir('Instructor');
  await choisir('Program Manager');
  await choisir('System Manager');
  demandes[2].rendre(effet('System Manager'));
  await calme();
  demandes[0].rendre(effet('Instructor'));
  demandes[1].refuser(new Error('Refus du choix d’avant.'));
  await calme();
  assert.deepEqual(lire('sim').after.roles, ['System Manager']);
  assert.equal(lire('error'), '');
});

test('le refus du choix en cours se dit', async () => {
  const { lire, demandes, choisir } = await panneau();
  await choisir('Instructor');
  demandes[0].refuser(new Error('Rôle non attribuable.'));
  await calme();
  assert.equal(lire('error'), 'Rôle non attribuable.');
  assert.equal(lire('canApply'), false);
});

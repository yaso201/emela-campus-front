// tests/s1-socle-dotation.mjs — S1, MANDAT-39 : le panneau de dotation n'affiche que la simulation du choix en cours
// (D-GESTION-SIMULATION-SANS-SEQUENCE-01). Le vrai script du panneau, joué sous node ; les réponses arrivent dans le désordre.
//   Exécution : `node --test tests/s1-socle-dotation.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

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

// ─── l'écran des rôles : D-GESTION-DOTATION-RELECTURE-01 et D-ROLES-PAR-SANS-NOM-01 ───

async function ecranDesRoles() {
  const lectures = [];
  const porteur = (roles) => ({ count: 1, items: [{ person: 'a@test.invalid', name: 'A', roles, scope: {} }], profiles: [], warnings: {} });
  const { l, lire } = await jouerEcran('views/RolesView.vue', {
    'vue-router': { useRoute: () => ({ query: {} }) },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'roles.js': {
      listRoleGrants: () => new Promise((rendre, refuser) => { lectures.push({ rendre: (r) => rendre(porteur(r)), refuser }); }),
      listGrantAnomalies: async () => ({ items: [], types: [] }), listGrantJournal: async () => ({ items: [] }), listAssignableRoles: async () => ({ roles: [] }),
    },
    'structure.js': { listStructureOptions: async () => ({ programs: [] }) },
  });
  return { l, lire, lectures };
}

test('« Doter une personne… » attend la relecture qui suit une dotation, puis propose les rôles d’après', async () => {
  const { l, lire, lectures } = await ecranDesRoles();
  lectures[0].rendre(['Instructor']);
  await calme();
  assert.equal(lire('relecture'), false);
  l.onGranted();
  await calme();
  assert.equal(lire('relecture'), true, 'le bouton est tenu pendant la relecture');
  lectures[1].rendre(['Instructor', 'Program Manager']);
  await calme();
  assert.equal(lire('relecture'), false);
  assert.deepEqual(lire('grantOptions').targets[0].roles, ['Instructor', 'Program Manager']);
});

test('une relecture en échec rend le bouton', async () => {
  const { l, lire, lectures } = await ecranDesRoles();
  lectures[0].rendre(['Instructor']);
  await calme();
  l.onGranted();
  await calme();
  lectures[1].refuser(new Error('Coupure.'));
  await calme();
  assert.equal(lire('relecture'), false);
});

test('le bouton lit ce drapeau, et une ligne sans auteur ne finit pas par « par »', () => {
  const vue = readFileSync(path.join(racine, 'views/RolesView.vue'), 'utf8');
  assert.match(vue, /:disabled="relecture" @click="grant"/);
  assert.match(vue, /<span v-if="p\.granted_by_name \|\| p\.granted_by" class="block">par \{\{/);
  assert.match(vue, /<span v-else class="block">Hors journal<\/span>/);
});

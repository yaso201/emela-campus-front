// tests/lee-roles.mjs — l'écran des rôles dit le NOM de qui a attribué (MANDAT-34, lot D ; D-LIBELLES-ROLES-NOM-01,
// part front ; Q-34-3 a).
//
// Le serveur rend `granted_by_name` depuis MANDAT-29 (`role_administration.list_role_holders`) ; le traducteur de
// `roles.js` le recopie, et la vue l'affiche, le compte en repli. Le traducteur est appelé pour de vrai, avec un point
// d'appel simulé à la forme du serveur (le simulacre de l'écran n'a pas le nom : il garde le compte) ; le gabarit est
// lu par son arbre (`@vue/compiler-sfc`) et son interpolation évaluée.
//   Exécution : `node --test tests/lee-roles.mjs` (mord sur `07eac1b` : la clé n'est pas recopiée, la vue lit le compte)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const RA = 'portal_app.api.identity.role_administration.';

/** Le module `roles.js` du dépôt, son seul import (`call`) remplacé par un point d'appel simulé. */
async function rolesAvec(appel) {
  const source = src('api/roles.js');
  const imports = source.match(/^import .*$/gm) || [];
  assert.deepEqual(imports, ["import { call } from './client.js';"], 'roles.js a changé ses imports');
  const module = source.replace(imports[0], 'const call = globalThis.__appelLee;');
  globalThis.__appelLee = appel;
  return import(`data:text/javascript;base64,${Buffer.from(module).toString('base64')}`);
}

const PORTEUR = {
  user: 'a.kponou@lanem.bj', full_name: 'Aïcha Kponou', enabled: 1, roles: ['Gestionnaire académique'],
  decision_bearer_roles: [], scope_report: { origin: 'par nature', programs: null, note: 'Tout l’établissement.' },
  granted_on: '2026-08-28 14:12:00', granted_by: 'e.gbaguidi@lanem.bj',
};

function serveur(porteurs) {
  return async (methode) => {
    if (methode === `${RA}list_role_holders`) return porteurs;
    if (methode === `${RA}list_role_profiles`) return { sod_rule: '', profiles: [] };
    if (methode === `${RA}list_anomalies`) return { count: 0, holders_with_anomalies: [] };
    throw new Error(`appel inattendu : ${methode}`);
  };
}

test('D-LIBELLES-ROLES-NOM-01 : le traducteur recopie le nom de qui a attribué, et garde le compte', async () => {
  const { listRoleGrants } = await rolesAvec(serveur([
    { ...PORTEUR, granted_by_name: 'Édith Gbaguidi' },
    { ...PORTEUR, user: 'm.lawson@lanem.bj', granted_by: 'Administrator', granted_by_name: undefined },
  ]));
  const { items } = await listRoleGrants({});
  assert.equal(items[0].granted_by_name, 'Édith Gbaguidi');
  assert.equal(items[0].granted_by, 'e.gbaguidi@lanem.bj');
  assert.equal(items[1].granted_by_name, undefined);
  assert.equal(items[1].granted_by, 'Administrator');
});

/** L'interpolation « par … » de la colonne d'attribution. */
function parQui() {
  const { descriptor } = parse(src('views/RolesView.vue'), { filename: 'RolesView.vue' });
  const lus = [];
  (function parcourir(n) {
    if (n.type === 1 && n.tag === 'span') {
      const enfants = n.children || [];
      if (enfants[0]?.type === 2 && enfants[0].content.trim() === 'par' && enfants[1]?.type === 5) {
        lus.push(enfants[1].content.content.trim());
      }
    }
    for (const e of n.children || []) parcourir(e);
    for (const b of n.branches || []) parcourir(b);
  })(descriptor.template.ast);
  return lus;
}

test('D-LIBELLES-ROLES-NOM-01 : la vue dit « par » et le nom, le compte en repli', () => {
  const lus = parQui();
  assert.equal(lus.length, 1, 'la ligne « par … » de la table des porteurs');
  // le texte est celui de la vue du dépôt, lu par le test
  const afficher = new Function('p', `return (${lus[0]});`);
  assert.equal(afficher({ granted_by_name: 'Édith Gbaguidi', granted_by: 'e.gbaguidi@lanem.bj' }), 'Édith Gbaguidi');
  assert.equal(afficher({ granted_by_name: '', granted_by: 'e.gbaguidi@lanem.bj' }), 'e.gbaguidi@lanem.bj');
  assert.equal(afficher({ granted_by: 'Administrator' }), 'Administrator');
});

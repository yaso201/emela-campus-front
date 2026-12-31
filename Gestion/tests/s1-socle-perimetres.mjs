// tests/s1-socle-perimetres.mjs — S1, MANDAT-39 lot 24 : les groupes que suit un responsable de programme.
//   Exécution : `node --test tests/s1-socle-perimetres.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as P from '../src/views/administration/perimetres.js';
import * as M from '../src/api/mock/socle-perimetres.js';
import { jouerEcran, racine } from './s1-structure-ecran.mjs';

const src = (rel) => readFileSync(path.join(racine, rel), 'utf8');
const VUE = 'views/administration/PerimetresView.vue';
const de = (nom) => M.listAttendanceScopes().managers.find((m) => m.full_name === nom);

test('la page est sous la clé de la garde', () => {
  assert.match(src('nav.js'), /view: 'PerimetresView', need: 'create:attendance_scope'/);
  assert.match(src('permissions.js'), /'create:attendance_scope'/);
  assert.match(src('router.js'), /PerimetresView,/);
});

test('sans groupe, l’écran avertit ; qui voit déjà tout est dit', () => {
  assert.deepEqual(M.listAttendanceScopes().managers.map((m) => P.etatDe(m).label), ['2 groupes suivis', 'Aucun groupe', 'Voit tous les groupes']);
  assert.equal(P.bilan(M.listAttendanceScopes()), '3 responsables de programme, dont 1 sans aucun groupe');
});

test('ses groupes d’abord, fermés compris ; la recherche ignore les accents', () => {
  const tous = P.proposables(de('Ama Exemple'), M.listAttendanceScopes().groups);
  assert.deepEqual(tous.slice(0, 2).map((g) => g.name), ['L1 Informatique A', 'L1 Informatique 2025']);
  assert.equal(new Set(tous.map((g) => g.name)).size, tous.length);
  assert.deepEqual(P.filtrer([{ label: 'Économie 1', program_name: 'Gestion', academic_year: '2026-2027' }], 'economie 2026').length, 1);
  assert.deepEqual(P.filtrer(tous, 'finance').map((g) => g.name), ['M1 Finance']);
});

test('seul ce qui change part au serveur ; un groupe masqué par la recherche reste coché', async () => {
  const emis = [];
  const { l, lire } = await jouerEcran('views/administration/PerimetreForm.vue', {}, { responsable: de('Ama Exemple'), ouverts: M.listAttendanceScopes().groups, onSubmit: (c) => emis.push(c) });
  assert.equal(P.phraseChangements(lire('change')), 'Aucun changement.');
  l.texte.value = 'finance';
  l.choisis.value = [...l.choisis.value.filter((n) => n !== 'L1 Informatique 2025'), 'M1 Finance'];
  assert.deepEqual(lire('change'), { add: ['M1 Finance'], remove: ['L1 Informatique 2025'] });
  assert.equal(P.phraseChangements(lire('change')), '1 groupe ajouté, 1 groupe retiré');
});

test('déclarer, relire, et dire ce que le serveur a rendu ; un refus reste dans la fenêtre', async () => {
  const joues = []; let refuse = true;
  const { l, lire } = await jouerEcran(VUE, { 'socle.js': {
    listAttendanceScopes: async () => { joues.push('lire'); return M.listAttendanceScopes(); },
    updateAttendanceScope: async (p) => { joues.push(p); if (refuse) throw new Error('Le groupe est fermé.'); return M.updateAttendanceScope(p); } } });
  l.ouvrir(lire('data').managers.find((m) => m.full_name === 'Kofi Modèle'));
  await l.enregistrer({ add: ['L2 Informatique'], remove: [] });
  assert.equal(lire('formError'), 'Le groupe est fermé.');
  assert.ok(lire('choix'), 'la fenêtre s’est fermée sur un refus');
  refuse = false;
  await l.enregistrer({ add: ['L2 Informatique'], remove: [] });
  const p = { program_manager: 'kofi.modele@emela.test', add: ['L2 Informatique'], remove: [] };
  assert.deepEqual(joues, ['lire', p, p, 'lire']);
  assert.equal(lire('choix'), null);
  assert.equal(lire('fait'), 'Kofi Modèle suit maintenant 1 groupe : L2 Informatique.');
  assert.equal(P.etatDe(lire('data').managers.find((m) => m.full_name === 'Kofi Modèle')).status, 'valide');
});

test('retirer le dernier groupe le dit ; sans responsable, la page le dit aussi', async () => {
  assert.match(P.phraseFait({ full_name: 'A B', groups: [], sees_all: false }), /présences lui sont fermées/);
  const vide = await jouerEcran(VUE, { 'socle.js': { listAttendanceScopes: async () => ({ count: 0, managers: [], groups: [] }) } });
  assert.equal(vide.lire('state'), 'empty');
  const refus = await jouerEcran(VUE, { 'socle.js': { listAttendanceScopes: async () => { throw new Error('Refusé.'); } } });
  assert.equal(refus.lire('state'), 'error');
});

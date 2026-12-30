// tests/s1-structure-plans.mjs — S1, MANDAT-40, lot 11 : les plans de groupes. L'écran est joué contre un petit serveur qui
// garde ce qu'on lui envoie ; il doit dire ce qu'il RELIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');
const zero = () => ({ groups: 0, sessions: 0 });
const compte = (plus = {}) => ({ cm: zero(), ta: zero(), td: zero(), tp: zero(), pj: zero(), ...plus });
const module = (course, plans = [], plus = {}) => ({ course, course_name: 'Module ' + course, module_code: course, ue: 'U1', ue_name: 'Unité 1',
  academic_term: 'S1', enrolled: 84, activities: ['CM', 'TD'], missing_capacity: [], plans, ...plus });

async function plans({ ecrit = true, refuse = '', perdu = false, modules } = {}) {
  const partis = [];
  const lus = [];
  const serveur = modules || [module('A'), module('B', [{ name: 'MGP-1', student_count: 80, notes: null, modified: 'v1', outdated: true, counts: compte({ ta: { groups: 4, sessions: 0 }, td: { groups: 4, sessions: 60 } }) }])];
  const agir = (nom, faire) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw Object.assign(new Error(refuse), { status: 417 });
    return perdu ? { name: 'MGP-9' } : faire(p);
  };
  const program = Vue.ref('GL');
  const params = Vue.ref({ academic_year: '2026-2027' });
  const e = await jouerEcran('views/structure/PlansView.vue', {
    'useAcademicContext.js': { useAcademicContext: () => ({ params }) },
    'useProgramScope.js': { useProgramScope: () => ({ program, load() {} }) },
    'structure.js': {
      listGroupPlans: async (p) => { lus.push({ ...p }); return { can_write: ecrit, modules: structuredClone(serveur) }; },
      createGroupPlan: agir('créer', (p) => {
        serveur.find((m) => m.course === p.course).plans.push({ name: 'MGP-9', notes: null, modified: 'v1', outdated: false, ...p.values,
          counts: compte({ cm: { groups: 1, sessions: 10 }, td: { groups: 4, sessions: 60 } }) });
        return { name: 'MGP-9' };
      }),
      updateGroupPlan: agir('modifier', (p) => {
        const plan = serveur.flatMap((m) => m.plans).find((x) => x.name === p.plan);
        Object.assign(plan, p.values, { outdated: false, modified: 'v2', counts: compte({ td: { groups: 5, sessions: 75 } }) });
        return { name: p.plan };
      }),
    },
  });
  return { e, partis, lus, program, params };
}

test('lot 11 : un plan se crée avec l\'effectif inscrit proposé, et le succès vient de la relecture', async () => {
  const { e, partis } = await plans();
  assert.equal(e.lire('sansPlan'), 1);
  assert.deepEqual(e.lire('types').map((t) => t.label), ['CM', 'TD'], 'un type sans une heure prévue n\'a pas de colonne');
  e.l.ouvrir(e.lire('lignes')[0]);
  const [effectif] = e.lire('fenetre').fields;
  assert.equal(effectif.initial, 84);
  assert.match(effectif.hint, /84 inscrits en 2026-2027/);
  await e.l.enregistrer({ student_count: 80 });
  assert.deepEqual(partis, [['créer', { course: 'A', values: { student_count: 80 } }]]);
  assert.deepEqual(e.lire('fait'), { ok: true, lead: 'Enregistré.', texte: 'Module A, 80 étudiants : 1 groupe CM (10 séances), 4 groupes TD (60 séances).' });
  assert.equal(e.lire('fenetre'), null);
  assert.equal(e.lire('sansPlan'), 0);
  const p = await plans({ perdu: true });
  p.e.l.ouvrir(p.e.lire('lignes')[0]);
  await p.e.l.enregistrer({ student_count: 80 });
  assert.equal(p.e.lire('fait').ok, false, 'un acte que la relecture ne montre pas passerait pour un succès');
});

test('lot 11 : un plan se modifie et se recalcule avec la version lue', async () => {
  const { e, partis } = await plans();
  const ligne = () => e.lire('lignes').find((l) => l.plan?.name === 'MGP-1');
  assert.deepEqual(e.l.pastilles(ligne()).map((p) => p.label), ['À recalculer']);
  await e.l.recalculer(ligne());
  assert.deepEqual(partis[0], ['modifier', { plan: 'MGP-1', values: {}, modified: 'v1' }]);
  assert.match(e.lire('fait').texte, /80 étudiants : 5 groupes TD/);
  assert.deepEqual(e.l.pastilles(ligne()).map((p) => p.label), ['À jour']);
  e.l.ouvrir(ligne());
  assert.equal(e.lire('fenetre').fields[0].initial, 80, 'une modification part de la valeur du plan, pas de l\'effectif inscrit');
  await e.l.enregistrer({ student_count: 101, notes: null });
  assert.deepEqual(partis[1], ['modifier', { plan: 'MGP-1', values: { student_count: 101, notes: null }, modified: 'v2' }]);
  assert.match(e.lire('fait').texte, /101 étudiants/);
});

test('lot 11 : un refus se dit, dans la fenêtre comme au recalcul', async () => {
  const { e } = await plans({ refuse: 'Relisez la liste.' });
  e.l.ouvrir(e.lire('lignes')[0]);
  await e.l.enregistrer({ student_count: 80 });
  assert.equal(e.lire('erreur'), 'Relisez la liste.');
  assert.ok(e.lire('fenetre'));
  e.l.fermer();
  await e.l.recalculer(e.lire('lignes')[1]);
  assert.deepEqual(e.lire('fait'), { ok: false, lead: 'Recalcul refusé.', texte: 'Relisez la liste.' });
});

test('lot 11 : ce qui empêche le calcul se dit, et seuls les types prévus ont leur colonne', async () => {
  const { e } = await plans({ ecrit: false, modules: [module('A', [], { missing_capacity: ['TD'] }), module('B', [], { activities: [] })] });
  const [a, b] = e.lire('lignes');
  assert.deepEqual(e.l.pastilles(a).map((p) => p.label), ['Sans plan', 'Capacité TD à renseigner']);
  assert.deepEqual(e.l.pastilles(b).map((p) => p.label), ['Sans plan', 'Aucun volume horaire']);
  assert.deepEqual(e.lire('types').map((t) => t.label), ['CM', 'TD']);
  assert.equal(e.lire('ecrit'), false, 'le droit d\'écrire vient du serveur');
});

test('lot 11 : une autre filière ou une autre année se relit et ferme la fenêtre', async () => {
  const { e, lus, program, params } = await plans();
  assert.deepEqual(lus, [{ program: 'GL', academic_year: '2026-2027' }]);
  e.l.ouvrir(e.lire('lignes')[0]);
  program.value = 'RT';
  await calme();
  assert.equal(e.lire('fenetre'), null);
  params.value = { academic_year: '2027-2028' };
  await calme();
  assert.deepEqual(lus.slice(1), [{ program: 'RT', academic_year: '2026-2027' }, { program: 'RT', academic_year: '2027-2028' }]);
});

test('lot 11 : le formulaire du module saisit les capacités, un nombre effacé part vide', async () => {
  const initial = { id: 'A', label: 'A', coefficient: 2, nature: 'Standard', custom_max_students_cm: 200, custom_max_students_td: 25, custom_max_students_tp: null, custom_max_students_pj: null };
  const { l } = await jouerEcran('views/structure/ModuleForm.vue', {}, { initial });
  l.form.custom_max_students_cm = '';
  l.form.custom_max_students_tp = 16;
  assert.deepEqual(Object.values(l.saisie()).slice(3), [null, 25, 16, null], 'sans heure changée, aucune heure ne part');
});

test('lot 11 : l\'écran a sa route, son onglet, et lit les capacités du serveur', async () => {
  const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
  assert.match(lire('nav.js'), /key: 'group-plans'[^\n]*path: '\/structure\/plans-de-groupes'[^\n]*view: 'PlansView'/);
  assert.match(lire('router.js'), /\bPlansView, \/\//);
  assert.match(lire('views/structure/StructureTabs.vue'), /name: 'group-plans'/);
  const signatures = JSON.parse(lire('api/server-signatures.json'));
  assert.deepEqual(signatures['portal_app.api.academic.structure.update_group_plan'], ['plan', 'values', 'modified']);
});

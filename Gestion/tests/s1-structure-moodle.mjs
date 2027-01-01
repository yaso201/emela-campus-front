// tests/s1-structure-moodle.mjs — S1, MANDAT-40, lot 22 : les espaces Moodle. L'écran doit dire ce qu'il RELIT, et distinguer
// un espace que Moodle a confirmé d'un numéro resté sans réponse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const ligne = (course, space = null, students = 40) => ({ course, course_name: 'Module ' + course, module_code: course, ue_name: 'Unité', students, instructors: 1, space });
const espace = (plus = {}) => ({ moodle_course_id: 118, shortname: 'GL-1', fullname: null, is_active: 1, verified: true, modified: 'v1', ...plus });

async function espaces({ refuse = '', perdu = false, muet = false } = {}) {
  const partis = [];
  const serveur = [ligne('A'), ligne('B', espace()), ligne('C', espace({ moodle_course_id: 7, is_active: 0 }), 0)];
  const program = Vue.ref('GL');
  const agir = (faire) => async (p) => {
    partis.push({ ...p });
    if (refuse) throw Object.assign(new Error(refuse), { status: 417 });
    if (!perdu) faire(serveur.find((m) => m.course === p.course), p);
    return { students: muet ? 0 : 40, instructors: muet ? 0 : 1 };
  };
  const e = await jouerEcran('views/structure/MoodleView.vue', {
    'useProgramScope.js': { useProgramScope: () => ({ program, load() {} }) },
    'structure.js': {
      listMoodleSpaces: async () => ({ can_write: true, modules: structuredClone(serveur) }),
      linkMoodleSpace: agir((m, p) => { m.space = espace({ moodle_course_id: p.moodle_course_id, shortname: p.shortname || 'LU-CHEZ-MOODLE', verified: !muet, modified: 'v2' }); }),
      unlinkMoodleSpace: agir((m) => { m.space.is_active = 0; }),
    },
  });
  return { e, partis, program };
}

test('lot 22 : le bilan compte les modules sans espace ouvert, et ceux qui ont des inscrits', async () => {
  const { e } = await espaces();
  assert.equal(e.lire('bilan'), '2 modules sans espace ouvert sur 3, dont 1 avec des inscrits.');
  assert.deepEqual(e.lire('modules').map((m) => e.l.pastille(m).label), ['Sans espace', 'Relié', 'Arrêté']);
});

test('lot 22 : relier dit le nom relu et ceux qui entrent ; modifier rend la version lue', async () => {
  const { e, partis } = await espaces();
  e.l.ouvrir(e.lire('modules')[0]);
  await e.l.enregistrer({ moodle_course_id: 42 });
  assert.deepEqual(partis[0], { course: 'A', moodle_course_id: 42 });
  assert.equal(e.lire('fait').ok, true);
  assert.match(e.lire('fait').texte, /« LU-CHEZ-MOODLE »\. Entrée demandée pour 40 inscrits et 1 enseignant/);
  assert.equal(e.lire('fenetre'), null);
  e.l.ouvrir(e.lire('modules')[1]);
  assert.equal(e.lire('fenetre').fields[1].initial, undefined, 'un nom lu dans Moodle ne se ressaisit pas');
  await e.l.enregistrer({ moodle_course_id: 43 });
  assert.equal(partis[1].modified, 'v1');
});

test('lot 22 : un Moodle muet ne se dit pas « relié »', async () => {
  const { e } = await espaces({ muet: true });
  e.l.ouvrir(e.lire('modules')[0]);
  await e.l.enregistrer({ moodle_course_id: 42, shortname: 'X' });
  assert.equal(e.lire('fait').ok, false);
  assert.match(e.lire('fait').texte, /personne n’entre encore/);
  assert.equal(e.l.pastille(e.lire('modules')[0]).label, 'À vérifier');
});

test('lot 22 : arrêter, un refus, un acte perdu, un changement de filière', async () => {
  const a = await espaces();
  a.e.l.ouvrir(a.e.lire('modules')[1], true);
  assert.deepEqual(a.e.lire('fenetre').fields, []);
  await a.e.l.enregistrer({});
  assert.deepEqual([a.partis[0], a.e.lire('fait').lead], [{ course: 'B', modified: 'v1' }, 'Arrêté.']);
  const r = await espaces({ refuse: 'Moodle ne connaît aucun espace de numéro 9.' });
  r.e.l.ouvrir(r.e.lire('modules')[0]);
  await r.e.l.enregistrer({ moodle_course_id: 9 });
  assert.match(r.e.lire('erreur'), /numéro 9/);
  assert.notEqual(r.e.lire('fenetre'), null, 'la saisie reste ouverte');
  r.program.value = 'SI';
  await calme();
  assert.equal(r.e.lire('fenetre'), null);
  const p = await espaces({ perdu: true });
  p.e.l.ouvrir(p.e.lire('modules')[0]);
  await p.e.l.enregistrer({ moodle_course_id: 42 });
  assert.equal(p.e.lire('fait').lead, 'À vérifier.');
});

test('lot 22 : l’écran a sa route, son onglet, et ses paramètres sont ceux du serveur', async () => {
  const { readFileSync } = await import('node:fs');
  const lire = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  assert.match(lire('nav.js'), /key: 'moodle-spaces'[^\n]*view: 'MoodleView'/);
  assert.match(lire('router.js'), /\bMoodleView,/);
  assert.match(lire('views/structure/StructureTabs.vue'), /name: 'moodle-spaces'/);
  assert.deepEqual(JSON.parse(lire('api/server-signatures.json'))['portal_app.api.academic.structure.link_moodle_space'], ['course', 'moodle_course_id', 'shortname', 'modified']);
});

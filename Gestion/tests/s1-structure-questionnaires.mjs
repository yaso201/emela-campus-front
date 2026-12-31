// S1 — MANDAT-40, lot 48 : les questionnaires d'évaluation des enseignements, rédigés puis mis en service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import * as dit from '../src/views/referentiel/questionnaires.js';
import { NAV_ITEMS } from '../src/nav.js';
import { sessionAs } from '../src/api/mock/fixtures.js';

const q = (question_text, plus = {}) => ({ name: 'Q-' + question_text, question_text, question_type: 'Échelle 1-5', category: 'Clarté', options: [], is_mandatory: 1, ...plus });
const quest = (name, plus = {}) => ({ name, questionnaire_name: 'Titre ' + name, is_active: 0, campaigns: 0, has_sections: false, can_edit: true, modified: 'm1', questions: [q('A ?'), q('B ?')], ...plus });

async function ecran(questionnaires, jouer = async () => ({}), can_create = true) {
  const partis = [];
  const api = { listEvaluationQuestionnaires: async () => ({ can_create, types: Object.keys(dit.FORMES), categories: Object.keys(dit.CATEGORIES), questionnaires }),
    saveEvaluationQuestionnaire: async (p) => { partis.push(p); return jouer(p); }, useEvaluationQuestionnaire: async (p) => { partis.push(p); return jouer(p); } };
  return { ...(await jouerEcran('views/referentiel/QuestionnairesView.vue', { 'referentiel.js': api })), partis };
}

test('un premier questionnaire se rédige, et part au contrat du serveur', async () => {
  const { l, lire, partis } = await ecran([], async () => ({ name: 'N' }));
  assert.equal(lire('sert'), false);
  l.rediger(null);
  assert.match(lire('reste'), /nom/);
  await l.enregistrer();
  assert.deepEqual(partis, []);
  const s = lire('saisie');
  s.nom = ' Évaluation 2027 ';
  assert.match(lire('reste'), /^Question 1 : écrivez/);
  Object.assign(s.lignes[0], { question_text: ' Le rythme ? ', question_type: 'Choix simple', category: 'Rythme', choix: 'Lent\n Lent \n' });
  assert.match(lire('reste'), /deux réponses/);
  s.lignes[0].choix = 'Lent\n\n Juste ';
  s.lignes.push(dit.ligne({ question_text: 'Un mot ?', question_type: 'Texte libre', category: 'Satisfaction', is_mandatory: 0 }));
  assert.equal(lire('reste'), '');
  l.deplacer(1, -1);
  await l.enregistrer(); await calme();
  assert.deepEqual(partis, [{ name: undefined, modified: undefined, values: { questionnaire_name: 'Évaluation 2027', questions: [
    { question_text: 'Un mot ?', question_type: 'Texte libre', category: 'Satisfaction', options: [], is_mandatory: 0 },
    { question_text: 'Le rythme ?', question_type: 'Choix simple', category: 'Rythme', options: ['Lent', 'Juste'], is_mandatory: 1 }] } }]);
  assert.match(lire('fait'), /Mettez-le en service/);
  assert.equal(lire('saisie'), null);
});

test('mettre en service dit ce qui s’éteint, et part avec la version lue', async () => {
  const { l, lire, partis } = await ecran([quest('A', { is_active: 1, campaigns: 3, can_edit: false }), quest('N')], async () => ({ is_active: 1, stopped: ['Titre A'] }));
  assert.deepEqual(lire('boutons').map((b) => b.key), ['copier', 'servir']);
  assert.match(dit.effet(quest('N'), lire('lu').questionnaires), /« Titre A » ne servira plus/);
  await l.choisir('N'); l.agir('servir');
  await l.servir(); await calme();
  assert.deepEqual(partis, [{ name: 'N', is_active: 1, modified: 'm1' }]);
  assert.match(lire('fait'), /Titre N » sert désormais\. « Titre A » ne sert plus/);
});

test('un questionnaire employé ne se modifie pas : on en rédige un autre à partir de lui', async () => {
  const { l, lire, partis } = await ecran([quest('A', { campaigns: 2, can_edit: false })], async () => ({ name: 'B' }));
  l.agir('copier');
  const s = lire('saisie');
  assert.deepEqual([s.name, s.modified, s.nom, s.lignes.length], [null, null, '', 2]);
  s.nom = 'Suite'; await l.enregistrer();
  assert.equal(partis[0].name, undefined);
});

test('un refus se dit et garde la saisie', async () => {
  const { l, lire } = await ecran([quest('A')], async () => { throw new Error('Un questionnaire porte déjà ce nom.'); });
  l.agir('modifier'); await l.enregistrer();
  assert.deepEqual([lire('erreur'), lire('saisie').lignes.length, lire('fait')], ['Un questionnaire porte déjà ce nom.', 2, '']);
});

test('la scolarité choisit lequel sert sans le rédiger ; les autres n’entrent pas', async () => {
  const { lire } = await ecran([quest('A', { can_edit: false })], undefined, false);
  assert.deepEqual(lire('boutons').map((b) => b.key), ['servir']);
  const { need } = NAV_ITEMS.find((i) => i.key === 'questionnaires');
  assert.deepEqual(['em', 'qualite', 'director', 'ga', 'de', 'rf', 'direction', 'compta'].map((a) => !!sessionAs(a).permissions[need]), [true, true, false, false, false, false, false, false]);
});

// S2 — MANDAT-41, lot 25 : le rapport d'un acte reste avec ce qu'il concerne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');

test('la fenêtre d’un acte groupé ne se ferme pas avant son rapport', () => {
  assert.match(lire('views/ExamView.vue'), /:disabled="busy" @click="closePopulate">Fermer</);
  assert.match(lire('views/PlanningView.vue'), /:disabled="busy" @click="closePublish">Fermer</);
});

test('la fenêtre de peuplement s’ouvre sur le choix du groupe, jamais sur le rapport d’une autre épreuve', () => {
  assert.match(lire('views/ExamView.vue'), /watch\(populateOpen, \(open\) => \{ if \(open\) \{ report\.value = null; loadGroupOptions\(\); \} \}\);/);
});

test('changer de groupe retire le rapport du groupe d’avant, et un rapport tardif ne s’affiche pas sous un autre', () => {
  const vue = lire('views/GroupsView.vue');
  const choix = vue.slice(vue.indexOf('watch(selectedId, () => {'));
  assert.match(choix.slice(0, choix.indexOf('immediate')), /report\.value = null;/);
  assert.match(vue, /if \(selectedId\.value === group\) report\.value = rapport;/);
});

test('la commission saisit un demi-crédit reconnu', () => {
  const vue = lire('views/dossiers/ActsPanel.vue');
  assert.match(vue, /key: 'credits_recognized'[^}]*step: 0\.5/);
  assert.match(vue, /:min="f\.min" :step="f\.step"/);
});

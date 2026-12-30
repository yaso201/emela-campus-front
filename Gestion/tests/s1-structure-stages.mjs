// tests/s1-structure-stages.mjs — S1, MANDAT-40, lot 21 (T2-06) : la configuration des stages d'une filière se pose et se
// modifie au catalogue ; sans elle, l'écran dit ce que l'étudiant ne peut pas faire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, calme } = await import('./s1-structure-ecran.mjs');
const VALEURS = { weight_report: 40, weight_oral: 40, weight_company: 20, cap_threshold_1_pct: 10, cap_threshold_2_pct: 20, cap_threshold_3_pct: 33, tutor_validation_days: 3 };

async function stages({ config = null, garde = true, refuse = '', droits = {} } = {}) {
  const etat = { config }; const partis = [];
  const props = Vue.reactive({ filiere: 'LRC', nom: 'Licence RC' });
  const e = await jouerEcran('views/structure/StagesPanel.vue', { 'structure.js': {
    getInternshipConfig: async ({ program }) => ({ program, configured: !!etat.config, can_read: true, can_write: true, config: etat.config && { ...etat.config }, defaults: VALEURS, ...droits }),
    saveInternshipConfig: async (p) => { partis.push(structuredClone(p)); if (refuse) throw new Error(refuse); if (garde) etat.config = { ...etat.config, ...p.values, modified: 'v2' }; return {}; } } }, props);
  await calme();
  const champ = (k) => e.lire('fenetre').champs.find((c) => c.key === k);
  return { e, partis, props, champ };
}

test('configurer : les valeurs du modèle sont proposées, puis relues', async () => {
  const { e, partis, champ } = await stages();
  assert.equal(e.lire('lue').configured, false);
  e.l.ouvrir();
  assert.deepEqual([champ('weight_report').initial, e.lire('fenetre').modification], [40, false]);
  await e.l.enregistrer({ ...VALEURS, tutor_validation_days: 5 });
  assert.deepEqual(partis[0], { program: 'LRC', values: { ...VALEURS, tutor_validation_days: 5 }, modified: undefined });
  assert.equal(e.lire('fenetre'), null);
  assert.equal(e.lire('fait').ok, true);
  assert.match(e.lire('lignes')[2].valeur, /5 jours/);
});

test('modifier : la version lue part ; une valeur que le serveur n\'a pas gardée se dit ; un refus garde la fenêtre', async () => {
  const { e, partis } = await stages({ config: { ...VALEURS, modified: 'v1' }, garde: false });
  e.l.ouvrir();
  await e.l.enregistrer({ ...VALEURS, tutor_validation_days: 9 });
  assert.equal(partis[0].modified, 'v1');
  assert.deepEqual([e.lire('fait').ok, /délai de validation/.test(e.lire('fait').texte)], [false, true]);
  const non = await stages({ config: { ...VALEURS, modified: 'v1' }, refuse: 'Modifiée par quelqu\'un d\'autre' });
  non.e.l.ouvrir();
  await non.e.l.enregistrer(VALEURS);
  assert.ok(non.e.lire('fenetre'));
  assert.match(non.e.lire('erreur'), /quelqu'un d'autre/);
});

test('les règles du modèle se disent à la saisie', async () => {
  const { e, champ } = await stages();
  e.l.ouvrir();
  assert.match(champ('weight_company').live({ ...VALEURS, weight_oral: 41 }).text, /101 %/);
  assert.equal(champ('weight_company').live(VALEURS), null);
  assert.equal(champ('weight_company').live({ ...VALEURS, weight_oral: '' }), null);
  assert.equal(champ('cap_threshold_3_pct').live({ ...VALEURS, cap_threshold_2_pct: 10 }).tone, 'error');
});

test('changer de filière ferme la fenêtre et relit ; un profil sans lecture n\'a que le fait', async () => {
  const { e, props } = await stages({ config: { ...VALEURS, modified: 'v1' } });
  e.l.ouvrir();
  props.filiere = 'LIS';
  await Vue.nextTick();
  assert.equal(e.lire('fenetre'), null);
  await calme();
  assert.equal(e.lire('lue').program, 'LIS');
  const muet = await stages({ droits: { configured: true, can_read: false, can_write: false, config: null } });
  assert.deepEqual([muet.e.lire('lue').config, muet.e.lire('lignes')], [null, []]);
});

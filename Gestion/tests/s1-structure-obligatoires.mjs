// S1 — MANDAT-40, lot 35 : les documents obligatoires, du brouillon à l'archive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ref } from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';
import * as dit from '../src/views/referentiel/obligatoires.js';
import { NAV_ITEMS } from '../src/nav.js';
import { sessionAs } from '../src/api/mock/fixtures.js';

const doc = (name, plus = {}) => ({ name, title: 'Titre ' + name, version: 'V1', validation_type: 'Lecture+Signature', target_population: 'Étudiants', target_program: null,
  academic_year: '2026-2027', status: 'Brouillon', modified: 'm1', active_questions: 0, validations: 0, acts: ['En revue'], can_edit: true, ...plus });

test('le texte saisi garde ses paragraphes et ne devient jamais du code', () => {
  const t = 'Art. 1 — <30 crédits>\nsuite\n\nArt. 2 & fin';
  assert.equal(dit.versHtml(t), '<p>Art. 1 — &lt;30 crédits&gt;<br>suite</p>\n<p>Art. 2 &amp; fin</p>');
  assert.equal(dit.versTexte(dit.versHtml(t)), t);
  assert.equal(dit.versTexte('Un.\n\nDeux.'), 'Un.\n\nDeux.');
  const riche = '<h2>Titre</h2><ul><li>un</li><li>deux</li></ul>';
  assert.equal(dit.versHtml(riche), riche);
  assert.equal(dit.enClair(riche + '<script>x</scr' + 'ipt>'), 'Titre\n\nun\n\ndeux\n\nx');
});

test('publier dit qui sera arrêté, et ce qui reste publié à côté', () => {
  const d = doc('N');
  const tous = [d, doc('A', { status: 'Publié' }), doc('B', { status: 'Publié', target_population: 'Enseignants' }), doc('C', { status: 'Archivé' })];
  const { effet } = dit.acte('Publié', d, tous);
  assert.match(effet, /les étudiants devront le valider/);
  assert.match(effet, /Titre A » reste publié/);
  assert.doesNotMatch(effet, /Titre [BC]/);
  assert.match(dit.acte('Publié', { ...d, target_population: 'Tous' }, tous).effet, /Titre A », « Titre B » restent publiés/);
  assert.doesNotMatch(dit.acte('Publié', { ...d, target_population: 'Programme spécifique', target_program: 'LIS' }, [doc('P', { status: 'Publié', target_population: 'Programme spécifique', target_program: 'GC' })]).effet, /Titre P/);
});

async function ecran(documents, jouer = async () => ({})) {
  const partis = [];
  const api = { listMandatoryDocuments: async () => ({ can_create: true, documents }), getMandatoryDocument: async (p) => ({ name: p.name, content: '<p>Un</p>', content_url: null, returned: null }),
    moveMandatoryDocument: async (p) => { partis.push(p); return jouer(p); }, saveMandatoryDocument: async (p) => { partis.push(p); return jouer(p) ?? {}; } };
  const contexte = { useAcademicContext: () => ({ years: ref([{ id: '2026-2027', label: '2026-2027' }]), year: ref({ id: '2026-2027' }) }) };
  return { ...(await jouerEcran('views/referentiel/ObligatoiresView.vue', { 'referentiel.js': api, 'structure.js': { listPrograms: async () => [] }, 'useAcademicContext.js': contexte })), partis };
}

test('un renvoi sans motif ne part pas ; motivé, il part avec la version lue', async () => {
  const { l, lire, partis } = await ecran([doc('N', { status: 'En revue', acts: ['Approuvé', 'Brouillon'], can_edit: false })]);
  assert.deepEqual(lire('boutons').map((b) => b.key), ['Approuvé', 'Brouillon']);
  l.agir('Brouillon'); l.motif.value = '  '; await l.mener();
  assert.deepEqual(partis, []);
  l.motif.value = ' Art. 12 à revoir '; await l.mener(); await calme();
  assert.deepEqual(partis, [{ name: 'N', status: 'Brouillon', modified: 'm1', reason: 'Art. 12 à revoir' }]);
  assert.match(lire('fait'), /brouillon/);
});

test('un quiz sans ses deux questions n’offre pas la publication', async () => {
  const pret = (n) => [doc('N', { status: 'Approuvé', acts: ['Publié'], can_edit: false, validation_type: 'Lecture+Quiz+Signature', active_questions: n })];
  assert.equal((await ecran(pret(1))).lire('boutons')[0].disabled, true);
  assert.equal((await ecran(pret(2))).lire('boutons')[0].disabled, false);
});

test('un refus se dit et ne perd ni le geste ni la saisie', async () => {
  const { l, lire } = await ecran([doc('N')], async () => { throw new Error('Le code N désigne déjà un document.'); });
  l.agir('En revue'); await l.mener();
  assert.deepEqual([lire('refus'), lire('vers'), lire('fait')], ['Le code N désigne déjà un document.', 'En revue', '']);
  await l.rediger(null); await l.enregistrer({ code: 'N', title: 'T', content: 'a\n\nb' });
  assert.match(lire('erreur'), /désigne déjà/);
  assert.equal(lire('fenetre').champs.find((c) => c.key === 'academic_year').initial, '2026-2027');
});

test('l’entrée est à la scolarité et au Director ; ni au gestionnaire, ni à la comptabilité', () => {
  const { need } = NAV_ITEMS.find((i) => i.key === 'obligatoires');
  assert.deepEqual(['em', 'director', 'ga', 'de', 'rf', 'direction', 'compta'].map((a) => !!sessionAs(a).permissions[need]), [true, true, false, false, false, false, false]);
});

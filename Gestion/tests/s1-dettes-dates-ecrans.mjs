// S1 — MANDAT-40, lot 44 : ni date brute ni phrase trouée à l'écran, devant les réponses du vrai serveur.
// Vu au banc : « Validée le 2026-12-31 03:40:12.809217 » ; et, faute de la date du jury, « null j — Avant le jury du — ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from '@vue/compiler-sfc';
import * as Vue from 'vue/dist/vue.cjs.js';
import { renderToString } from 'vue/server-renderer';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

const session = { useSession: () => ({ can: () => true, user: Vue.ref({}) }) };
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027', term: 'T-1' }), term: Vue.ref({ label: 'S1' }) }) };

/** Le texte de l'écran : ses vraies liaisons dans son vrai gabarit ; un composant enfant rend ses seuls emplacements. */
async function texte(rel, faux) {
  const { l } = await jouerEcran(rel, { 'useSession.js': session, 'useAcademicContext.js': contexte, ...faux });
  await calme();
  const { template } = parse(readFileSync(path.join(racine, rel), 'utf8')).descriptor;
  const app = Vue.createSSRApp({ template: template.content, setup: () => ({ ...l }) });
  for (const [, nom] of template.content.matchAll(/<([A-Z]\w+)/g)) {
    if (!app.component(nom)) app.component(nom, { inheritAttrs: false, render() { return Object.values(this.$slots).map((s) => s({})); } });
  }
  app.component('router-link', { render() { return this.$slots.default?.(); } });
  app.config.warnHandler = () => {};
  return (await renderToString(app)).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
const BRUTE = /\b20\d\d-\d\d-\d\d\b|\bnull\b|undefined/;

test('les préconisations : dates en clair, et rien sur le jury quand sa date n’est pas connue', async () => {
  const api = await import('../src/api/council.js');
  const rang = (o) => ({ name: 'P', student: 'E', student_name: 'Ama K.', body: 'Suivre le tutorat.', owner: 'M. Dossou', rendered_on: '', due_on: null,
    days_left: null, status: 'propose', status_label: 'Active', finding: null, kind: 'contrat', ...o });
  const vu = await texte('views/CouncilRecommendationsView.vue', { 'council.js': { ...api, listCouncilPreconisations: async () => ({
    jury_date: '—', days_to_jury: null, types: [{ key: 'contrat', label: 'Contrat de remédiation', closes: 'Au constat', needs_finding: true, count: 2 }], count: 2, closed: 0, missing_findings: 1,
    items: [rang({}), rang({ name: 'Q', due_on: '2027-01-30', finding: { verdict: 'Atteints', posted_on: '2026-12-31', posted_by: 'M. Dossou', text: '' } })] }) } });
  assert.match(vu, /Constat posé le 31 décembre 2026 par M\. Dossou/);
  assert.match(vu, /30 janvier 2027/);
  assert.match(vu, /Contrat de Ama K\.\s*\. Sans ce constat|Contrat de Ama K\. Sans ce constat/);
  assert.doesNotMatch(vu, /jury du —|Rendue le/);
  assert.doesNotMatch(vu, BRUTE);
});

test('les seuils d’absence : ce que le serveur ne donne pas ne laisse pas de trou', async () => {
  const api = await import('../src/api/council.js');
  const vu = await texte('views/CouncilAbsenceView.vue', { 'council.js': { ...api, listAbsenceThresholds: async () => ({ programs: null, blocks: [{ key: 'first',
    level: 1, title: 'Premier seuil', verb: 'À prononcer', note: '', count: 1, items: [{ student: 'E', student_name: 'Ama K.', program_label: '', sessions: 11,
      modules: null, last_absence: '', level: 1, first_pronounced: false, status: 'incomplete', status_label: 'À prononcer', acts: [] }] }] }) } });
  assert.match(vu, /11 séances/);
  assert.doesNotMatch(vu, /\/ .{0,4} ?modules|dernière absence le/);
  assert.doesNotMatch(vu, BRUTE);
});

test('la maquette : la trace en clair, et le nom plutôt que le compte', async () => {
  const vrai = await import('../src/api/structure.js');
  const trace = { proposed_by: 'a.k@lanem.test', proposed_by_name: 'Ama K.', proposed_on: '2026-12-01 09:00:00.1', validated_on: '2026-12-31 03:40:12.809217' };
  const { lire } = await jouerEcran('views/StructureView.vue', { 'useSession.js': session, 'useAcademicContext.js': contexte,
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), load: async () => {} }) },
    'structure.js': { ...vrai, getStructureTree: async () => ({ nodes: [], semestres: [], maquette: trace }), getUeDetail: async () => ({ maquette: trace }) } });
  await calme();
  assert.equal(lire('validatedLead'), 'Maquette validée le 31 décembre 2026.');
  assert.match(lire('attribution'), /Proposée le 1er décembre 2026 par .*Ama K\./);
});

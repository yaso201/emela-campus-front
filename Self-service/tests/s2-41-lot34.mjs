// S2 — MANDAT-41, lot 34 : l'étudiant sait de quoi, ou de qui, parle chaque évaluation ; un lien l'ouvre ; une réponse envoyée se dit ; la réponse du support reste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';
import * as Vue from 'vue';
import { renderToString } from 'vue/server-renderer';

const SRC = new URL('../src/', import.meta.url);
const js = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const source = readFileSync(new URL('composables/useEvals.js', SRC), 'utf8');
const pures = source.slice(source.indexOf('// S2 — MANDAT-41, lot 34'), source.indexOf('export function useEvals'));
const { consequence, moment, sujet } = await import(js(pures));

/** La page telle qu'elle est compilée ; le serveur, le profil et l'adresse viennent de `monde`. */
async function page(monde, rendue) {
  globalThis.__monde = monde;
  const { descriptor } = parse(readFileSync(new URL('pages/EvalsPage.vue', SRC), 'utf8'));
  let code = compileScript(descriptor, { id: 'essai' + Math.random(), inlineTemplate: rendue, templateOptions: { ssr: rendue, ssrCssVars: [] } }).content;
  const vue = import.meta.resolve('vue');
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    let but;
    if (d.endsWith('.vue')) but = js('export default { render: () => null };');
    else if (d === 'vue-router') but = js('export const useRoute = () => ({ query: globalThis.__monde.query || {} });');
    else if (d.includes('profile')) but = js("export const useProfileStore = () => ({ status: 'loaded', profile: 'student', isLoading: false, isGuest: false });");
    else if (d.includes('useEvals')) but = js(pures + 'export const useEvals = () => globalThis.__monde.evals;');
    else but = d === 'vue' ? vue : import.meta.resolve(d);
    code = code.replace(tout, `import ${quoi} from '${but}'`);
  }
  return (await import(js(code))).default;
}
const evals = (campagnes, plus = {}) => ({ campaigns: Vue.ref(campagnes), error: Vue.ref(null), loading: Vue.ref(false), questionnaireLoading: Vue.ref(false), submitting: Vue.ref(false),
  loadCampaigns: async () => {}, loadQuestionnaire: async (name) => ({ campaign: name, questions: [{ name: 'Q1', question_type: 'Texte libre' }] }), submitResponse: async () => ({}), ...plus });
const jouer = async (monde) => {
  const l = (await page(monde, false)).setup({}, { expose() {} });
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r));
  return l;
};
const lire = async (monde) => (await renderToString(Vue.createSSRApp(await page(monde, true)))).replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const campagne = (plus) => ({ name: 'E1', course_name: 'Réseau', subject: 'le module dans son ensemble', student_group: 'LIS-TD1', campaign_type: 'Finale', start_date: '2027-10-01', end_date: '2027-10-08',
  completion_status: 'Non commencée', blocking_mode: 'Strict', is_blocked: true, ...plus });
const TROIS = [campagne(), campagne({ name: 'E2', subject: "l'enseignement de Rosine H." }), campagne({ name: 'E3', subject: "l'enseignement de Koffi A.", completion_status: 'Soumise' })];

test('chaque évaluation d’un module dit de quoi elle parle, sans mot de réglage', async () => {
  const lu = await lire({ evals: evals(TROIS) });
  for (const dit of ['Le module dans son ensemble', /L(&#39;|')enseignement de Rosine H\./, /L(&#39;|')enseignement de Koffi A\./, /En fin de module · LIS-TD1 · jusqu’au 0?8 octobre 2027/]) assert.match(lu, new RegExp(dit));
  assert.doesNotMatch(lu, /Strict|Mode résultats|Fenêtre ouverte|Finale/);
  assert.equal(lu.match(/vos résultats restent fermés/g).length, 2, 'rien à lever sur celle qui est répondue');
});

test('le seul enseignant d’un module ne se précise pas', () => {
  assert.deepEqual([sujet(campagne({ subject: '' })), sujet(null)], ['', '']);
  assert.deepEqual([moment({ campaign_type: 'Intermédiaire' }), moment({ campaign_type: 'Finale' })], ['En cours de module', 'En fin de module']);
  assert.match(consequence(campagne({ campaign_type: 'Intermédiaire' })), /ressources/);
  assert.equal(consequence(campagne({ is_blocked: false })), '');
});

test('l’adresse d’un avis ouvre son évaluation ; une évaluation répondue, ou inconnue, laisse la liste', async () => {
  const ouverte = await jouer({ evals: evals(TROIS), query: { campaign: 'E2' } });
  assert.deepEqual([ouverte.showQuestionnaire.value, ouverte.currentCampaign.value.name], [true, 'E2']);
  for (const campaign of ['E3', 'E9', undefined]) assert.equal((await jouer({ evals: evals(TROIS), query: { campaign } })).showQuestionnaire.value, false);
});

test('une réponse envoyée se dit, et un refus garde le questionnaire ouvert', async () => {
  const l = await jouer({ evals: evals(TROIS), query: { campaign: 'E2' } });
  l.answers.value = { Q1: 'Clair.' };
  await l.submitEvaluation();
  assert.deepEqual([l.showQuestionnaire.value, l.fait.value], [false, "« Réseau », l'enseignement de Rosine H. : votre réponse est enregistrée."]);
  let lectures = 0;
  const m = await jouer({ evals: evals(TROIS, { loadCampaigns: async () => { lectures += 1; if (lectures > 1) throw new Error('Réseau coupé.'); } }), query: { campaign: 'E2' } });
  await m.submitEvaluation();
  assert.deepEqual([m.showQuestionnaire.value, m.submitError.value, lectures], [false, null, 2], 'la liste ne se relit pas, mais la réponse est partie');
  const r = await jouer({ evals: evals(TROIS, { submitResponse: async () => { throw new Error('La fenêtre est terminée.'); } }), query: { campaign: 'E2' } });
  await r.submitEvaluation();
  assert.deepEqual([r.showQuestionnaire.value, r.submitError.value.message, r.fait.value], [true, 'La fenêtre est terminée.', '']);
});

test('la réponse du support reste lisible une fois la demande close', () => {
  const detail = readFileSync(new URL('pages/SupportDetailPage.vue', SRC), 'utf8');
  assert.match(detail, /const showAgentResponse = computed\(\(\) => Boolean\(currentRequest\.value\?\.response\)\);/);
});

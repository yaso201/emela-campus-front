// S2 — MANDAT-41, lot 32 : la démission et l'abandon, vus par l'étudiant : ce qui suit un dépôt, ce qu'il peut faire, et ce qui lui est demandé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

const SRC = new URL('../src/', import.meta.url);
const js = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const source = readFileSync(new URL('composables/useDemarche.js', SRC), 'utf8');
// Les fonctions pures du composable, telles quelles ; la lecture du serveur, elle, rend `lu`.
const pures = source.slice(source.indexOf('/** S2 — MANDAT-41, lot 32'));
const { geste } = await import(js(pures));

async function ecran(rel, lu) {
  const { descriptor } = parse(readFileSync(new URL(rel, SRC), 'utf8'));
  let code = compileScript(descriptor, { id: 'essai', inlineTemplate: true, templateOptions: { ssr: true, ssrCssVars: [] } }).content;
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    let but;
    if (d.endsWith('.vue')) but = await ecran(d.replace('@/', ''), lu);
    else if (d.includes('useDemarche')) but = js(`import { ref } from '${import.meta.resolve('vue')}'; ${pures}
      export const useDemarche = () => ({ data: ref(${JSON.stringify(lu)}), items: ref(${JSON.stringify(lu?.items || [])}), loading: ref(false), error: ref(''), load() {}, perform() {} });`);
    else if (d === 'vue-router') but = js(`import { h } from '${import.meta.resolve('vue')}'; export const RouterLink = { render() { return h('a', this.$slots.default?.()); } };`);
    else but = import.meta.resolve(d);
    code = code.replace(tout, `import ${quoi} from '${but}'`);
  }
  return js(code);
}
const lire = async (rel, lu) => (await renderToString(createSSRApp((await import(await ecran(rel, lu))).default)))
  .replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const acte = (act, requires_text = null) => ({ act, method: 'm', requires_text });
const demission = (plus) => ({ name: 'DEM-1', status: 'Déposée', deposited_on: '2027-09-01', reflection_clear_from: '2027-09-06',
  deadlines: [], available_acts: [acte('cancelResignationRequest')], blocked_acts: [], ...plus });
const page = (row, open = { available: true }) => lire('pages/DemissionPage.vue', { items: [row], open });

test('après le dépôt, la page dit la suite, et la demande se retire', async () => {
  const avant = await page(demission());
  assert.match(avant, /doit d’abord vous informer par écrit .* et pas avant la fin du délai de réflexion, le 6 sept\. 2027/);
  assert.match(avant, /Retirer ma demande/);
  assert.doesNotMatch(avant, /Annuler le brouillon/);
  assert.match(await page(demission({ info_given_on: '2027-09-02' })), /peut être enregistrée par la direction des études après le 6 sept\. 2027/);
});

test('un brouillon s’annule ; une démission rétractée n’affiche plus de prise d’effet', async () => {
  assert.match(await page(demission({ status: 'Brouillon', deposited_on: null, reflection_clear_from: null })), /Annuler le brouillon/);
  const retractee = await page(demission({ status: 'Rétractée', effective_due_on: '2027-09-28', retracted_on: '2027-09-07', available_acts: [] }));
  assert.match(retractee, /Prise d’effet — /);
  assert.match(retractee, /Rétractée le 7 sept\. 2027 : votre inscription demeure/);
});

test('une démission en cours : la page dit pourquoi une autre ne se prépare pas', async () => {
  const lu = await page(demission(), { available: false, blocked_reason: 'Une démission est déjà en cours (DEM-1).' });
  assert.match(lu, /Une démission est déjà en cours \(DEM-1\)/);
  assert.doesNotMatch(lu, /Créer le brouillon/);
});

test('seule une mise en demeure sans réponse demande un geste ; une annulation n’en est pas un', () => {
  const de = (act, plus) => geste({ available_acts: [{ act: 'cancelResignationRequest' }, ...(act ? [{ act }] : [])], ...plus });
  assert.equal(de(null), null);
  assert.deepEqual(de('retractResignation'), { act: 'retractResignation', demande: false });
  assert.deepEqual(de('recordAbandonmentResponse'), { act: 'recordAbandonmentResponse', demande: true });
  assert.equal(de('recordAbandonmentResponse', { response_received_on: '2027-09-07' }), null);
});

test('abandon : une réponse se complète sans s’effacer ; prononcé, la page dit le recours', async () => {
  const constat = (plus) => lire('pages/AbandonPage.vue', { items: [{ name: 'ABF-1', status: 'Mise en demeure', deadlines: [], blocked_acts: [],
    available_acts: [acte('recordAbandonmentResponse', 'response_text')], ...plus }] });
  assert.match(await constat(), /Envoyer ma réponse/);
  assert.match(await constat({ response_received_on: '2027-09-07', response_text: 'Souffrante.' }), /Compléter ma réponse/);
  assert.match(await constat({ status: 'Prononcé', pronounced_on: '2027-09-22', available_acts: [] }), /recours par écrit .* \(Art\. 53\)/);
});

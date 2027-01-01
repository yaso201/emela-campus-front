// S2 — MANDAT-41, lot 37 : « Mes heures » dit sa période, le groupe et la nature de chaque séance, et ce qui ne compte pas au service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';
import * as Vue from 'vue';
import { renderToString } from 'vue/server-renderer';
import { periodeVoisine } from '../src/utils/planning.js';

const SRC = new URL('../src/', import.meta.url);
const js = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const SOURCE = readFileSync(new URL('pages/HeuresPage.vue', SRC), 'utf8');
const { descriptor } = parse(SOURCE);
async function page() {
  let code = compileScript(descriptor, { id: 'heures' }).content;
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    const but = d.endsWith('.vue') ? js('export default { render: () => null };')
      : d.startsWith('@/') ? new URL(d.slice(2).replace(/(\.js)?$/, '.js'), SRC).href : import.meta.resolve(d);
    code = code.replace(tout, `import ${quoi} from '${but}'`);
  }
  return (await import(js(code))).default;
}
/** Le gabarit de la page sur les valeurs qu'elle a lues ; les composants ne rendent que leur contenu et leur libellé. */
async function rendu(l) {
  const { content } = descriptor.template;
  const app = Vue.createSSRApp({ template: content, setup: () => ({ ...l }) });
  for (const [, nom] of content.matchAll(/<([A-Z]\w+)/g)) {
    if (!app.component(nom)) app.component(nom, { inheritAttrs: false, render() { return [this.$attrs.label, this.$attrs.message, this.$slots.default?.()]; } });
  }
  app.config.warnHandler = () => {};
  return (await renderToString(app)).replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replaceAll('&#39;', "'").replace(/\s+/g, ' ');
}
async function lire(reponse) {
  globalThis.window ??= globalThis;
  const avant = globalThis.fetch;
  globalThis.fetch = async () => reponse();
  try {
    const l = (await page()).setup({}, { expose() {} });
    await l.loadHours();
    return { l, texte: await rendu(l) };
  } finally { globalThis.fetch = avant; }
}
const ok = (message) => () => new Response(JSON.stringify({ message }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const LU = { period: 'month', period_label: 'Janvier 2031', total_hours: 4, service_hours: 2, session_count: 2, details: [
  { name: 'S1', date: '2031-01-20', course_name: 'Réseau', student_group: 'LIS-TD1, GL-TD1', session_type: 'CM', from_time: '08:00', to_time: '10:00', duration_hours: 2, in_service: true, mutualized: true },
  { name: 'S2', date: '2031-01-21', course_name: 'Réseau', student_group: 'LIS-TD1', session_type: 'Examen', from_time: '08:00', to_time: '10:00', duration_hours: 2, in_service: false, mutualized: false }] };

test('un mois s’avance depuis son premier jour : aucun mois ne se saute', () => {
  assert.equal(periodeVoisine('month', '2031-01-31', 1), '2031-02-01');
  assert.equal(periodeVoisine('month', '2031-03-31', -1), '2031-02-01');
  assert.equal(periodeVoisine('month', '2031-12-15', 1), '2032-01-01');
  assert.equal(periodeVoisine('week', '2031-01-29', 1), '2031-02-05');
  assert.equal(periodeVoisine('year', '2032-02-29', 1), '2033-01-01');
});

test('ce qui ne compte pas au service se calcule ; un service entier n’en dit rien', async () => {
  const { l } = await lire(ok(LU));
  assert.equal(l.horsService.value, 2);
  assert.equal(l.hours.value.period_label, 'Janvier 2031');
  assert.equal((await lire(ok({ ...LU, service_hours: 4 }))).l.horsService.value, 0);
});

test('un refus se dit en phrase, jamais « HTTP 403 »', async () => {
  const { l } = await lire(() => new Response(JSON.stringify({ exc_type: 'PermissionError' }), { status: 403 }));
  assert.ok(l.error.value);
  assert.doesNotMatch(l.error.value, /HTTP|403/);
});

test('la page dit la période, le groupe, la nature, le cours commun et l’épreuve hors service', async () => {
  const { texte } = await lire(ok(LU));
  assert.match(texte, /Janvier 2031/);
  assert.match(texte, /20 janv\. · CM · LIS-TD1, GL-TD1 · cours commun, compté une fois/);
  assert.match(texte, /21 janv\. · Examen · LIS-TD1 · hors service/);
  assert.match(texte, /dont 2 h hors service/);
  assert.match((await lire(ok({ ...LU, total_hours: 0, service_hours: 0, session_count: 0, details: [] }))).texte, /la scolarité l’a dite tenue au planning/);
});

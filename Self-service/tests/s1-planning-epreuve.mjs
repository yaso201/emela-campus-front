// S1 — MANDAT-40, lot 69 (E-45) : une épreuve publiée se lit comme une épreuve ; toutes les vues la disaient « Cours ».
//   Exécution : `node --test tests/s1-planning-epreuve.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

const url = (rel) => new URL(`../src/${rel}`, import.meta.url);
/** L'écran entier, compilé tel quel ; ses composants enfants se chargent de même. */
async function composant(rel) {
  const { descriptor } = parse(readFileSync(url(rel), 'utf8'));
  let code = compileScript(descriptor, { id: 'essai', inlineTemplate: true, templateOptions: { ssr: true, ssrCssVars: [] } }).content;
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    const cible = d.startsWith('@/') ? url(d.slice(2)).href : d.startsWith('.') ? new URL(d, url(rel)).href : import.meta.resolve(d);
    const vraie = cible.endsWith('.vue') ? await adresse(cible.split('/src/')[1]) : /\.m?js$/.test(cible) ? cible : `${cible}.js`;
    code = code.replace(tout, `import ${quoi} from '${vraie}'`);
  }
  return code;
}
const adresse = async (rel) => 'data:text/javascript;base64,' + Buffer.from(await composant(rel)).toString('base64');
const dire = async (rel, props) => (await renderToString(createSSRApp((await import(await adresse(rel))).default, props)))
  .replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const JOUR = '2031-01-08';
const seance = (exam_label) => ({ name: `S-${exam_label}`, title: 'Algèbre', date: JOUR, from_time: '08:00:00', to_time: '10:00:00', room: 'Amphi A', status: 'Planifié', exam_label });
const VUES = [
  ['l’agenda', 'components/planning/PlanningAgenda.vue', {}],
  ['le jour', 'components/planning/PlanningDay.vue', { date: JOUR }],
  ['la semaine', 'components/planning/PlanningWeek.vue', { currentDate: JOUR }],
  ['le mois', 'components/planning/PlanningMonth.vue', { currentDate: JOUR }],
];

for (const [nom, rel, props] of VUES) {
  test(`${nom} : l’épreuve dit son nom, et pas « Cours » ; un cours reste un cours`, async () => {
    const epreuve = await dire(rel, { ...props, sessions: [seance('Examen')] });
    assert.match(epreuve, /Examen/); assert.doesNotMatch(epreuve, /Cours/); assert.match(epreuve, /Algèbre/);
    const cours = await dire(rel, { ...props, sessions: [seance(null)] });
    assert.doesNotMatch(cours, /Examen/); assert.match(cours, /Algèbre/);
  });
}

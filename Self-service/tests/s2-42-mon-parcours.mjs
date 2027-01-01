// S2 — MANDAT-42, lot 25 : « Mon parcours » dit le niveau en toutes lettres, et une inscription à l'année entière n'est pas un oubli.
//   Exécution : `node --test tests/s2-42-mon-parcours.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

const url = (rel) => new URL(`../src/${rel}`, import.meta.url);
/** Le bloc tel quel ; seule la lecture du serveur est remplacée par `data`. */
async function lire(data) {
  const { descriptor } = parse(readFileSync(url('components/blocks/AcademicContextBlock.vue'), 'utf8'));
  const vide = 'data:text/javascript,' + encodeURIComponent('export default { render: () => null }');
  let code = compileScript(descriptor, { id: 'essai', inlineTemplate: true, templateOptions: { ssr: true, ssrCssVars: [] } }).content;
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    const but = d.endsWith('.vue') ? vide : d.includes('useFrappeCall')
      ? 'data:text/javascript,' + encodeURIComponent(`export const useFrappeCall = () => (${JSON.stringify({ data, loading: false, error: null })})`) : import.meta.resolve(d);
    code = code.replace(tout, `import ${quoi} from '${but}'`);
  }
  const bloc = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default;
  return (await renderToString(createSSRApp(bloc))).replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
const fiche = (plus) => ({ student_id: 'E-1', program: 'LMI', academic_level: 'LMI-L1', academic_level_label: 'Licence 1', academic_status: 'ACT',
  academic_status_label: 'Actif', academic_year: '2026-2027', academic_term: null, student_group: null, warnings: ['no_academic_term', 'no_student_group'], ...plus });

test('le niveau se lit en toutes lettres ; sans libellé, le code reste', async () => {
  const lu = await lire(fiche()); assert.match(lu, /LMI · Licence 1/); assert.doesNotMatch(lu, /LMI-L1/);
  assert.match(await lire(fiche({ academic_level_label: undefined })), /LMI · LMI-L1/);
});

test('inscrit à l’année entière : la fiche le dit, sans avertir d’un oubli ; le groupe manquant reste signalé', async () => {
  const lu = await lire(fiche()); assert.match(lu, /Année : 2026-2027 Année entière/);
  assert.doesNotMatch(lu, /Semestre non renseigné/); assert.match(lu, /Groupe non renseigné/);
});

test('un semestre se dit ; sans inscription, l’oubli reste signalé', async () => {
  assert.match(await lire(fiche({ academic_term: 'S1', warnings: [] })), /Semestre : S1/);
  const sans = await lire(fiche({ academic_year: null, warnings: ['no_academic_year', 'no_academic_term'] }));
  assert.match(sans, /Semestre non renseigné/); assert.doesNotMatch(sans, /Année entière/);
});

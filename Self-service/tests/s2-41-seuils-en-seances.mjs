// S2 — MANDAT-41 (E-41-24) : la carte « Assiduité » compte les seuils en séances du semestre, comme le courrier que l'étudiant reçoit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compileScript } from '@vue/compiler-sfc';

const SRC = new URL('../src/', import.meta.url);
const js = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
async function carte(payload) {
  globalThis.__assiduite = { data: { payload: { has_data: true, ...payload } } };
  let code = compileScript(parse(readFileSync(new URL('components/blocks/AttendanceBlock.vue', SRC), 'utf8')).descriptor, { id: 'assiduite' }).content;
  for (const [tout, quoi, d] of [...code.matchAll(/import ([^;]+?) from ['"]([^'"]+)['"]/g)]) {
    const but = d.endsWith('.vue') ? js('export default {};') : d.includes('useFrappeCall') ? js('export const useFrappeCall = () => globalThis.__assiduite;') : import.meta.resolve(d);
    code = code.replace(tout, `import ${quoi} from '${but}'`);
  }
  const l = (await import(js(code + `//${Math.random()}`))).default.setup({}, { expose() {} });
  return { statut: l.thresholdStatus.value, dit: l.thresholdLabel.value, ou: l.position.value, suite: l.suite.value, seances: l.seances.value };
}

test('10 séances sont sous le seuil ; la 11e et la 16e le passent', async () => {
  for (const [n, statut, ou, suite] of [[0, 'validated', 0, /avertissement écrit/], [10, 'validated', 50, /Au-delà de 10/], [11, 'compensated', 55, /Seuil de 10 séances passé : avertissement écrit/],
    [15, 'compensated', 75, /Au-delà de 15/], [16, 'blocked', 80, /Seuil de 15 séances passé : convocation/], [40, 'blocked', 100, /conseil de discipline/]]) {
    const c = await carte({ term_unjustified: n, unjustified_rate: 8 });
    assert.deepEqual([c.statut, c.ou], [statut, ou], String(n));
    assert.match(c.suite, suite);
  }
  assert.equal((await carte({ term_unjustified: 1 })).dit, '1 séance');
});

test('hors d’un semestre, aucun compte ne s’invente', async () => {
  assert.equal((await carte({ term_unjustified: null })).seances, null);
});

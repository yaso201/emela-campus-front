// S1 — MANDAT-40, lot 39 : dans « Mes documents », une pièce révoquée ne porte plus un « Vérifié » vert.
//   Exécution : `node --test tests/s1-file3-bibliotheque.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';
import { createSSRApp } from 'vue';
import { compile } from 'vue/dist/vue.cjs.js';
import { renderToString } from 'vue/server-renderer';

const { descriptor } = parse(readFileSync(new URL('../src/pages/DocumentsPage.vue', import.meta.url), 'utf8'));
const script = descriptor.scriptSetup.content;
const plat = (n) => [n, ...(n.children || []).flatMap(plat)];
const balises = descriptor.template.ast.children.flatMap(plat).filter((n) => n.tag);
const meta = balises.filter((n) => n.tag === 'div' && n.loc.source.includes('item.verification_code')).at(-1).loc.source;
const horsUsage = script.includes('const horsUsage') ? new Function(script.match(/^const horsUsage = .*$/m)[0] + '\nreturn horsUsage;')() : () => false;
const lire = async (item) => (await renderToString(createSSRApp({ render: compile(meta), setup: () => ({ item, horsUsage, formatAmount: String }) }))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('révoquée ou remplacée, la pièce se dit hors d’usage ; valable, elle reste vérifiée', async () => {
  const piece = { source: 'academic', verified: true, verification_code: '9B17' };
  assert.equal(await lire({ ...piece, category: 'archives', status: 'Révoqué' }), 'Code : 9B17 Cette pièce n’est plus valable.');
  assert.equal(await lire({ ...piece, category: 'officiels', status: 'Active' }), 'Code : 9B17 Vérifié');
  assert.equal(await lire({ source: 'mandatory', category: 'archives', verified: true }), 'Vérifié', 'la validation d’un règlement archivé reste acquise');
});

test('ni type brut du serveur, ni date à l’envers', () => {
  assert.doesNotMatch(descriptor.template.content, /document_type/);
  assert.match(script, /import \{ formatDate \} from '@\/composables\/useDemarche'/);
});

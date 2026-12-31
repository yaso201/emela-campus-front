// tests/s1-structure-ecran.mjs — S1, MANDAT-40 : jouer un écran sous node, sans navigateur (l'outil des tests `s1-*`).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileScript, parse } from '@vue/compiler-sfc';
import * as Vue from 'vue';
import * as VueComplet from 'vue/dist/vue.cjs.js';
import { renderToString } from 'vue/server-renderer';

globalThis.location = globalThis.location || { search: '', href: 'http://gestion.test/' };
export const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const tic = () => new Promise((r) => setTimeout(r, 0));
export const calme = async () => { for (let i = 0; i < 12; i += 1) await tic(); };

/**
 * Joue le `<script setup>` d'un écran : ses imports sont résolus — `faux` d'abord (par nom de fichier), le vrai module
 * sinon, un composant `.vue` par un objet vide — et le composant est monté sans gabarit. Rend ses liaisons.
 * Des `props` réactives (`Vue.reactive`) se changent après le montage, comme par un parent.
 */
export async function jouerEcran(rel, faux, props = {}) {
  const fichier = path.join(racine, rel);
  const { descriptor } = parse(readFileSync(fichier, 'utf8'), { filename: fichier });
  const compile = compileScript(descriptor, { id: 's1', inlineTemplate: false }).content;
  const modules = {};
  const importes = [...compile.matchAll(/^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?$/gm)];
  for (const [, , source] of importes) {
    if (source === 'vue') modules[source] = Vue;
    else if (faux[path.basename(source)]) modules[source] = faux[path.basename(source)];
    else if (source.endsWith('.vue')) modules[source] = { default: {} };
    else if (source.endsWith('components/index.js')) modules[source] = new Proxy({}, { get: () => ({}) });
    else modules[source] = await import(path.resolve(path.dirname(fichier), source));
  }
  let corps = compile;
  for (const [tout, noms, source] of importes) {
    const acces = `__m[${JSON.stringify(source)}]`;
    const propre = noms.replace(/\s+/g, ' ').trim();
    const defaut = /^(\w+)/.exec(propre)?.[1];
    const accolades = /\{([^}]*)\}/.exec(propre)?.[1];
    const espace = /\* as (\w+)/.exec(propre)?.[1];
    corps = corps.replace(tout, [
      defaut ? `const ${defaut} = ${acces}.default;` : '',
      espace ? `const ${espace} = ${acces};` : '',
      accolades ? `const { ${accolades.replace(/ as /g, ': ')} } = ${acces};` : '',
    ].join(' '));
  }
  const composant = new Function('__m', corps.replace(/export default/, 'return'))(modules);
  let liaisons;
  const { setup } = composant;
  const monte = { ...composant, setup: (p, c) => { liaisons = setup(p, c); return () => null; } };
  const app = Vue.createRenderer(rendu()).createApp({ render: () => Vue.h(monte, { ...props }) });
  app.mount({});
  await calme();
  const lire = (k) => Vue.unref(liaisons[k]);
  return { l: liaisons, lire };
}
const rendu = () => ({
  insert() {}, remove() {}, patchProp() {}, createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null,
});

/** Le texte que montre l'écran : ses vraies liaisons (`jouerEcran`) dans son vrai gabarit. Un composant enfant ne rend que ses emplacements. */
export async function texteRendu(rel, liaisons) {
  const { content } = parse(readFileSync(path.join(racine, rel), 'utf8')).descriptor.template;
  const app = VueComplet.createSSRApp({ template: content, setup: () => ({ ...liaisons }) });
  for (const [, nom] of content.matchAll(/<([A-Z]\w+)/g)) {
    if (!app.component(nom)) app.component(nom, { inheritAttrs: false, render() { return Object.values(this.$slots).map((s) => s({})); } });
  }
  app.component('router-link', { inheritAttrs: false, render() { return this.$slots.default?.(); } });
  app.config.warnHandler = () => {};
  return (await renderToString(app)).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

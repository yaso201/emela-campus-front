// S2 — MANDAT-41, lot 27 : la page du stage dit d'avance ce que la fiche refuserait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { parse } from '@vue/compiler-sfc';

// « @/ » est l'alias de Vite : sans lui, le module ne se charge pas ici.
registerHooks({ resolve: (nom, contexte, suite) => suite(nom.startsWith('@/') ? new URL('../src/' + nom.slice(2), import.meta.url).href : nom, contexte) });
const { useInternship } = await import('../src/composables/useInternship.js');

const gabarit = parse(readFileSync(new URL('../src/pages/InternshipPage.vue', import.meta.url), 'utf8')).descriptor.template.ast;
const balises = (function plat(n) { return [n, ...(n.children || []).flatMap(plat)]; }(gabarit)).filter((n) => n.tag);
const dir = (n, nom, arg) => n.props.find((p) => p.name === nom && (!arg || p.arg?.content === arg))?.exp?.content;

async function charge(reponse) {
  globalThis.window = { csrf_token: '' };
  globalThis.fetch = async () => new Response(JSON.stringify({ message: reponse }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const s = useInternship();
  await s.loadInternship();
  return s;
}

test('le refus du serveur est retenu, puis effacé quand il tombe', async () => {
  const phrase = 'Les stages de votre filière, Licence BBA, ne sont pas encore réglés. Signalez-le à la scolarité.';
  assert.equal((await charge({ has_internship: false, internship: null, declare_refusal: phrase })).declareRefusal.value, phrase);
  assert.equal((await charge({ has_internship: false, internship: null, declare_refusal: null })).declareRefusal.value, null);
  assert.equal((await charge({ has_internship: false, internship: null })).declareRefusal.value, null);   // un serveur d'avant ce lot
});

test('la fiche ne s’ouvre pas quand elle serait refusée, et le dernier stage clos reste affiché', () => {
  assert.equal(dir(balises.find((n) => n.tag === 'form'), 'else-if'), '!declareRefusal');
  const alertes = balises.filter((n) => n.tag === 'AlertBlock').map((n) => [dir(n, 'if'), dir(n, 'bind', 'description')]);
  assert.ok(alertes.some(([si, dit]) => si === 'declareRefusal && !submitSuccess' && dit === 'declareRefusal'));
  const clos = alertes.find(([si]) => si === 'clos && !submitSuccess');
  assert.match(clos[1], /!declareRefusal && clos\.apres/, 'la page inviterait à déclarer un stage qu’elle refuse');
});

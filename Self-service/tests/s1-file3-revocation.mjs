// S1 — MANDAT-40, lot 34 (E-19) : une pièce révoquée ne se présente plus comme bonne à remettre.
//   Exécution : `node --test tests/s1-file3-revocation.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';

const { descriptor } = parse(readFileSync(new URL('../src/components/documents/MesDemandesDocuments.vue', import.meta.url), 'utf8'));
const script = descriptor.scriptSetup.content;
const plat = (n) => [n, ...(n.children || []).flatMap(plat)];
const balises = descriptor.template.ast.children.flatMap(plat).filter((n) => n.tag);
const dir = (n, nom) => n.props.find((p) => p.name === nom)?.exp?.content;
const { revoquee, ton } = new Function(`${script.slice(script.indexOf('const revoquee'))}\nreturn { revoquee, ton };`)();

test('la révocation se lit au statut de la pièce, tel que le serveur l’écrit', () => {
  assert.equal(revoquee({ status: 'Émise', issued_status: 'Révoqué' }), true);
  for (const d of [{ status: 'Émise', issued_status: 'Émis' }, { status: 'Émise' }, { status: 'Refusée', issued_status: null }]) assert.equal(revoquee(d), false);
});

test('le mot du statut prend la couleur du refus, pas celle du succès', () => {
  assert.match(ton({ status: 'Émise', issued_status: 'Révoqué' }), /error/);
  assert.match(ton({ status: 'Émise', issued_status: 'Émis' }), /success/);
  assert.match(ton({ status: 'Demandée' }), /warning/);
});

test('le cadre de la révocation passe avant le cadre vert, avec sa date et son motif', () => {
  const cadre = balises.find((n) => dir(n, 'if') === 'revoquee(d)');
  assert.ok(cadre, 'le cadre de la révocation');
  for (const mot of ['d.revoked_on', 'd.revocation_reason', 'plus valable']) assert.ok(cadre.loc.source.includes(mot), mot);
  const vert = balises.find((n) => n.loc.source.startsWith('<div') && dir(n, 'else-if') === "d.status === 'Émise'");
  assert.ok(vert, 'le cadre vert ne vient qu’à défaut');
  assert.ok(vert.loc.start.offset > cadre.loc.end.offset);
});

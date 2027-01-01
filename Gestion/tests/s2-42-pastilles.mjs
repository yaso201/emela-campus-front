// tests/s2-42-pastilles.mjs — S2, MANDAT-42, lot 19 : les pastilles du menu suivent les actes (E-42-20).
//
// Avant : elles se lisaient une fois, à l'ouverture. La dernière demande décidée, « Justificatifs 2 » restait affiché.
//   Exécution : `node --test tests/s2-42-pastilles.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useActe } from '../src/composables/useActe.js';
import { useCompteurs } from '../src/composables/useCompteurs.js';

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const file = (n) => ({ total: n, overdue: 0, by_domain: { justificatifs: n } });
/** Un serveur dont le compte change, et qui retient combien de fois on l'a lu. */
function serveur(reponses) {
  const s = { lectures: 0 };
  s.lire = async () => { s.lectures += 1; const r = reponses[Math.min(s.lectures, reponses.length) - 1]; if (r instanceof Error) throw r; return r; };
  return s;
}

test('un acte réussi fait relire les pastilles', async () => {
  const s = serveur([file(2), file(1)]);
  const { counts, relire } = useCompteurs(s.lire, { delai: 5 });
  await relire();
  assert.equal(counts.value.by_domain.justificatifs, 2);
  await useActe().jouer(async () => 'ok');
  await attendre(30);
  assert.equal(counts.value.by_domain.justificatifs, 1);
  assert.equal(s.lectures, 2);
});

test('un acte refusé ne les fait pas relire, et son refus reste dit', async () => {
  const s = serveur([file(2)]);
  const { relire } = useCompteurs(s.lire, { delai: 5 });
  await relire();
  await assert.rejects(useActe().jouer(async () => { throw new Error('Refusé.'); }), /Refusé/);
  await attendre(30);
  assert.equal(s.lectures, 1);
});

test('deux actes qui se suivent : une seule relecture', async () => {
  const s = serveur([file(3), file(1)]);
  const { relire } = useCompteurs(s.lire, { delai: 20 });
  await relire();
  const { jouer } = useActe();
  await jouer(async () => 1);
  await jouer(async () => 2);
  await attendre(60);
  assert.equal(s.lectures, 2);
});

test('une première lecture refusée ne se répète pas à chaque acte ; une panne plus tard garde les pastilles', async () => {
  const refuse = serveur([new Error('403')]);
  const a = useCompteurs(refuse.lire, { delai: 5, repos: 0 });
  await a.relire();
  await useActe().jouer(async () => 1);
  a.relireSiAncien();
  await attendre(30);
  assert.equal(refuse.lectures, 1);
  assert.equal(a.counts.value.total, 0);

  const panne = serveur([file(2), new Error('502')]);
  const b = useCompteurs(panne.lire, { delai: 5 });
  await b.relire();
  await useActe().jouer(async () => 1);
  await attendre(30);
  assert.equal(panne.lectures, 2);
  assert.equal(b.counts.value.total, 2);
});

test('changer d’écran : relues si la dernière lecture a vieilli, pas avant', async () => {
  const s = serveur([file(2), file(4)]);
  const { counts, relire, relireSiAncien } = useCompteurs(s.lire, { repos: 40 });
  await relire();
  relireSiAncien();
  assert.equal(s.lectures, 1);
  await attendre(50);
  relireSiAncien();
  await attendre(5);
  assert.equal(s.lectures, 2);
  assert.equal(counts.value.total, 4);
});

test('une lecture partie avant ne recouvre pas la plus récente', async () => {
  const attentes = [];
  const { counts, relire } = useCompteurs(() => new Promise((r) => attentes.push(r)));
  const lente = relire();
  const vive = relire();
  attentes[1](file(1)); await vive;
  attentes[0](file(9)); await lente;
  assert.equal(counts.value.total, 1);
});

test('la coquille lit ses pastilles par ce module, à l’ouverture et au changement d’écran', () => {
  const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
  assert.match(app, /useCompteurs\(workQueueCounts\)/);
  assert.match(app, /await relireLesPastilles\(\)/);
  assert.match(app, /watch\(\(\) => route\.fullPath, \(\) => \{\s*clearDenial\(\);\s*relireSiAncien\(\)/);
});

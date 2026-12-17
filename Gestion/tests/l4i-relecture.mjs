// tests/l4i-relecture.mjs — L4I (MANDAT-24) · E3 : la relecture garde l'écran (D-FRONT-RELECTURE-SQUELETTE-01).
//
// Une relecture AVEC LES MÊMES PARAMÈTRES que le dernier chargement réussi ne repasse plus au squelette : l'état reste
// `ready` (ou `empty`), la donnée reste, le succès partiel reste jusqu'à la réponse ; à la réponse, la nouvelle donnée
// remplace l'ancienne. Les paramètres se comparent par une empreinte stable (récursive, clés triées, `undefined`
// écartés). Un CHANGEMENT de paramètres repasse au squelette, comme avant (VERDICT-MANDAT-24-PC1, Q-24-5 a : « premier
// chargement d'un même objet ») : sans cette borne, l'écran montrerait les lignes de l'année A sous le contexte B.
// Une relecture qui échoue rend l'erreur, une relecture refusée rend le refus. La garde de la réponse périmée (audit
// § 9 a, b, c) ne change pas.
//   Exécution : `node --test tests/l4i-relecture.mjs` (rouge sur `ddf71fd` : la relecture repasse à `loading`).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { useResource, denial } from '../src/composables/useResource.js';
import { denied } from '../src/api/client.js';

const settle = () => new Promise((r) => setTimeout(r, 0));

/** Un chargeur dont chaque appel attend qu'on le règle. */
function chargeur() {
  const appels = [];
  const loader = (p) => new Promise((resolve, reject) => appels.push({ p, resolve, reject }));
  return { appels, loader };
}

const lignes = (n, prefixe = 'L') => ({ items: Array.from({ length: n }, (_, i) => ({ name: prefixe + i })) });

test('E3 : une relecture aux mêmes paramètres (clés dans un autre ordre) garde l\'état, la donnée et le succès partiel', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ academic_year: '2026-2027', term: 'S1', filtres: { b: 2, a: 1 } });
  appels[0].resolve({ ...lignes(3), partial_message: '2 lignes sur 3 passées.' });
  await settle();
  assert.equal(r.state.value, 'ready');
  const avant = r.data.value;

  r.load({ filtres: { a: 1, b: 2 }, term: 'S1', academic_year: '2026-2027', vide: undefined });
  assert.equal(r.state.value, 'ready', 'la relecture est repassée au squelette');
  assert.equal(r.data.value, avant, 'la donnée a disparu pendant la relecture');
  assert.equal(r.partial.value, '2 lignes sur 3 passées.', 'le succès partiel a clignoté');

  appels[1].resolve(lignes(5, 'N'));
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.data.value.items.length, 5, 'la nouvelle donnée remplace l\'ancienne');
  assert.equal(r.partial.value, '', 'le succès partiel suit la nouvelle réponse');
});

test('E3 : un état vide relu reste vide pendant la relecture', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ program: 'P1' });
  appels[0].resolve(lignes(0));
  await settle();
  assert.equal(r.state.value, 'empty');
  r.load({ program: 'P1' });
  assert.equal(r.state.value, 'empty');
  appels[1].resolve(lignes(2));
  await settle();
  assert.equal(r.state.value, 'ready');
});

test('E3 : d\'autres paramètres repassent au squelette (jamais l\'année A sous le contexte B)', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ academic_year: 'A', term: 'S1' });
  appels[0].resolve(lignes(3));
  await settle();
  r.load({ academic_year: 'B', term: 'S1' });
  assert.equal(r.state.value, 'loading');
  r.load({ academic_year: 'B', term: 'S1', extra: { x: [1, 2] } });
  assert.equal(r.state.value, 'loading', 'un paramètre de plus est un autre objet');
  appels[2].resolve(lignes(1));
  await settle();
  r.load({ academic_year: 'B', term: 'S1', extra: { x: [2, 1] } });
  assert.equal(r.state.value, 'loading', 'l\'ordre d\'une liste compte');
});

test('E3 : une relecture qui échoue rend l\'erreur ; une relecture refusée rend le refus', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ k: 1 });
  appels[0].resolve(lignes(2));
  await settle();
  r.load({ k: 1 });
  appels[1].reject(new Error('panne'));
  await settle();
  assert.equal(r.state.value, 'error');
  assert.equal(r.error.value?.message, 'panne');

  r.load({ k: 1 });
  assert.equal(r.state.value, 'loading', 'après une erreur, la relecture repasse au squelette');
  appels[2].resolve(lignes(2));
  await settle();
  r.load({ k: 1 });
  appels[3].reject(denied('Refusé.'));
  await settle();
  assert.equal(r.state.value, 'denied');
  denial.value = null;
});

test('E3 : la réponse périmée ne gagne toujours pas (audit § 9 a, b, c)', async () => {
  const six = lignes(6, 'G');
  {
    const { appels, loader } = chargeur();
    const a = useResource(loader);
    a.load({ program: null });
    a.load({ program: 'Bachelor Administration' });
    appels[1].resolve({ items: [] });
    await settle();
    appels[0].resolve(six);
    await settle();
    assert.equal(a.state.value, 'empty');
    assert.equal(a.data.value.items.length, 0);
  }
  {
    const { appels, loader } = chargeur();
    const b = useResource(loader);
    b.load({ program: null });
    b.load({ program: 'X' });
    appels[1].resolve(six);
    await settle();
    appels[0].reject(new Error('réseau'));
    await settle();
    assert.equal(b.state.value, 'ready');
    assert.equal(b.error.value, null);
  }
  {
    // La même course, sur une relecture : la réponse de la relecture dépassée n'écrase pas la récente.
    const { appels, loader } = chargeur();
    const c = useResource(loader);
    c.load({ k: 1 });
    appels[0].resolve(six);
    await settle();
    c.load({ k: 1 });
    c.load({ k: 1 });
    appels[2].resolve(lignes(2));
    await settle();
    appels[1].resolve(lignes(9));
    await settle();
    assert.equal(c.data.value.items.length, 2);
  }
});

// tests/l4i-relecture.mjs — L4I (MANDAT-24), INVERSÉ par MANDAT-33 (lot E) : une relecture aux mêmes paramètres
// GARDE l'écran.
//
// Histoire. VERDICT-MANDAT-24-STOP-E3 (17/12/2026, option A) avait retiré E3 (D-FRONT-RECHARGE-SQUELETTE-01) : garder
// l'écran laissait les boutons d'un acte déjà joué cliquables pendant la relecture, et le serveur ne gardait pas tous
// ses actes contre un second clic. Ce contrat figeait alors le squelette, et annonçait qu'il s'inverserait « le jour où
// E3 revient ». VERDICT-MANDAT-33-PC1 (Q-33-7 (a)) lève STOP-E3 (les gardes du back sont fermées, lot D2) et accorde
// cette inversion, des tests 1 à 3 seuls ; le lot B de MANDAT-33 tient chaque acte de la gestion jusqu'à la fin de sa
// relecture (`useActe.jouer`, `tests/leg-acte.mjs`), et VERDICT-MANDAT-33-STOP-E y fait entrer les deux écrans du
// conseil.
//
// Les tests 1 à 3 disent donc le contraire d'avant : une relecture AUX MÊMES PARAMÈTRES, depuis un écran rendu, garde
// l'état, la donnée et le succès partiel, et lève `refreshing` le temps de la relecture ; la source reconnaît « le même
// objet » par l'empreinte des paramètres de la donnée tenue. Les tests 4 à 6 tiennent tels quels : d'autres paramètres
// repassent au squelette, l'erreur et le refus d'une relecture se disent, la réponse périmée ne gagne pas (audit § 9).
//   Exécution : `node --test tests/l4i-relecture.mjs`. Les tests 1 à 3 sont rouges sur `main` (`07eac1b`) et verts sur
//   la branche ; les tests 4 à 6 sont verts des deux côtés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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

test('lot E : une relecture aux MÊMES paramètres garde l\'écran, la donnée et le succès partiel, et le dit (refreshing)', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ academic_year: '2026-2027', term: 'S1', filtres: { b: 2, a: 1 } });
  appels[0].resolve({ ...lignes(3), partial_message: '2 lignes sur 3 passées.' });
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.partial.value, '2 lignes sur 3 passées.');
  assert.equal(r.refreshing?.value, false, 'useResource ne dit pas qu\'une relecture court (refreshing)');

  // La relecture qui suit un acte : mêmes paramètres, clés dans un autre ordre.
  r.load({ filtres: { a: 1, b: 2 }, term: 'S1', academic_year: '2026-2027' });
  assert.equal(r.state.value, 'ready', 'la relecture aux mêmes paramètres est repassée au squelette');
  assert.equal(r.data.value.items.length, 3, 'la donnée tenue a quitté l\'écran pendant la relecture');
  assert.equal(r.partial.value, '2 lignes sur 3 passées.', 'le succès partiel a quitté l\'écran pendant la relecture');
  assert.equal(r.refreshing.value, true, 'la relecture qui garde l\'écran ne se dit pas');

  appels[1].resolve(lignes(5, 'N'));
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.data.value.items.length, 5, 'la nouvelle donnée remplace l\'ancienne');
  assert.equal(r.partial.value, '', 'le succès partiel d\'avant survit à une réponse qui n\'en porte pas');
  assert.equal(r.refreshing.value, false, 'la relecture finie se dit encore en cours');
});

test('lot E : un état vide relu reste vide pendant la relecture', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ program: 'P1' });
  appels[0].resolve(lignes(0));
  await settle();
  assert.equal(r.state.value, 'empty');
  r.load({ program: 'P1' });
  assert.equal(r.state.value, 'empty', 'l\'état vide est repassé au squelette pendant la relecture');
  assert.equal(r.refreshing?.value, true, 'la relecture de l\'état vide ne se dit pas');
  appels[1].resolve(lignes(2));
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.refreshing.value, false);
});

test('lot E : la source reconnaît « le même objet » par l\'empreinte des paramètres de la donnée tenue', () => {
  const src = readFileSync(new URL('../src/composables/useResource.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.match(code, /\bfingerprint\s*\(/, 'useResource.js ne calcule pas l\'empreinte des paramètres');
  assert.match(code, /\brefreshing\b/, 'useResource.js ne porte pas le drapeau de la relecture');
});

test('d\'autres paramètres repassent au squelette (jamais l\'année A sous le contexte B)', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ academic_year: 'A', term: 'S1' });
  appels[0].resolve(lignes(3));
  await settle();
  r.load({ academic_year: 'B', term: 'S1' });
  assert.equal(r.state.value, 'loading');
  r.load({ academic_year: 'B', term: 'S1', extra: { x: [1, 2] } });
  assert.equal(r.state.value, 'loading', 'un paramètre de plus est un autre objet');
});

test('une relecture qui échoue rend l\'erreur ; une relecture refusée rend le refus', async () => {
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

test('la réponse périmée ne gagne toujours pas (audit § 9 a, b, c)', async () => {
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

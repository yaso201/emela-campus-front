// tests/l4i-relecture.mjs — L4I (MANDAT-24) · E3 RETIRÉE : la relecture repasse au squelette, et c'est VOULU.
//
// VERDICT-MANDAT-24-STOP-E3 (17/12/2026, option A) : E3 (D-FRONT-RECHARGE-SQUELETTE-01, « garder l'écran pendant une
// relecture ») sort de L4-I. Garder l'écran laissait les boutons d'un acte déjà joué cliquables pendant la relecture,
// et le serveur ne garde pas tous ses actes contre un second clic : un second avertissement au dossier d'un étudiant
// (D-BACK-AVERTISSEMENT-DOUBLON-01), un étudiant actif dans deux groupes (D-BACK-TRANSFERT-SOURCE-INACTIVE-01), une
// modification défaite sans un mot (D-BACK-REECRITURE-SANS-VERSION-01). Le squelette de `main` ôte ces boutons.
//
// CE CONTRAT FIGE CE CHOIX. Ce n'est pas un oubli : tant que le serveur ne garde pas ces actes, CHAQUE chargement,
// relecture aux mêmes paramètres comprise, repasse à `loading` et efface le succès partiel, comme sur `main`. Ce
// qu'E2 a ajouté à `useResource` (l'état calculé, le court-circuit pendant une panne du contexte) reste, et se prouve
// dans `l4i-contexte.mjs`. LE JOUR OÙ E3 REVIENT (les deux premières fiches du back fermées, lot D2 de la campagne),
// CE CONTRAT S'INVERSE : ses deux premiers tests et le relevé de la source changent de sens, par un verdict.
//
// La borne « d'autres paramètres repassent au squelette », l'erreur et le refus d'une relecture, et la garde de la
// réponse périmée (audit § 9 a, b, c) sont tenus ici aussi : ils valent avec ou sans E3.
//   Exécution : `node --test tests/l4i-relecture.mjs`. Vert sur `ddf71fd` (`main`) et sur la branche ; rouge sur
//   `8464425` (le commit d'E3) : c'est la preuve du retrait (G1 amendé).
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

test('E3 retirée : une relecture aux MÊMES paramètres repasse au squelette — les boutons de l\'acte joué quittent l\'écran', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ academic_year: '2026-2027', term: 'S1', filtres: { b: 2, a: 1 } });
  appels[0].resolve({ ...lignes(3), partial_message: '2 lignes sur 3 passées.' });
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.partial.value, '2 lignes sur 3 passées.');

  // La relecture qui suit un acte : mêmes paramètres, clés dans un autre ordre.
  r.load({ filtres: { a: 1, b: 2 }, term: 'S1', academic_year: '2026-2027' });
  assert.equal(r.state.value, 'loading',
    'la relecture a gardé l\'écran : les boutons d\'un acte déjà joué restent cliquables (VERDICT-MANDAT-24-STOP-E3)');
  assert.equal(r.partial.value, '', 'le succès partiel de l\'acte précédent est resté à l\'écran pendant la relecture');

  appels[1].resolve(lignes(5, 'N'));
  await settle();
  assert.equal(r.state.value, 'ready');
  assert.equal(r.data.value.items.length, 5, 'la nouvelle donnée remplace l\'ancienne');
});

test('E3 retirée : un état vide relu repasse au squelette', async () => {
  const { appels, loader } = chargeur();
  const r = useResource(loader);
  r.load({ program: 'P1' });
  appels[0].resolve(lignes(0));
  await settle();
  assert.equal(r.state.value, 'empty');
  r.load({ program: 'P1' });
  assert.equal(r.state.value, 'loading', 'l\'état vide est resté pendant la relecture');
  appels[1].resolve(lignes(2));
  await settle();
  assert.equal(r.state.value, 'ready');
});

test('E3 retirée : la source ne reconnaît plus « le même objet » (ni empreinte, ni dernier succès retenu)', () => {
  const src = readFileSync(new URL('../src/composables/useResource.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /\bfingerprint\s*\(/, 'l\'empreinte des paramètres est revenue dans useResource.js');
  assert.doesNotMatch(code, /\blastOk\b/, 'le dernier succès retenu est revenu dans useResource.js');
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

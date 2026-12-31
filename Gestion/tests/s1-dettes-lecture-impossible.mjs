// S1 — MANDAT-40, lot 55 : une liste qui n'a pas pu être lue ne dit pas « Aucun… ». « Aucun dossier » est une réponse ;
// sur une panne, c'est une réponse fausse, et quelqu'un agit dessus (il rouvre le dossier, il recrée la filière).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VUES = fileURLToPath(new URL('../src/views/', import.meta.url));
// Écrans d'un autre périmètre (MANDAT-39 et la répartition) : nommés, pas oubliés. La liste ne s'allonge pas.
const AILLEURS = ['AtelierView.vue', 'AwaitingDeciderView.vue', 'administration/DepartementsView.vue', 'administration/EnseignantsView.vue',
  'administration/PersonnelView.vue', 'administration/SallesView.vue'];

test('aucune liste ne répond « Aucun… » quand sa lecture a échoué', () => {
  const fautes = [];
  for (const f of readdirSync(VUES, { recursive: true }).filter((n) => n.endsWith('.vue'))) {
    const code = readFileSync(VUES + f, 'utf8');
    for (const [bloc, nom] of code.matchAll(/<(BlockState|WorkQueue|DenseTable|TreeEditor|TimeGrid|ObjectPanel)\b(?:"[^"]*"|[^>"])*>/g)) {
      const etat = bloc.match(/\s:state="([^"]+)"/)?.[1];
      // Un titre calculé doit prévoir l'erreur, ou réserver « Aucun… » à l'état vide.
      const calcule = bloc.match(nom === 'BlockState' ? /\s:title="([^"]*'[^"]*)"/ : /\s:state-title="([^"]*'[^"]*)"/)?.[1];
      if (calcule && /'(Aucune?|Personne|Rien) /.test(calcule) && !/'error'|EnErreur|=== 'empty' \?/.test(calcule)) fautes.push(`${f} : ${calcule}`);
      const titre = bloc.match(nom === 'BlockState' ? /\stitle="([^"]*)"/ : /\sstate-title="([^"]*)"/)?.[1];
      // `x ? 'ready' : 'empty'` : ce bloc ne passe jamais en erreur.
      if (!etat || !titre || /^[^?]*\? 'ready' : 'empty'$/.test(etat)) continue;
      if (/^(Aucune?|Personne|Rien|Groupe vide|Unité non)\b/.test(titre)) fautes.push(`${f} : « ${titre} »`);
    }
  }
  assert.deepEqual(fautes.filter((x) => !AILLEURS.includes(x.split(' : ')[0])), []);
  assert.deepEqual([...new Set(fautes.map((x) => x.split(' : ')[0]))].sort(), AILLEURS.toSorted(), 'la liste d’exceptions ne vieillit pas');
});

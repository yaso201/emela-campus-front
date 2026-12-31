// S1 — MANDAT-40, lot 40 (E-28) : le paquet construit passe la règle du déploiement.
// `portal_app.gestion_release.deploy` refuse tout script qui nomme une adresse d'une autre origine. Un texte d'exemple
// « https://… » suffisait : l'écran marchait partout, et la livraison s'arrêtait au déploiement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Les deux constantes de `gestion_release.py` : GENERIC_URL_RE et INERT_URL_PREFIXES.
const ADRESSE = /https?:\/\/[^\s'"()<>\\]+/gi;
const INERTES = ['http://www.w3.org/', 'https://vuejs.org/'];
const externes = (texte) => (texte.match(ADRESSE) || []).filter((u) => !INERTES.some((p) => u.startsWith(p)));
const src = new URL('../src/', import.meta.url);
/** Les commentaires ne sont pas dans le paquet ; `://` n'en ouvre pas un. */
const sansCommentaires = (t) => t.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

test('la règle voit une adresse, même tronquée, et laisse passer les inertes', () => {
  assert.deepEqual(externes('a "https://…" b "http://www.w3.org/2000/svg" c "https://" d'), ['https://…']);
});

test('aucun texte de Gestion ne nomme une autre origine', () => {
  const fichiers = readdirSync(src, { recursive: true }).filter((f) => /\.(js|vue)$/.test(f));
  assert.ok(fichiers.length > 100);
  assert.deepEqual(fichiers.flatMap((f) => externes(sansCommentaires(readFileSync(new URL(f, src), 'utf8'))).map((u) => f + ' : ' + u)), []);
});

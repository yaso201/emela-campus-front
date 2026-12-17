// tests/l4i-echap.mjs — L4I (MANDAT-24) · E4 : Échap demande avant de jeter une saisie (D-FRONT-ECHAP-SAISIE-01).
//
// Une fenêtre « porte une saisie » quand un événement `input` ou `change` DE L'UTILISATEUR (`isTrusted` ; une mise à
// jour de Vue n'en émet pas) a eu lieu dans un de ses champs depuis son ouverture — un champ de recherche ne compte pas.
// Sur Échap : sans saisie, l'échappée est déclenchée comme avant ; avec saisie, une confirmation du système
// (Q-24-7 : `alertdialog`, jetons `ln-*`, jamais `window.confirm`) demande « Fermer sans enregistrer ? » ; « Continuer
// la saisie » a le focus, et Échap sur elle vaut « Continuer la saisie ». Une échappée désactivée reste inerte.
// Pas de DOM sous node (`jsdom` n'est pas une dépendance, et n'en ajouter aucune est une règle) : les décisions sont
// des fonctions pures, testées sur de petits objets ; le comportement réel se prouve par clic.
//   Exécution : `node --test tests/l4i-echap.mjs` (rouge sur `ddf71fd` : Échap clique toujours, les exports manquent).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const lire = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');

// Le module s'importe sous node, sans `document` (l'audit § 8 bis l'importe déjà ainsi).
assert.equal(typeof globalThis.document, 'undefined');
const D = await import('../src/composables/dialogFocus.js');

const champ = (tagName, type = '') => ({ tagName, type, isContentEditable: false });
const evt = (target, isTrusted = true) => ({ isTrusted, target });

test('E4 : seule une saisie de l\'utilisateur dans un champ compte — jamais Vue, jamais une recherche', () => {
  assert.equal(typeof D.isUserInput, 'function', 'dialogFocus.js n\'exporte pas isUserInput');
  assert.equal(D.isUserInput(evt(champ('INPUT', 'text'))), true);
  assert.equal(D.isUserInput(evt(champ('TEXTAREA'))), true);
  assert.equal(D.isUserInput(evt(champ('SELECT'))), true);
  assert.equal(D.isUserInput(evt(champ('INPUT', 'date'))), true);
  assert.equal(D.isUserInput(evt(champ('INPUT', 'text'), false)), false, 'un événement fabriqué (Vue, script) a compté');
  assert.equal(D.isUserInput(evt(champ('INPUT', 'search'))), false, 'la recherche de la coquille (PeopleSearch, TreeEditor) a compté');
  assert.equal(D.isUserInput(evt(champ('BUTTON'))), false);
  assert.equal(D.isUserInput(evt({ tagName: 'DIV', isContentEditable: true })), true);
  assert.equal(D.isUserInput(evt(null)), false);
});

test('E4 : la décision d\'Échap — sans saisie on ferme, avec saisie on demande, désactivée rien', () => {
  assert.equal(typeof D.escapeDecision, 'function', 'dialogFocus.js n\'exporte pas escapeDecision');
  const bouton = { disabled: false };
  assert.equal(D.escapeDecision({ button: bouton, carries: false }), 'click', 'sans saisie, Échap ferme comme avant');
  assert.equal(D.escapeDecision({ button: bouton, carries: true }), 'confirm', 'avec saisie, Échap jette la saisie');
  assert.equal(D.escapeDecision({ button: { disabled: true }, carries: true }), 'none', 'une échappée désactivée reste inerte');
  assert.equal(D.escapeDecision({ button: { disabled: true }, carries: false }), 'none');
  assert.equal(D.escapeDecision({ button: null, carries: true }), 'none');
  assert.equal(D.escapeDecision({ button: bouton, carries: true, isConfirmation: true }), 'click',
    'Échap sur la confirmation vaut « Continuer la saisie »');
});

test('E4 (Q-24-7) : la confirmation est celle du système — textes, rôle, jetons ln-*, au-dessus des fenêtres', () => {
  const C = D.DISCARD_CONFIRMATION;
  assert.ok(C, 'dialogFocus.js n\'exporte pas DISCARD_CONFIRMATION');
  assert.equal(C.title, 'Fermer sans enregistrer ?');
  assert.equal(C.description, 'Ce que vous avez saisi sera perdu.');
  assert.equal(C.keep, 'Continuer la saisie');
  assert.equal(C.discard, 'Fermer sans enregistrer');
  assert.ok(!D.ESCAPE_LABEL.test(C.discard), '« Fermer sans enregistrer » serait pris pour une échappée');
  const css = lire('assets/buttons.css');
  for (const classe of [C.keepClass, C.discardClass]) {
    assert.match(classe, /^ln-btn-/);
    assert.ok(css.includes('.' + classe), `${classe} n'existe pas dans assets/buttons.css`);
  }
  const z = Number((C.overlayClass.match(/\bz-\[?(\d+)\]?/) || [])[1]);
  assert.ok(z >= 60, `la confirmation passe sous les fenêtres (z ${z})`);
  const s = lire('composables/dialogFocus.js');
  const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/window\.confirm\s*\(|(?<![\w.])confirm\s*\(/.test(code), 'window.confirm n\'est pas le système');
  for (const attr of ["'role', 'alertdialog'", "'aria-modal', 'true'", "'aria-labelledby'", "'aria-describedby'", "'data-dialog-cancel'"]) {
    assert.ok(s.includes(attr), `la confirmation ne pose pas ${attr}`);
  }
});

test('E4, audit G4 : cibles de 44 px, fenêtre source inerte sous la confirmation, saisie gardée si l\'échappée ne ferme pas', () => {
  const C = D.DISCARD_CONFIRMATION;
  assert.equal(C.targetClass, 'min-h-[44px]', 'les deux boutons de la confirmation n\'ont pas la cible tactile du projet');
  const s = lire('composables/dialogFocus.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.match(s, /\.inert\s*=\s*true/, 'la fenêtre source reste active sous la confirmation');
  assert.match(s, /\.inert\s*=\s*false/, 'la fenêtre source n\'est jamais rendue active');
  const jeter = /discard\.addEventListener\('click',[\s\S]*?\n  \}\);/.exec(s);
  assert.ok(jeter, 'le geste « Fermer sans enregistrer » est introuvable');
  const avant = jeter[0].slice(0, jeter[0].indexOf('escape.click()'));
  assert.ok(jeter[0].includes('escape.click()'), 'l\'échappée d\'origine n\'est pas déclenchée');
  assert.ok(!/touched\.delete/.test(avant), 'la saisie est oubliée avant que la fenêtre se ferme');
  assert.match(jeter[0], /getClientRects\(\)\.length/, 'la fenêtre restée ouverte n\'est pas vérifiée');
});

// Revue des commits d'après l'audit (17/12) : un « Retour » qui change de section ôte le champ d'où partait Échap ; le
// focus tombait alors au corps de la page, quand le commentaire promettait la fenêtre. Rouge sur `5265d48`.
test('Revue (B1) : la fenêtre restée ouverte reprend le focus même si le champ a disparu', () => {
  const s = lire('composables/dialogFocus.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const jeter = /discard\.addEventListener\('click',[\s\S]*?\n  \}\);/.exec(s);
  assert.ok(jeter, 'le geste « Fermer sans enregistrer » est introuvable');
  assert.match(jeter[0], /focusables\(source\)\[0\]/, 'sans le champ, aucun contrôle de la fenêtre ne reprend le focus');
  assert.match(jeter[0], /source\.focus\(/, 'une fenêtre sans contrôle ne reprend pas le focus');
});

test('E4 : les invariants du § 8 bis restent — ESCAPE_LABEL inchangé, l\'écouteur posé et retiré par installDialogFocus', () => {
  assert.equal(D.ESCAPE_LABEL.source, '^(annuler|fermer|revenir|retour|fermer le rapport)$');
  assert.equal(D.ESCAPE_LABEL.flags, 'i');
  for (const l of ['Annuler la séance…', 'Annuler la demande', 'Fermer la session', 'Continuer la saisie']) {
    assert.ok(!D.ESCAPE_LABEL.test(l), l);
  }
  const s = lire('composables/dialogFocus.js');
  const install = s.slice(s.indexOf('export function installDialogFocus'));
  for (const type of ['input', 'change']) {
    assert.match(install, new RegExp(`addEventListener\\('${type}', onInput, true\\)`), `l'écouteur « ${type} » n'est pas posé`);
    assert.match(install, new RegExp(`removeEventListener\\('${type}', onInput, true\\)`), `l'écouteur « ${type} » n'est pas retiré`);
  }
  assert.match(install, /removeConfirmation/, 'désinstallé, dialogFocus laisse une confirmation orpheline');
  assert.match(lire('main.js'), /installDialogFocus\(\)/);
});

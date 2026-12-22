// tests/leg-muet.mjs — LEG (MANDAT-33) · lot B : ce que le serveur n'a pas fait se dit (D-FRONT-SUCCES-MUET-01, Q-33-5).
//
// Les vrais adaptateurs sous node (fonctions pures) ; les écrans lus par leur script et l'arbre de leur gabarit
// (`@vue/compiler-sfc`), jamais par un numéro de ligne (V-LEARN-M24-08). Modules importés entiers : chaque test échoue
// seul sur `main` (`07eac1b`), où un second « Retirer » (`not_a_member`, `not_listed`), une affectation déjà posée
// (`already_assigned`) ou un retrait déjà fait (`not_assigned`) passaient sans un mot, et où la relecture du détail
// effaçait le rapport de validation dans le même tour.
//   Exécution : `node --test tests/leg-muet.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

globalThis.location = { search: '', href: 'http://gestion.test/' };
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const G = await import('../src/api/groups.js');
const P = await import('../src/api/planning.js');

function elements(node, out = []) {
  for (const child of node.children || []) {
    if (child.type === 1) { out.push(child); elements(child, out); }
  }
  return out;
}
const directive = (el, nom) => (el.props || []).find((p) => p.type === 7 && p.name === nom);
const attribut = (el, nom) => ((el.props || []).find((p) => p.type === 6 && p.name === nom) || {}).value?.content;
const script = (rel) => { const d = parse(src(rel)).descriptor; return (d.scriptSetup || d.script).content; };
/** Le corps d'une déclaration de premier niveau (`function nom(`, `async function nom(`), jusqu'à la suivante. */
function corps(s, nom) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + nom + '\\s*\\(').exec(s);
  if (!m) return '';
  const reste = s.slice(m.index);
  const fin = reste.slice(1).search(/\n(?=[^\s}])/);
  return fin < 0 ? reste : reste.slice(0, fin + 1);
}

test('B2 : un second « Retirer » d\'un membre se dit — not_a_member', () => {
  assert.equal(typeof G.phraseRetraitMembres, 'function', 'phraseRetraitMembres manque');
  const nom = (s) => ({ 'EDU-1': 'Awa Dossou', 'EDU-2': 'Koffi Agbo' })[s] || s;
  assert.equal(G.phraseRetraitMembres({ rows: [{ student: 'EDU-1', status: 'deactivated' }] }, nom), '', 'fait : rien à dire');
  assert.match(G.phraseRetraitMembres({ rows: [{ student: 'EDU-1', status: 'not_a_member' }] }, nom),
    /^Awa Dossou .*rien n’a changé\.$/);
  assert.match(G.phraseRetraitMembres({ rows: [{ student: 'EDU-1', status: 'not_a_member' }, { student: 'EDU-2', status: 'not_a_member' }] }, nom),
    /Awa Dossou, Koffi Agbo n’étaient déjà plus/);
});

test('B2 : un second « Retirer » d\'un candidat se dit — not_listed', () => {
  assert.equal(typeof P.phraseRetraitCandidats, 'function', 'phraseRetraitCandidats manque');
  assert.equal(P.phraseRetraitCandidats({ rows: [{ student: 'EDU-1', status: 'removed' }] }), '');
  assert.match(P.phraseRetraitCandidats({ rows: [{ student: 'EDU-1', status: 'not_listed' }] }, () => 'Awa Dossou'),
    /^Awa Dossou ne figurait déjà plus parmi les candidats : rien n’a changé\.$/);
});

test('B2 (Q-33-5) : une affectation déjà posée, un retrait déjà fait se disent — already_assigned, not_assigned', () => {
  assert.equal(typeof G.phraseAffectationEnseignant, 'function', 'phraseAffectationEnseignant manque');
  assert.equal(typeof G.phraseRetraitEnseignant, 'function', 'phraseRetraitEnseignant manque');
  assert.equal(G.phraseAffectationEnseignant({ status: 'assigned' }, 'M. Dossou'), '');
  assert.match(G.phraseAffectationEnseignant({ status: 'already_assigned' }, 'M. Dossou'), /^M\. Dossou était déjà affecté/);
  assert.equal(G.phraseRetraitEnseignant({ status: 'removed' }, 'M. Dossou'), '');
  assert.match(G.phraseRetraitEnseignant({ status: 'not_assigned' }, 'M. Dossou'), /n’était déjà plus affecté/);
});

// Relecture G4 (A2, D6) : le bandeau vit dans une région d'annonce toujours montée ; son en-tête ne répète pas la
// phrase du serveur (« … : rien n’a changé. »).
test('B2 : groupes et examens disent « Sans effet. » dans un bandeau d\'information, annoncé, posé par la réponse', () => {
  for (const [rel, phrase] of [['views/GroupsView.vue', 'phraseRetraitMembres'], ['views/ExamView.vue', 'phraseRetraitCandidats']]) {
    const d = parse(src(rel)).descriptor;
    const tous = elements(d.template.ast);
    const region = tous.find((el) => attribut(el, 'role') === 'status'
      && elements(el).some((x) => x.tag === 'StateBanner' && attribut(x, 'lead') === 'Sans effet.'));
    assert.ok(region, `${rel} : le bandeau « Sans effet. » n'est pas dans une région d'annonce`);
    assert.equal(directive(region, 'if'), undefined, `${rel} : la région d'annonce n'est pas toujours montée`);
    const bandeau = elements(region).find((x) => x.tag === 'StateBanner');
    assert.equal(attribut(bandeau, 'variant'), 'info', `${rel} : le bandeau n'est pas une information`);
    const cond = directive(bandeau, 'if');
    assert.ok(cond && /sansEffet/.test(cond.exp.content), `${rel} : le bandeau ne suit pas la réponse`);
    assert.match(script(rel), new RegExp('sansEffet\\.value\\s*=\\s*' + phrase + '\\('), `${rel} : la phrase n'est pas tirée de la réponse`);
  }
  const g = script('views/GroupsView.vue');
  assert.match(g, /phraseAffectationEnseignant\(/, 'groupes : already_assigned ignoré');
  assert.match(g, /phraseRetraitEnseignant\(/, 'groupes : not_assigned ignoré');
});

test('B2 (Q-33-5) : la relecture du détail n\'efface plus le rapport de validation', () => {
  const s = script('views/RepartitionValidationView.vue');
  const detail = corps(s, 'loadDetail');
  assert.ok(detail, 'loadDetail introuvable');
  assert.doesNotMatch(detail, /report\.value\s*=\s*null/, 'loadDetail efface encore le rapport (le valideur ne voit pas les refus)');
  // Le rapport tombe sur un geste : un autre choix dans la file, un changement de contexte.
  assert.match(corps(s, 'choisir'), /report\.value\s*=\s*null/, 'choisir une autre proposition ne ferme pas le rapport');
});

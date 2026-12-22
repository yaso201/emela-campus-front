// tests/leg-maquette.mjs — LEG (MANDAT-33) · lot C : les transitions de maquette lisent l'état du SEMESTRE visé
// (D-MAQUETTE-RENVOI-VALIDE-01, partie front ; Q-33-6).
//
// Sur `main` (`07eac1b`), la barre lisait l'état agrégé de la filière (`maquette.state`) : « Renvoyer au brouillon… »
// s'offrait sur une maquette validée (le serveur le refuse), et « Proposer » sur un semestre déjà proposé quand un
// autre était en brouillon. Les vrais adaptateurs sous node, sur le simulacre ; l'écran lu par son script.
// Modules importés entiers : chaque test échoue seul sur `main`.
//   Exécution : `node --test tests/leg-maquette.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

globalThis.location = { search: '', href: 'http://gestion.test/' };
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const ST = await import('../src/api/structure.js');
const script = (rel) => { const d = parse(src(rel)).descriptor; return (d.scriptSetup || d.script).content; };
function corps(s, nom) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + nom + '\\s*\\(').exec(s);
  if (!m) return '';
  const reste = s.slice(m.index);
  const fin = reste.slice(1).search(/\n(?=[^\s}])/);
  return fin < 0 ? reste : reste.slice(0, fin + 1);
}
/** La déclaration `const actions = computed(…)` jusqu'à sa fermeture `]);`. */
function actions(s) {
  const i = s.indexOf('const actions = computed(');
  return i < 0 ? '' : s.slice(i, s.indexOf(']);', i) + 3);
}
const ue = (validation_status, is_shared_in = null) => ({ validation_status, is_shared_in });

// Chaque transition du serveur prend SON sous-ensemble du semestre (`_maquette_items`) : `propose_maquette` les
// « Brouillon », `validate_maquette` et le renvoi les « Proposé » (relecture G4 des lots B et C, constat 1 : un
// semestre mixte cachait « Proposer » et « Valider »).
test('C1 : l\'état d\'un semestre se lit sur ses UE PROPRES ; chaque transition s\'offre sur son sous-ensemble', () => {
  assert.equal(typeof ST.etatDesUes, 'function', 'etatDesUes manque');
  const e = (ues) => { const { state, proposable, validable, renvoyable } = ST.etatDesUes(ues); return { state, proposable, validable, renvoyable }; };
  assert.deepEqual(e([ue('Brouillon'), ue('Brouillon')]), { state: 'brouillon', proposable: true, validable: false, renvoyable: false });
  assert.deepEqual(e([ue('Proposé'), ue('Proposé')]), { state: 'propose', proposable: false, validable: true, renvoyable: true });
  assert.deepEqual(e([ue('Validé')]), { state: 'valide', proposable: false, validable: false, renvoyable: false },
    'un semestre validé n\'est pas renvoyable : le serveur refuse le renvoi');
  assert.deepEqual(e([ue('Validé'), ue('Brouillon')]), { state: 'mixte', proposable: true, validable: false, renvoyable: false },
    'une UE modifiée dans un semestre validé repasse au brouillon : elle doit pouvoir être reproposée');
  assert.deepEqual(e([ue('Validé'), ue('Proposé')]), { state: 'mixte', proposable: false, validable: true, renvoyable: true });
  assert.deepEqual(e([]), { state: 'vide', proposable: false, validable: false, renvoyable: false });
  assert.deepEqual(e([ue('Proposé', 'LIC-ECO')]), { state: 'vide', proposable: false, validable: false, renvoyable: false },
    'une UE partagée appartient à l\'autre filière');
  assert.deepEqual(e([ue('Brouillon'), ue('Validé', 'LIC-ECO')]), { state: 'brouillon', proposable: true, validable: false, renvoyable: false });
});

test('C1 : etatDuSemestre rend l\'état du semestre de travail — null sans semestre ou hors de l\'arbre', () => {
  assert.equal(typeof ST.etatDuSemestre, 'function', 'etatDuSemestre manque');
  const arbre = { semestres: [{ name: 'T-1', state: 'propose', renvoyable: true }, { name: 'T-2', state: 'brouillon', renvoyable: false }] };
  assert.equal(ST.etatDuSemestre(arbre, 'T-2').state, 'brouillon');
  assert.equal(ST.etatDuSemestre(arbre, 'T-9'), null);
  assert.equal(ST.etatDuSemestre(arbre, ''), null);
  assert.equal(ST.etatDuSemestre(null, 'T-1'), null);
});

test('C1 : l\'arbre adapté porte un état par semestre, tiré de ses UE', async () => {
  const arbre = await ST.getStructureTree({ program: 'LIC-INFO', academic_year: 'AY-2026' });
  assert.ok(Array.isArray(arbre.semestres) && arbre.semestres.length, 'l\'arbre ne porte pas `semestres`');
  for (const s of arbre.semestres) {
    assert.ok(s.name, 'un semestre sans nom');
    assert.ok(['brouillon', 'propose', 'valide', 'mixte', 'vide'].includes(s.state), `état inconnu : ${s.state}`);
    assert.equal(typeof s.renvoyable, 'boolean');
  }
});

test('C1 (Q-33-6) : la barre de maquette lit le SEMESTRE, plus l\'agrégat de la filière', () => {
  const s = script('views/StructureView.vue');
  const a = actions(s);
  assert.ok(a, 'la barre d\'actions est introuvable');
  assert.doesNotMatch(a, /maquetteState/, 'la barre lit encore l\'état agrégé de la filière');
  assert.match(a, /key:\s*'propose'[^}]*!!semestre\.value\?\.proposable/, '« Proposer » ne suit pas le semestre');
  assert.match(a, /key:\s*'validate'[^}]*!!semestre\.value\?\.validable/, '« Valider » ne suit pas le semestre');
  assert.match(a, /key:\s*'draft'[^}]*semestre\.value\?\.renvoyable/, '« Renvoyer au brouillon… » s\'offre sur une maquette validée');
  assert.match(s, /etatDuSemestre\(tree\.data\.value,\s*params\.value\.term\)/, 'le semestre n\'est pas celui du contexte');
});

test('C1 : un renvoi ouvert sur un semestre devenu non renvoyable ne part pas', () => {
  const s = script('views/StructureView.vue');
  assert.match(corps(s, 'submitDraft'), /if\s*\(!semestre\.value\?\.renvoyable\)/, 'le renvoi part sans relire l\'état du semestre');
});

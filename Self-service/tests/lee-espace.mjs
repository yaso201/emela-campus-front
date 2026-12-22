// tests/lee-espace.mjs — l'espace (MANDAT-34, lot C).
//
// - D-ESPACE-ONBOARDING-SUPPORT-01 : l'accueil nomme l'entrée d'aide comme le menu la nomme — « Support » dans le menu
//   latéral, « Aide » dans la barre basse du téléphone (`navItems.js`) —, et ne parle plus d'un « bouton ».
// - D-ESPACE-LIEN-DESK-DESKTOP-01 : le lien « Espace gestion » est dans le menu de bureau comme dans la surimpression :
//   la même condition (`profile.canAccessDesk`), la même adresse, le même nouvel onglet ; les deux le disent.
//
// Sur le comportement (V-LEARN-M24-08) : la phrase est celle du tableau de la page, évalué ; le menu est lu par l'arbre
// de son gabarit (`@vue/compiler-sfc`). Les clics, sur la version servie, complètent la preuve (G2).
//   Exécution : `node --test tests/lee-*.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';
import { SIDE_NAV_ITEMS, BOTTOM_NAV_ITEMS } from '../src/components/layout/navItems.js';

const SRC = new URL('../src/', import.meta.url);
const sfc = (rel) => parse(readFileSync(new URL(rel, SRC), 'utf8'), { filename: rel }).descriptor;

const ELEMENT = 1;
const TEXTE = 2;
const ATTRIBUT = 6;
const DIRECTIVE = 7;

function* noeuds(node) {
  yield node;
  for (const enfant of node.children || []) yield* noeuds(enfant);
  for (const branche of node.branches || []) yield* noeuds(branche);
}
const elements = (racine) => [...noeuds(racine)].filter((n) => n.type === ELEMENT);
function attribut(el, nom) {
  const a = el.props.find((p) => p.type === ATTRIBUT && p.name === nom);
  return a ? (a.value?.content ?? '') : undefined;
}
const siDe = (el) => el.props.find((p) => p.type === DIRECTIVE && p.name === 'if')?.exp?.content || '';
const texte = (el) => [...noeuds(el)].filter((n) => n.type === TEXTE).map((n) => n.content).join(' ').replace(/\s+/g, ' ').trim();

// ── L'accueil ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Le tableau `descriptions` de l'accueil, évalué (le texte est celui de la page du dépôt, lu par le test). */
function descriptions() {
  const m = sfc('components/ui/OnboardingModal.vue').scriptSetup.content.match(/\nconst descriptions = (\[[\s\S]*?\]);\n/);
  assert.ok(m, 'descriptions manque à l’accueil');
  return new Function(`return ${m[1]};`)();
}

test('D-ESPACE-ONBOARDING-SUPPORT-01 : l’accueil nomme l’entrée d’aide comme le menu, sans « bouton »', () => {
  const lateral = SIDE_NAV_ITEMS.find((i) => i.to === '/support');
  const basse = BOTTOM_NAV_ITEMS.find((i) => i.to === '/support');
  assert.deepEqual([lateral?.label, basse?.label], ['Support', 'Aide'], 'les libellés du menu ont changé');
  const aide = descriptions().find((d) => /question/i.test(d));
  assert.ok(aide, 'l’étape d’aide manque');
  assert.ok(aide.includes(`« ${lateral.label} » dans le menu`), aide);
  assert.ok(aide.includes(`« ${basse.label} » sur téléphone`), aide);
  assert.doesNotMatch(aide, /bouton|"/, 'l’accueil parle encore d’un bouton, ou de guillemets droits');
  // l'espace fine insécable avant « ? » (U+202F), comme les phrases de l'espace (audit de conception)
  assert.ok(aide.startsWith('Une question ?'), aide);
  assert.equal(aide, 'Une question ? Ouvrez « Support » dans le menu, ou « Aide » sur '
    + 'téléphone, pour contacter nos équipes. Nous sommes là pour vous aider.');
});

// ── Le lien « Espace gestion » ───────────────────────────────────────────────────────────────────────────────────

const MENU = sfc('components/layout/SideNav.vue');
const asides = elements(MENU.template.ast).filter((el) => el.tag === 'aside');
const BUREAU = asides.find((el) => /\bmd:flex\b/.test(attribut(el, 'class') || ''));
const SURIMPRESSION = asides.find((el) => el !== BUREAU);

test('D-ESPACE-LIEN-DESK-DESKTOP-01 : le menu de bureau a le lien « Espace gestion », comme la surimpression', () => {
  assert.ok(BUREAU && SURIMPRESSION, 'les deux gabarits du menu');
  const liens = (aside) => elements(aside).filter((el) => el.tag === 'a' && attribut(el, 'href') === '/app');
  assert.equal(liens(BUREAU).length, 1, 'le menu de bureau n’a pas le lien');
  assert.equal(liens(SURIMPRESSION).length, 1, 'la surimpression a perdu le lien');
  // le menu de bureau (h-screen, collant) défile : le lien ajouté ne repousse pas le compte hors de l'écran
  const nav = elements(BUREAU).find((el) => el.tag === 'nav');
  assert.match(attribut(nav, 'class') || '', /(?=.*\bmin-h-0\b)(?=.*\boverflow-y-auto\b)/, 'le menu de bureau ne défile pas');
  for (const [nom, aside] of [['bureau', BUREAU], ['surimpression', SURIMPRESSION]]) {
    const lien = liens(aside)[0];
    // la même condition : le conteneur le plus proche du lien n'existe que pour un compte qui ouvre le Desk
    const conteneur = elements(aside).filter((el) => el !== lien && elements(el).includes(lien) && siDe(el)).at(-1);
    assert.equal(siDe(conteneur), 'profile.canAccessDesk', nom);
    assert.equal(attribut(lien, 'target'), '_blank', nom);
    assert.match(attribut(lien, 'rel') || '', /\bnoopener\b/, nom);
    assert.match(texte(lien), /^Espace gestion\b/, nom);
  }
});

test('D-ESPACE-LIEN-DESK-DESKTOP-01 : les deux liens disent qu’ils ouvrent un nouvel onglet ; l’icône est décorative', () => {
  const config = readFileSync(new URL('../tailwind.config.js', import.meta.url), 'utf8');
  const bleus = config.match(/'ln-blue':\s*\{([^}]*)\}/)[1];
  for (const aside of [BUREAU, SURIMPRESSION]) {
    const lien = elements(aside).find((el) => el.tag === 'a' && attribut(el, 'href') === '/app');
    assert.ok(lien, 'le lien « Espace gestion » manque à un des deux menus');
    const cache = elements(lien).find((el) => /\bsr-only\b/.test(attribut(el, 'class') || ''));
    assert.ok(cache, 'le lien ne dit pas le nouvel onglet');
    assert.match(texte(cache), /nouvel onglet/);
    const icone = elements(lien).find((el) => el.tag === 'ExternalLink');
    assert.equal(attribut(icone, 'aria-hidden'), 'true');
    // l'anneau de focus : un jeton de la palette, opaque (`ln-blue-500` n'existe pas : aucun anneau ne se voyait)
    const anneau = (attribut(lien, 'class') || '').match(/focus:ring-ln-blue-(\d+)(\/\d+)?(?=\s|$)/);
    assert.ok(anneau, 'aucun anneau de focus coloré');
    assert.ok(new RegExp(`\\b${anneau[1]}:`).test(bleus), `ln-blue-${anneau[1]} n’est pas dans la palette`);
    assert.equal(anneau[2], undefined, 'l’anneau est translucide');
  }
});

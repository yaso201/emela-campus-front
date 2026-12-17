// L4I (MANDAT-24) · E6 — le contraste d'AlertBlock se MESURE (WCAG 2.x), il ne se lit pas à l'œil.
// Le contrat lit les jetons de tailwind.config.js et la table des sévérités d'AlertBlock.vue, retrouve dans le gabarit
// les classes de chaque élément (statiques et liées à la sévérité, `hover:` compris), compose la couleur effective
// (`opacity-NN`, alpha `/NN`) sur son fond, canaux arrondis à l'entier comme le rendu 8 bits, et exige :
//   - 4,5:1 pour chaque texte (titre, description, bouton), dans les quatre sévérités, au repos et au survol ;
//   - 3:1 pour le pictogramme et pour l'anneau de focus du bouton, contre le fond du bloc et contre son offset ;
//   - un nom accessible français pour le pictogramme : jamais la valeur brute de `severity`.
// Sur main (ddf71fd) : rouge — la description à 80 % tombe à 3,42 en `warning`, l'anneau est blanc sur offset blanc,
// le pictogramme s'appelle « warning ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { default: config } = await import(resolve(racine, 'tailwind.config.js'));
const source = readFileSync(resolve(racine, 'src/components/ui/AlertBlock.vue'), 'utf8');

const SEVERITES = ['error', 'warning', 'info', 'success'];
const LIBELLES = { error: 'Erreur', warning: 'Attention', info: 'Information', success: 'Réussite' };

// --- Les jetons : `ln-blue: {100: …}` devient `ln-blue-100` ; blanc et noir sont ceux de Tailwind. ---------------
const JETONS = { white: '#FFFFFF', black: '#000000' };
(function aplatir(objet, prefixe) {
  for (const [cle, valeur] of Object.entries(objet)) {
    const nom = cle === 'DEFAULT' ? prefixe : (prefixe ? `${prefixe}-${cle}` : cle);
    if (typeof valeur === 'string') JETONS[nom] = valeur;
    else aplatir(valeur, nom);
  }
})(config.theme.extend.colors, '');

// --- WCAG 2.x (même calcul que L4I/essais/contraste.mjs). -----------------------------------------------------------
const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const composer = (avant, fond, alpha) => avant.map((c, i) => Math.round(alpha * c + (1 - alpha) * fond[i]));

// `text-ln-error/80` → { rvb, alpha } ; `text-xs` n'est pas une couleur → null.
function couleur(classe, prefixe) {
  const m = classe.match(new RegExp(`^${prefixe}-(.+?)(?:\\/(\\d+))?$`));
  if (!m || !JETONS[m[1]]) return null;
  return { nom: m[1], rvb: rvb(JETONS[m[1]]), alpha: m[2] ? Number(m[2]) / 100 : 1 };
}

// --- La table des sévérités : `error: { bg: '…', text: '…', … },`. ------------------------------------------------
function tableDesSeverites() {
  const bloc = source.match(/const map = \{([\s\S]*?)\n\s*\};/);
  assert.ok(bloc, 'AlertBlock.vue : la table des sévérités (`const map = { … };`) est introuvable');
  const table = {};
  for (const ligne of bloc[1].matchAll(/^\s*(\w+):\s*\{(.*)\},?\s*$/gm)) {
    table[ligne[1]] = Object.fromEntries([...ligne[2].matchAll(/(\w+):\s*'([^']*)'/g)].map((p) => [p[1], p[2]]));
  }
  for (const s of SEVERITES) assert.ok(table[s], `AlertBlock.vue : la sévérité « ${s} » manque à la table`);
  return table;
}

// --- Le gabarit : chaque élément ouvrant, ses classes statiques et celles que lie `severityClasses.<clé>`. -----------
function elements() {
  const gabarit = source.slice(source.indexOf('<template>') + '<template>'.length, source.lastIndexOf('</template>'));
  return [...gabarit.matchAll(/<([a-z]+)\b((?:[^>"]|"[^"]*")*)>/g)].filter((m) => m[1] !== 'template').map((m) => {
    const attrs = m[2];
    const statiques = (attrs.match(/(?:^|\s)class="([^"]*)"/)?.[1] || '').split(/\s+/).filter(Boolean);
    const liees = [...(attrs.match(/(?:^|\s):class="([^"]*)"/)?.[1] || '').matchAll(/severityClasses\.(\w+)/g)].map((x) => x[1]);
    return { balise: m[1], attrs, statiques, liees };
  });
}

function classesDe(element, ligne) {
  return [...element.statiques, ...element.liees.flatMap((cle) => (ligne[cle] || '').split(/\s+/).filter(Boolean))];
}

// Un état (repos ou survol) : la dernière classe de couleur qui s'applique l'emporte, comme dans la feuille.
function etat(classes, prefixe, survol) {
  let retenue = null;
  for (const c of classes) {
    const brute = c.startsWith('hover:') ? (survol ? c.slice(6) : null) : c;
    if (!brute || brute.includes(':')) continue;
    const trouvee = couleur(brute, prefixe);
    if (trouvee) retenue = trouvee;
  }
  return retenue;
}

const TABLE = tableDesSeverites();
const ELEMENTS = elements();
const RACINE = ELEMENTS[0];

function fondDuBloc(severite) {
  const fond = etat(classesDe(RACINE, TABLE[severite]), 'bg', false);
  assert.ok(fond, `${severite} : le fond du bloc n'est pas un jeton de tailwind.config.js`);
  return fond.rvb;
}

// Les mesures d'un élément de texte ou de dessin, pour une sévérité et un état.
function mesure(element, severite, survol) {
  const classes = classesDe(element, TABLE[severite]);
  const texte = etat(classes, 'text', survol);
  if (!texte) return null;
  const fondPropre = etat(classes, 'bg', survol);
  const fond = fondPropre ? composer(fondPropre.rvb, fondDuBloc(severite), fondPropre.alpha) : fondDuBloc(severite);
  const opacite = classes.map((c) => c.match(/^opacity-(\d+)$/)).filter(Boolean).map((m) => Number(m[1]) / 100).pop() ?? 1;
  const effective = composer(texte.rvb, fond, texte.alpha * opacite);
  return ratio(effective, fond);
}

const nomDe = (element) => {
  if (element.balise === 'svg') return 'pictogramme';
  if (element.balise === 'button') return 'bouton';
  if (element.statiques.includes('font-semibold')) return 'titre';
  return element.attrs.includes('description') ? 'description' : `<${element.balise}>`;
};

test('E6 : chaque texte d\'AlertBlock atteint 4,5:1 (et le pictogramme 3:1), au repos et au survol', () => {
  const echecs = [];
  let mesures = 0;
  for (const severite of SEVERITES) {
    for (const element of ELEMENTS) {
      for (const survol of [false, true]) {
        const r = mesure(element, severite, survol);
        if (r === null) continue;
        mesures += 1;
        const seuil = element.balise === 'svg' ? 3 : 4.5;
        if (r < seuil) echecs.push(`${severite} · ${nomDe(element)}${survol ? ' (survol)' : ''} : ${r.toFixed(2)} < ${seuil}`);
      }
    }
  }
  assert.ok(mesures >= SEVERITES.length * 4 * 2, `trop peu de mesures (${mesures}) : le gabarit n'a pas été lu`);
  assert.deepEqual(echecs, []);
});

test('E6 : la description n\'est plus atténuée — sa couleur est celle de la sévérité, pleine', () => {
  const description = ELEMENTS.find((e) => /v-if="description"/.test(e.attrs));
  assert.ok(description, 'AlertBlock.vue : l\'élément de la description est introuvable');
  for (const severite of SEVERITES) {
    const classes = classesDe(description, TABLE[severite]);
    assert.ok(!classes.some((c) => /^opacity-\d+$/.test(c)), `${severite} : la description garde une opacité`);
    const texte = etat(classes, 'text', false);
    assert.ok(texte && texte.alpha === 1, `${severite} : la couleur de la description a un alpha`);
  }
});

test('E6 : l\'anneau de focus du bouton se voit (3:1 contre le fond du bloc et contre son offset)', () => {
  const bouton = ELEMENTS.find((e) => e.balise === 'button');
  assert.ok(bouton, 'AlertBlock.vue : le bouton d\'action est introuvable');
  const echecs = [];
  for (const severite of SEVERITES) {
    const classes = classesDe(bouton, TABLE[severite]);
    const focus = classes.filter((c) => c.startsWith('focus:') || c.startsWith('focus-visible:')).map((c) => c.split(':').pop());
    const anneau = focus.map((c) => couleur(c, 'ring')).filter(Boolean).pop();
    const offset = focus.map((c) => couleur(c, 'ring-offset')).filter(Boolean).pop() || { rvb: rvb(JETONS.white) };
    if (!anneau) { echecs.push(`${severite} : aucun anneau de focus coloré`); continue; }
    const contreFond = ratio(anneau.rvb, fondDuBloc(severite));
    const contreOffset = ratio(anneau.rvb, offset.rvb);
    if (contreFond < 3) echecs.push(`${severite} : anneau ${anneau.nom} contre le fond ${contreFond.toFixed(2)} < 3`);
    if (contreOffset < 3) echecs.push(`${severite} : anneau ${anneau.nom} contre l'offset ${contreOffset.toFixed(2)} < 3`);
  }
  assert.deepEqual(echecs, []);
});

test('E6 : le pictogramme a un nom français — « Erreur » exactement pour `error` (les harnais lib.mjs le cherchent)', () => {
  const picto = ELEMENTS.find((e) => e.balise === 'svg');
  assert.ok(picto, 'AlertBlock.vue : le pictogramme est introuvable');
  const lie = picto.attrs.match(/:aria-label="([^"]*)"/)?.[1];
  assert.ok(lie, 'le pictogramme n\'a pas de nom accessible lié à la sévérité');
  assert.notEqual(lie.trim(), 'severity', 'le nom accessible est la valeur brute de `severity` (« warning », « error »)');
  const table = lie.match(/^\s*(\w+)\[\s*severity\s*\]\s*$/);
  assert.ok(table, `le nom accessible « ${lie} » ne se lit pas dans une table par sévérité`);
  const bloc = source.match(new RegExp(`const ${table[1]} = \\{([^}]*)\\}`));
  assert.ok(bloc, `la table ${table[1]} est introuvable`);
  const noms = Object.fromEntries([...bloc[1].matchAll(/(\w+):\s*'([^']*)'/g)].map((p) => [p[1], p[2]]));
  assert.deepEqual(noms, LIBELLES);
});

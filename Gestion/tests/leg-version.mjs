// tests/leg-version.mjs — LEG (MANDAT-33) · lot C : le contrat de MANDAT-35 au front — la version lue (`modified`)
// renvoyée au premier niveau, le 409 dit avec « Relire », « Enregistrer » inactif pendant l'envoi ; et T1 (« Modifier… »
// un module n'écrase plus son coefficient ni sa nature).
//
// Les vrais adaptateurs sous node, sur le simulacre — qui tient la garde de version du serveur (`garde_de_version` :
// une version envoyée au premier niveau, différente de la sienne, rend un 409 avec la phrase du serveur). Les écrans
// et les formulaires lus par leur script et l'arbre de leur gabarit (`@vue/compiler-sfc`), jamais par un numéro de
// ligne (V-LEARN-M24-08). Modules importés entiers : chaque test échoue seul sur `main` (`07eac1b`).
//   Exécution : `node --test tests/leg-version.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@vue/compiler-sfc';

globalThis.location = { search: '', href: 'http://gestion.test/' };
globalThis.history = { replaceState() {} };
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(path.resolve(__dirname, '..', 'src', rel), 'utf8');
const ST = await import('../src/api/structure.js');
const SV = await import('../src/api/service.js');
const PERIMEE = '2020-01-01 00:00:00.000000';

function elements(node, out = []) {
  for (const child of node.children || []) {
    if (child.type === 1) { out.push(child); elements(child, out); }
  }
  return out;
}
function texte(node) {
  let t = '';
  for (const c of node.children || []) {
    if (c.type === 2) t += c.content;
    else if (c.type === 1) t += ' ' + texte(c) + ' ';
  }
  return t.replace(/\s+/g, ' ').trim();
}
const liaison = (el, nom) => {
  const p = (el.props || []).find((x) => x.type === 7 && x.name === 'bind' && x.arg && x.arg.content === nom);
  return p && p.exp ? p.exp.content : null;
};
const condition = (el) => { const p = (el.props || []).find((x) => x.type === 7 && x.name === 'if'); return p ? p.exp.content : ''; };
const sfc = (rel) => parse(src(rel)).descriptor;
const script = (rel) => { const d = sfc(rel); return (d.scriptSetup || d.script).content; };
function corps(s, nom) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + nom + '\\s*\\(').exec(s);
  if (!m) return '';
  const reste = s.slice(m.index);
  const fin = reste.slice(1).search(/\n(?=[^\s}])/);
  return fin < 0 ? reste : reste.slice(0, fin + 1);
}

test('C2, T1 : getUe garde la version, le coefficient et la nature de chaque module', async () => {
  const ue = await ST.getUe('UE-3.1');
  const m = ue.modules[0];
  assert.ok(m, 'aucun module lu');
  assert.ok(m.modified, 'la version (modified) est perdue par l\'adaptateur');
  assert.equal(m.coefficient, 1, 'le coefficient du module (custom_coefficient) est perdu');
  assert.equal(m.nature, 'Standard', 'la nature du module (custom_module_nature) est perdue');
});

test('C2 : updateModule envoie la version au PREMIER niveau — périmée, 409 et la phrase du serveur ; lue, la nouvelle est rendue', async () => {
  const ue = await ST.getUe('UE-3.1');
  const m = ue.modules[0];
  await assert.rejects(ST.updateModule({ course: m.id, values: { course_name: 'x' }, modified: PERIMEE }),
    (e) => e.status === 409 && /modifié par quelqu'un d'autre/.test(e.message), 'une version périmée passe (aucune garde)');
  const out = await ST.updateModule({ course: m.id, values: { course_name: 'x' }, modified: m.modified });
  assert.ok(out && out.modified, 'la version rendue manque');
});

test('C3 : une ligne de service se lit avec sa version ; updateServiceLine l\'envoie au premier niveau', async () => {
  assert.equal(typeof SV.getServiceLine, 'function', 'getServiceLine manque (le formulaire partait du plan, sans version)');
  const ligne = await SV.getServiceLine({ name: 'SRV-2026-0001', program: undefined, academic_year: 'AY-2026' })
    .catch(() => null) || await firstLine();
  assert.ok(ligne && ligne.modified, 'la ligne lue n\'a pas de version');
  await assert.rejects(SV.updateServiceLine({ name: ligne.id, modified: PERIMEE, hours: 9 }),
    (e) => e.status === 409 && /modifiée par quelqu'un d'autre/.test(e.message), 'la version part dans `values` : le serveur ne la lit pas');
  const out = await SV.updateServiceLine({ name: ligne.id, modified: ligne.modified, hours: 9 });
  assert.deepEqual(out.ignored_fields, [], 'un champ hors contrat est parti dans `values`');
});
async function firstLine() {
  const { call } = await import('../src/api/client.js');
  const rows = await call('portal_app.api.academic.service_allocation.list_service_lines', { academic_year: 'AY-2026' });
  return rows[0] && SV.getServiceLine({ name: rows[0].name, academic_year: 'AY-2026' });
}

test('C3 (Q-33-8) : la ligne en double se retrouve dans le plan lu, par la clé du serveur', () => {
  assert.equal(typeof SV.ligneEnDouble, 'function', 'ligneEnDouble manque');
  const plan = [{ modules: [{ code: 'INF-204', lines: [
    { id: 'L1', activity: 'cm', teacher: 'T-1', group: null },
    { id: 'L2', activity: 'td', teacher: 'T-2', group: 'G1' },
  ] }] }];
  const cle = { course: 'INF-204', activity_type: 'TD', instructor: 'T-2', student_group: 'G1' };
  assert.equal(SV.ligneEnDouble(plan, cle)?.id, 'L2');
  assert.equal(SV.ligneEnDouble(plan, cle, 'L2'), null, 'la ligne modifiée n\'est pas son propre double');
  assert.equal(SV.ligneEnDouble(plan, { ...cle, student_group: '' }), null, 'un groupe vide n\'est pas G1');
  assert.equal(SV.ligneEnDouble(plan, { ...cle, instructor: '' }), null, 'sans enseignant, le serveur ne garde pas');
  assert.equal(SV.versionPerimee({ status: 409 }), true);
  assert.equal(SV.versionPerimee({ status: 417 }), false);
});

test('C2, C3 : les écrans renvoient la version LUE — le module de get_ue, la ligne de list_service_lines', () => {
  const st = script('views/StructureView.vue');
  assert.match(corps(st, 'submitModule'), /updateModule\(\{[^}]*modified:\s*m\.modified/, 'la maquette n\'envoie pas la version du module');
  const rp = script('views/RepartitionView.vue');
  assert.match(corps(rp, 'ouvrirLigne'), /getServiceLine\(/, '« Modifier » ne lit pas la ligne (le formulaire part du plan, sans version)');
  assert.match(corps(rp, 'submitLine'), /updateServiceLine\(\{[^}]*modified:\s*ligne\.modified/, 'la répartition n\'envoie pas la version de la ligne');
});

test('C2, C4 : un 409 se dit DANS le formulaire, avec « Relire » ; « Enregistrer » est inactif pendant l\'envoi', () => {
  // Le formulaire de ligne : la phrase dans la fenêtre (role="dialog"), « Relire » sur une version périmée, « Ouvrir la
  // ligne existante » sur un double ; « Enregistrer » tenu par `busy`.
  const fl = sfc('views/repartition/ServiceLineForm.vue');
  const dialogue = elements(fl.template.ast).find((el) => el.props.some((p) => p.type === 6 && p.name === 'role' && p.value?.content === 'dialog'));
  assert.ok(dialogue, 'le formulaire de ligne n\'est plus un dialogue');
  const dedans = elements(dialogue);
  const relire = dedans.find((el) => el.tag === 'button' && texte(el) === 'Relire');
  assert.ok(relire, '« Relire » absent du formulaire de ligne (l\'erreur s\'affichait derrière le voile)');
  assert.match(condition(relire), /version/, '« Relire » ne suit pas la version périmée');
  assert.ok(dedans.find((el) => el.tag === 'button' && texte(el) === 'Ouvrir la ligne existante'), '« Ouvrir la ligne existante » absent');
  const enregistrer = dedans.filter((el) => el.tag === 'button' && /Enregistr|Ajouter la ligne/.test(texte(el) + (el.children || []).map((c) => c.content?.content || '').join('')))
    .find((el) => /complete/.test(liaison(el, 'disabled') || ''));
  assert.ok(enregistrer, 'le bouton d\'enregistrement est introuvable');
  assert.match(liaison(enregistrer, 'disabled'), /\bbusy\b/, '« Enregistrer » reste actif pendant l\'envoi');
  // Le formulaire de module : « Relire » sur une version périmée.
  const fm = sfc('views/structure/ModuleForm.vue');
  const relireM = elements(fm.template.ast).find((el) => el.tag === 'button' && /Relire|Relecture/.test(texte(el) + JSON.stringify(el.children.map((c) => c.content?.content || ''))));
  assert.ok(relireM, '« Relire » absent du formulaire de module');
});

test('T1 (Q-33-3) : une modification de module part des valeurs lues — jamais « 2 » ni « Standard » supposés', () => {
  const s = script('views/structure/ModuleForm.vue');
  assert.doesNotMatch(s, /initial\?\.coefficient\s*\|\|\s*2/, 'le coefficient lu est remplacé par 2');
  assert.doesNotMatch(s, /initial\?\.nature\s*\|\|\s*'Standard'/, 'la nature lue est remplacée par « Standard »');
});

test('C5 : la carte des signatures connaît `modified` pour update_module et upsert_service_line', () => {
  const carte = JSON.parse(src('api/server-signatures.json'));
  assert.ok(carte['portal_app.api.academic.structure.update_module'].includes('modified'), 'update_module sans modified');
  assert.ok(carte['portal_app.api.academic.service_allocation.upsert_service_line'].includes('modified'),
    'upsert_service_line sans modified');
});

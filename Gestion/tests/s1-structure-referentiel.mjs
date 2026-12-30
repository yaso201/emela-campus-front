// tests/s1-structure-referentiel.mjs — S1, MANDAT-40, lot 4 (B-8) : sites, partenaires, choix de parcours. Les écrans sont
// joués contre un petit serveur qui garde ce qu'on lui envoie ; ils doivent dire ce qu'ils RELISENT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');
const session = (cles) => ({ useSession: () => ({ can: (k) => cles.includes(k) }) });

async function referentiel({ cles = ['write:charpente'], refuse = '', perdu = false } = {}) {
  const partis = [];
  const sites = [{ name: '11', code: '11', pays: 'Bénin', site: 'Site 1', actif: 1, par_defaut: 1, modified: 'v1' }];
  const partenaires = [{ name: 'ESI', code: 'ESI', nom: 'ESIIA', pays: null, modified: 'v1' }];
  const ecrire = (nom, liste) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw new Error(refuse);
    const cle = p.name || p.values.code;
    if (!perdu) { if (p.name) Object.assign(liste.find((x) => x.name === cle), p.values); else liste.push({ name: cle, ...p.values }); }
    return { name: cle };
  };
  const e = await jouerEcran('views/referentiel/ReferentielView.vue', {
    'useSession.js': session(cles),
    'referentiel.js': { listSites: async () => structuredClone(sites), listPartners: async () => structuredClone(partenaires),
      createSite: ecrire('site+', sites), updateSite: ecrire('site', sites), createPartner: ecrire('part+', partenaires), updatePartner: ecrire('part', partenaires) },
  });
  return { e, partis, tables: e.l.TABLES };
}

test('B-8 : un site se crée, et le succès vient de la relecture', async () => {
  const { e, partis, tables } = await referentiel();
  e.l.ouvrir(tables[0]);
  await e.l.enregistrer({ code: '12', pays: 'Togo', site: 'Lomé', actif: 1, par_defaut: 0 });
  assert.deepEqual(partis[0], ['site+', { values: { code: '12', pays: 'Togo', site: 'Lomé', actif: 1, par_defaut: 0 } }]);
  assert.deepEqual(e.lire('fait'), { ok: true, texte: 'Le site 12 (Lomé, Togo) est actif.' });
  assert.equal(e.lire('fenetre'), null);
  const p = await referentiel({ perdu: true });
  p.e.l.ouvrir(p.tables[0]);
  await p.e.l.enregistrer({ code: '12', pays: 'Togo' });
  assert.equal(p.e.lire('fait').ok, false, 'un acte que la relecture ne montre pas passerait pour un succès');
});

test('B-8 : une modification part avec la version lue, le code se montre sans s\'éditer', async () => {
  const { e, partis, tables } = await referentiel();
  e.l.ouvrir(tables[1], tables[1].res.data.value[0]);
  assert.equal(e.lire('fenetre').fields.find((f) => f.key === 'code').fixed, true);
  await e.l.enregistrer({ nom: 'ESIIA Cotonou', pays: 'Bénin' });
  assert.deepEqual(partis[0], ['part', { name: 'ESI', values: { nom: 'ESIIA Cotonou', pays: 'Bénin' }, modified: 'v1' }]);
  assert.match(e.lire('fait').texte, /ESIIA Cotonou/);
});

test('B-8 : un refus du serveur garde la fenêtre et sa phrase', async () => {
  const { e, tables } = await referentiel({ refuse: 'Il en faut toujours un.' });
  e.l.ouvrir(tables[0], tables[0].res.data.value[0]);
  await e.l.enregistrer({ par_defaut: 0 });
  assert.equal(e.lire('erreur'), 'Il en faut toujours un.');
  assert.ok(e.lire('fenetre'));
  assert.equal(e.lire('fait'), null);
});

test('B-8 : les boutons suivent write:charpente, l\'écran s\'ouvre comme la lecture du serveur', async () => {
  assert.equal((await referentiel({ cles: [] })).e.lire('ecrit'), false);
  assert.equal((await referentiel()).e.lire('ecrit'), true);
  const { NAV_ITEMS } = await import('../src/nav.js').catch(() => ({ NAV_ITEMS: null }));
  const nav = NAV_ITEMS ? null : readFileSync(path.join(racine, 'nav.js'), 'utf8');
  if (NAV_ITEMS) assert.equal(NAV_ITEMS.find((i) => i.key === 'referentiel').need, 'read:structure');
  else assert.match(nav, /key: 'referentiel'[^\n]*need: 'read:structure'/);
});

const opt = (parcours, ue, label) => ({ key: parcours + '|' + (ue || ''), parcours, course_ue: ue, label });
const POOLS = [
  { key: 'O', label: 'Orientation', to_choose: 1, automatic: false, unmarked: false, start_date: '2099-02-15', levels: ['L2'], options: [opt('A', null, 'Génie'), opt('B', null, 'Réseaux')] },
  { key: 'U', label: 'UE libres', to_choose: 2, automatic: false, unmarked: false, start_date: '2099-09-01', levels: ['L3'], options: [opt('L', 'u1', 'Droit'), opt('L', 'u2', 'Éco'), opt('L', 'u3', 'Langue')] },
  { key: 'X', label: 'Bloc', to_choose: 2, automatic: false, unmarked: true, levels: ['L2'], options: [] },
];
async function choix({ cles = ['write:groups'], refuse = '' } = {}) {
  const partis = [];
  const etudiants = [
    { student: 'E1', student_name: 'Un', academic_level: 'L2', choice: null, notes: null, modified: null, options: [], pending: ['O'] },
    { student: 'E2', student_name: 'Deux', academic_level: 'L3', choice: 'CHX-2', notes: 'Vœu', modified: 'v2', pending: ['O'],
      options: [{ ...POOLS[1].options[0], fixed_from: '2020-01-01', frozen: true }, { ...POOLS[1].options[1], fixed_from: '2020-01-01', frozen: true }] },
  ];
  const ecrire = (nom) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw new Error(refuse);
    const e = etudiants.find((x) => x.student === p.student || (p.choice && x.choice === p.choice));
    e.choice ||= 'CHX-N';
    e.options = p.options.map((o) => ({ ...POOLS.flatMap((x) => x.options).find((x) => x.parcours === o.parcours && x.course_ue === o.course_ue), fixed_from: o.fixed_from, frozen: false }));
    e.pending = [];
    return { name: e.choice };
  };
  const e = await jouerEcran('views/inscriptions/ChoixPanel.vue', {
    'useSession.js': session(cles),
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'structure.js': { listPrograms: async () => [{ name: 'LIS', program_name: 'Licence IS' }] },
    'referentiel.js': { listPathChoices: async (p) => { partis.push(['lire', p]); return structuredClone({ ...p, pools: POOLS, students: etudiants }); },
      createPathChoice: ecrire('poser'), updatePathChoice: ecrire('changer') },
  });
  e.l.filiere.value = 'LIS'; await calme();
  return { e, partis, etu: (i) => e.lire('etudiants')[i] };
}

test('B-8 : un choix se pose avec le début de son semestre, et l\'écran dit ce qu\'il relit', async () => {
  const { e, partis, etu } = await choix();
  assert.deepEqual(partis[0], ['lire', { program: 'LIS', academic_year: '2026-2027' }]);
  e.l.ouvrir(etu(0));
  const cles = e.lire('fenetre').fields.map((f) => f.key);
  assert.deepEqual(cles, ['choix0', 'debut0', 'choix1', 'debut1', 'notes'], 'un pool que la maquette ne marque pas ne se choisit pas');
  assert.equal(e.lire('fenetre').fields[1].initial, '2099-02-15');
  assert.equal(e.lire('fenetre').fields[3].initial, undefined, 'la date de cette année figerait le choix d\'un semestre à venir');
  assert.match(e.lire('fenetre').fields[3].hint, /pas de son niveau actuel/);
  await e.l.enregistrer({ choix0: 'A|', debut0: '2099-02-15', choix1: [], debut1: '2099-09-01', notes: null });
  assert.deepEqual(partis[1], ['poser', { student: 'E1', program: 'LIS', options: [{ parcours: 'A', course_ue: null, fixed_from: '2099-02-15' }], notes: null }]);
  assert.deepEqual(e.lire('fait'), { ok: true, texte: 'Un : Génie.' });
});

test('B-8 : les options figées se montrent sans s\'éditer et repartent telles quelles', async () => {
  const { e, partis, etu } = await choix();
  e.l.ouvrir(etu(1));
  const f = e.lire('fenetre').fields;
  assert.equal(f[0].fixed, true, 'le pool de son niveau vient d\'abord, figé');
  assert.match(f[0].hint, /01\/01\/2020/);
  await e.l.enregistrer({ choix1: 'B|', debut1: '2099-02-15', notes: 'Vœu' });
  assert.deepEqual(partis[1][1], { choice: 'CHX-2', modified: 'v2', notes: 'Vœu', options: [
    { parcours: 'L', course_ue: 'u1', fixed_from: '2020-01-01' }, { parcours: 'L', course_ue: 'u2', fixed_from: '2020-01-01' },
    { parcours: 'B', course_ue: null, fixed_from: '2099-02-15' }] });
});

test('B-8 : une date passée prévient que le choix sera figé ; un refus garde la saisie', async () => {
  const { e, etu } = await choix({ refuse: 'Le pool demande 1 option.' });
  e.l.ouvrir(etu(0));
  const debut = e.lire('fenetre').fields[1];
  assert.match(debut.live({ choix0: 'A|', debut0: '2020-01-01' }).text, /figé dès l’enregistrement/);
  assert.equal(debut.live({ choix0: '', debut0: '2020-01-01' }), null);
  await e.l.enregistrer({ choix0: 'A|', debut0: '2099-02-15' });
  assert.equal(e.lire('erreur'), 'Le pool demande 1 option.');
  assert.ok(e.lire('fenetre'));
});

test('B-8 : un étudiant parti ou passé ailleurs se dit, sans bouton', () => {
  const gabarit = readFileSync(path.join(racine, 'views/inscriptions/ChoixPanel.vue'), 'utf8');
  assert.match(gabarit, /\{\{ e\.closed \|\| 'Rien' \}\}/);
  assert.match(gabarit, /<button v-if="choisissables\.length && !e\.closed"/);
  assert.match(gabarit, /nomme ceux d’une option quittée, à retirer/);
});

test('B-8 : l\'EM lit les choix, la scolarité seule les pose', async () => {
  assert.equal((await choix({ cles: ['decide:mhc'] })).e.lire('ecrit'), false);
  assert.equal((await choix()).e.lire('ecrit'), true);
});

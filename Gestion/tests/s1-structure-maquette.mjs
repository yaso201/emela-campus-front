// tests/s1-structure-maquette.mjs — S1, MANDAT-40, lot 2 : modifier un niveau, un parcours (B-6) ; créer et modifier une
// MHC (B-7), au catalogue des filières. L'écran est joué, contre un petit serveur qui garde ce qu'on lui envoie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');

async function catalogue({ cles = ['read:structure', 'write:structure'], programs = null, garde = true, refuse = '', calendrier = true } = {}) {
  const fiche = {
    name: 'LIS', program_name: 'Licence IS', counters: {},
    levels: [{ name: 'LIS-L1', level_code: 'LIS-L1', level_name: 'Licence 1', level_order: 1, max_semesters: 2, max_duration_years: 2, modified: 'v1' }],
    parcours: [{ name: 'LIS-M1', parcours_code: 'LIS-M1', parcours_name: 'Majeure', parcours_type: 'Majeure', choice_count: 1,
      academic_term: '2025-2026 (S5)', validation_status: 'Validé', notes: null,
      ues: [{ course_ue: 'LIS-S5-01', ue_name: 'Ancienne', is_required: 0, sequence: 4, notes: 'au choix' }] }],
    mhc_modules: [{ name: 'MHC-LIS-S1-O01', mhc_code: 'MHC-LIS-S1-O01', mhc_name: 'Anglais', academic_level: 'LIS-L1',
      academic_term: '2026-2027 (S1)', mhc_type: 'Obligatoire', validation_method: 'Présence', validation_comment: null,
      blocks_semester: 1, validation_status: 'Brouillon' }],
  };
  const partis = [];
  const modifier = (nom, liste) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw new Error(refuse);
    if (garde) Object.assign(fiche[liste].find((x) => x.name === p.name), p.values);
    return { name: p.name };
  };
  const rien = async () => ({});
  const e = await jouerEcran('views/CatalogueView.vue', {
    'useSession.js': { useSession: () => ({ can: (k) => cles.includes(k), scope: Vue.ref({ programs }) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'charpente.js': {
      listProgramCatalogue: async () => [{ name: 'LIS', program_name: 'Licence IS', custom_is_active: 1 }],
      getProgramDetail: async () => structuredClone(fiche),
      getAcademicCalendar: async () => {
        if (!calendrier) throw new Error('Serveur muet.');
        return { years: [{ name: '2027-2028', terms: [{ name: '2027-2028 (S1)', term_name: 'S1' }] },
          { name: '2026-2027', terms: [{ name: '2026-2027 (S1)', term_name: 'S1' }] },
          { name: '2024-2025', closed: true, terms: [{ name: '2024-2025 (S1)', term_name: 'S1' }] }] };
      },
      createProgram: rien, updateProgram: rien, setProgramActive: rien, createAcademicLevel: rien, createParcours: rien },
    'structure.js': {
      getStructureTree: async () => ({ nodes: [{ id: 'LIS-S1-01', level: 2, label: 'Algorithmique' }] }),
      updateAcademicLevel: modifier('niveau', 'levels'), updateParcours: modifier('parcours', 'parcours'),
      updateMhc: modifier('mhc', 'mhc_modules'),
      createMhc: async (p) => {
        partis.push(['creer', structuredClone(p)]);
        fiche.mhc_modules.push({ name: p.values.mhc_code, ...p.values, validation_status: 'Brouillon' });
        return { name: p.values.mhc_code };
      } },
  });
  const champ = (k) => e.lire('editing').fields.find((f) => f.key === k);
  return { e, partis, champ, fiche };
}

test('B-6 : un niveau se modifie depuis ses valeurs lues ; son code se lit sans s\'éditer', async () => {
  const { e, partis, champ } = await catalogue();
  assert.equal(typeof e.l.editLevel, 'function', 'aucun acte ne modifie un niveau');
  e.l.editLevel(e.lire('levels')[0]);
  assert.equal(champ('level_code').fixed, true);
  assert.equal(champ('level_name').initial, 'Licence 1');
  const values = { level_name: 'Licence 1re année', level_order: 1, max_semesters: 2, max_duration_years: 3 };
  await e.l.submitEdit(values); await calme();
  assert.deepEqual(partis, [['niveau', { name: 'LIS-L1', values, modified: 'v1' }]], 'la version lue ne part pas');
  assert.match(e.lire('done'), /Niveau LIS-L1.*Licence 1re année.*3/);
});

test('B-6 : un parcours garde les lignes de ses unités, et son unité hors de l\'année du contexte reste proposée', async () => {
  const { e, partis, champ } = await catalogue();
  await e.l.editParcours(e.lire('parcours')[0]); await calme();
  assert.deepEqual(champ('ues').options.map((o) => o.value), ['LIS-S5-01', 'LIS-S1-01']);
  assert.deepEqual(champ('ues').initial, ['LIS-S5-01']);
  assert.deepEqual(champ('academic_term').options.map((o) => o.value), ['2025-2026 (S5)', '2026-2027 (S1)', '2027-2028 (S1)']);
  await e.l.submitEdit({ parcours_name: 'Majeure', parcours_type: 'Majeure', choice_count: 2,
    ues: ['LIS-S1-01', 'LIS-S5-01'], academic_term: '2025-2026 (S5)' });
  await calme();
  assert.deepEqual(partis[0][1].values.ues, [{ course_ue: 'LIS-S1-01' },
    { course_ue: 'LIS-S5-01', is_required: 0, sequence: 4, notes: 'au choix' }], 'la ligne gardée a perdu son contenu');
  assert.match(e.lire('done'), /Parcours LIS-M1/);
});

test('B-7 : une MHC se crée sur un niveau et un semestre de la filière, puis se relit', async () => {
  const { e, partis, champ } = await catalogue();
  await e.l.editMhc(null); await calme();
  assert.deepEqual(champ('academic_level').options, [{ value: 'LIS-L1', label: 'Licence 1' }]);
  assert.equal(champ('mhc_type').live({ mhc_type: 'Obligatoire', blocks_semester: false }).tone, 'error');
  assert.equal(champ('mhc_type').live({ mhc_type: 'Facultatif', blocks_semester: false }), null);
  assert.equal(champ('mhc_code').live({ mhc_code: 'ANGLAIS' }).tone, 'error');
  assert.equal(champ('mhc_code').live({ mhc_code: 'mhc-lis-s1-f01' }), null);
  await e.l.submitEdit({ mhc_code: 'mhc-lis-s1-f01', mhc_name: 'TOEIC', academic_level: 'LIS-L1', academic_term: '2026-2027 (S1)',
    mhc_type: 'Facultatif', blocks_semester: 0, validation_method: 'Certification' });
  await calme();
  assert.equal(partis[0][1].values.program, 'LIS');
  assert.equal(partis[0][1].values.mhc_code, 'MHC-LIS-S1-F01');
  assert.equal(e.lire('mhc').length, 2);
  assert.match(e.lire('done'), /MHC MHC-LIS-S1-F01.*Niveau : Licence 1.*semestre : non/);
});

test('B-7 : une MHC se modifie ; un refus garde la fenêtre ; une valeur non gardée se dit', async () => {
  const ok = await catalogue();
  await ok.e.l.editMhc(ok.e.lire('mhc')[0]); await calme();
  assert.equal(ok.champ('mhc_code').fixed, true);
  assert.equal(ok.champ('blocks_semester').initial, true);
  await ok.e.l.submitEdit({ mhc_name: 'Anglais B2', validation_comment: null }); await calme();
  assert.match(ok.e.lire('done'), /Anglais B2/);

  const refus = await catalogue({ refuse: 'Des étudiants y sont inscrits.' });
  await refus.e.l.editMhc(refus.e.lire('mhc')[0]); await calme();
  await refus.e.l.submitEdit({ academic_level: 'LIS-L2' }); await calme();
  assert.match(refus.e.lire('formError'), /inscrits/);
  assert.ok(refus.e.lire('editing'), 'le refus a fermé la fenêtre');

  const muet = await catalogue({ garde: false });
  await muet.e.l.editMhc(muet.e.lire('mhc')[0]); await calme();
  await muet.e.l.submitEdit({ mhc_name: 'Perdu' }); await calme();
  assert.equal(muet.e.lire('done'), '');
  assert.match(muet.e.lire('ecart'), /n’a pas gardé intitulé/);
});

test('une fenêtre lente à préparer ne ferme pas celle qu\'on remplit', async () => {
  const { e } = await catalogue();
  const lente = e.l.editParcours(e.lire('parcours')[0]);
  e.l.open('level');
  await lente; await calme();
  assert.equal(e.lire('form'), 'level', 'la saisie en cours a été fermée');
  assert.equal(e.lire('editing'), null);
});

test('un calendrier illisible se dit, et n\'ouvre pas un formulaire sans semestre', async () => {
  const { e } = await catalogue({ calendrier: false });
  await e.l.editMhc(null); await calme();
  assert.equal(e.lire('editing'), null);
  assert.match(e.lire('formError'), /calendrier académique n’a pas pu être lu.*Serveur muet/);
});

test('les actes ne se montrent qu\'à qui écrit la maquette, dans sa filière', async () => {
  assert.equal((await catalogue({ cles: ['read:structure', 'write:charpente'] })).e.lire('maquetteWritable'), false);
  assert.equal((await catalogue({ programs: ['LRC'] })).e.lire('maquetteWritable'), false);
  assert.equal((await catalogue({ programs: ['LIS'] })).e.lire('maquetteWritable'), true);
  const patron = readFileSync(path.join(racine, 'views/CatalogueView.vue'), 'utf8').split('<script setup>')[0];
  for (const acte of ['editLevel(l)', 'editParcours(p)', 'editMhc(m)', 'editMhc(null)']) {
    const avant = patron.slice(0, patron.indexOf('@click="' + acte + '"'));
    const debut = avant.lastIndexOf(acte === 'editMhc(null)' ? '<button' : '<td');
    assert.match(avant.slice(debut), /v-if="maquetteWritable"/, acte + ' s\'affiche sans la clé');
  }
});

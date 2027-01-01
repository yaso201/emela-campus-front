// tests/s1-structure.mjs — S1, MANDAT-40, lot 1 : les trois saisies perdues (B-7), les dates d'une année et d'un
// semestre (B-5).
//
// Sur `sprint/s1` (`b1f9455`) : le code d'une unité modifié ne partait pas (D-GESTION-UE-CODE-PERDU-01) ; l'intitulé
// d'un module était annoncé enregistré sans l'être (D-BACK-MODULE-RENOMMAGE-IGNORE-01) ; toute relecture de l'unité
// effaçait l'intitulé en cours de saisie (D-GESTION-LIBELLE-REECRIT-01). Les écrans sont JOUÉS : leur `setup` compilé
// tourne sous node avec de faux appels, puis on lit ce qui est parti et ce que l'écran dit.
//   Exécution : `node --test tests/s1-structure.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileScript, parse } from '@vue/compiler-sfc';
import * as Vue from 'vue';

globalThis.location = { search: '', href: 'http://gestion.test/' };
const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');

/* ── Un petit serveur : il renomme, comme `structure_ref.py`. ── */
function serveur({ garde = true } = {}) {
  const etat = {
    ue: { name: 'LIS-S1-01', code: 'LIS-S1-01', label: 'Algorithmique', status: 'brouillon', partners: [],
      modules: [{ id: 'Algo 1', code: 'LIS-S1-01a', label: 'Algo 1', coefficient: 3, nature: 'Standard', modified: 'v1', volumes: {} }] },
    partis: [],
  };
  const vrai = STRUCTURE;
  return { etat, api: {
    etatDuSemestre: vrai.etatDuSemestre, semestreComplet: vrai.semestreComplet,
    getMaquetteValidationStatus: async () => ({ by_doctype: {} }), getUeSharedPrograms: async () => ({ programs: [] }),
    getStructureTree: async () => ({ nodes: [{ id: 'T-1', level: 1, label: 'S1' },
      { id: etat.ue.name, level: 2, parent: 'T-1', label: etat.ue.name },
      ...etat.ue.modules.map((m) => ({ id: m.id, level: 3, parent: etat.ue.name, label: m.label }))],
    maquette: {}, semestres: [] }),
    getUe: async (ue) => {
      if (ue !== etat.ue.name) throw Object.assign(new Error('Introuvable'), { status: 404 });
      return structuredClone(etat.ue);
    },
    getUeDownstreamUsage: async () => ({ locked: false, enrollments: 0, grades: 0 }),
    getModuleForm: async (id) => structuredClone(etat.ue.modules.find((m) => m.id === id)),
    updateUe: async (p) => {
      etat.partis.push(['updateUe', structuredClone(p)]);
      if (garde) {
        if (p.values.ue_code) { etat.ue.name = p.values.ue_code; etat.ue.code = p.values.ue_code; }
        etat.ue.label = p.values.ue_name;
      }
      return { name: etat.ue.name };
    },
    updateModule: async (p) => {
      etat.partis.push(['updateModule', structuredClone(p)]);
      const m = etat.ue.modules.find((x) => x.id === p.course);
      m.coefficient = p.values.custom_coefficient;
      if (garde) {
        m.id = p.values.course_name; m.label = p.values.course_name;
        for (const [t, h] of Object.entries(p.values.hours || {})) m.volumes[t.toLowerCase()] = h;
      }
      m.modified = 'v2';
      return { name: m.id, modified: 'v2' };
    },
    createModule: async (p) => {
      etat.ue.modules.push({ id: p.course_name, code: 'b', label: p.course_name, coefficient: p.values.custom_coefficient,
        nature: p.values.custom_module_nature, modified: 'v1', volumes: {} });
      return { name: p.course_name };
    },
    createUe: async () => ({}), proposeMaquette: async () => ({}), validateMaquette: async () => ({}),
    returnMaquetteToDraft: async () => ({}), listUeModuleCatalogue: async () => ({ modules: [] }),
    attachModuleToUe: async () => ({}), detachModuleFromUe: async () => ({}),
  } };
}
const STRUCTURE = await import('../src/api/structure.js');
const session = { useSession: () => ({ can: () => true }) };
const contexte = { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027', term: 'T-1' }), term: Vue.ref({ label: 'S1' }) }) };
const portee = { useProgramScope: () => ({ program: Vue.ref('LIS'), load: async () => {} }) };
const maquette = (s) => jouerEcran('views/StructureView.vue', {
  'structure.js': s.api, 'useSession.js': session, 'useAcademicContext.js': contexte, 'useProgramScope.js': portee });

test('D-GESTION-UE-CODE-PERDU-01 : un code d\'unité modifié part, l\'écran suit le nouveau nom et dit ce qu\'il a relu', async () => {
  const s = serveur();
  const e = await maquette(s);
  assert.equal(e.l.form.code, 'LIS-S1-01', 'l\'unité n\'est pas ouverte');
  e.l.form.code = 'lis-s1-09'; e.l.form.label = 'Algorithmique et preuves';
  await e.l.save(); await calme();
  assert.deepEqual(s.etat.partis, [['updateUe', { ue: 'LIS-S1-01',
    values: { ue_name: 'Algorithmique et preuves', ue_code: 'LIS-S1-09' } }]]);
  assert.equal(e.lire('selectedUeId'), 'LIS-S1-09', 'l\'écran a perdu l\'unité renommée');
  assert.equal(e.l.form.code, 'LIS-S1-09');
  assert.equal(e.lire('dirty'), false, 'le formulaire reste « modifié » après l\'enregistrement');
  assert.match(e.lire('done'), /LIS-S1-09.*Algorithmique et preuves/);
  assert.equal(e.lire('actError'), '');
});

test('un code inchangé ne part pas : l\'intitulé d\'une unité qui sert déjà s\'enregistre', async () => {
  const s = serveur();
  const e = await maquette(s);
  e.l.form.label = 'Algorithmique 2';
  await e.l.save(); await calme();
  assert.deepEqual(s.etat.partis[0][1].values, { ue_name: 'Algorithmique 2' });
  assert.match(e.lire('done'), /Algorithmique 2/);
});

test('un serveur qui répond un succès sans garder la saisie est démenti par la relecture', async () => {
  const s = serveur({ garde: false });
  const e = await maquette(s);
  e.l.form.label = 'Perdu';
  await e.l.save(); await calme();
  assert.equal(e.lire('done'), '', 'l\'écran annonce un enregistrement qui n\'a pas eu lieu');
  assert.match(e.lire('ecart'), /n’a pas gardé intitulé/);
});

test('un refus du serveur garde la saisie et se dit', async () => {
  const s = serveur();
  s.api.updateUe = async () => { throw new Error('Le code ne change plus : usage aval.'); };
  const e = await maquette(s);
  e.l.form.code = 'LIS-S1-09';
  await e.l.save(); await calme();
  assert.match(e.lire('actError'), /usage aval/);
  assert.equal(e.l.form.code, 'LIS-S1-09', 'le refus a effacé la saisie');
});

test('D-GESTION-LIBELLE-REECRIT-01 : créer un module pendant la saisie ne réécrit ni le code ni l\'intitulé', async () => {
  const s = serveur();
  const e = await maquette(s);
  e.l.form.label = 'Intitulé en cours de saisie';
  e.l.openModule(null);
  await e.l.submitModule({ course_name: 'Algo 2', custom_coefficient: 2, custom_module_nature: 'Standard' });
  await calme();
  assert.equal(e.lire('modules').length, 2, 'l\'unité n\'a pas été relue');
  assert.equal(e.l.form.label, 'Intitulé en cours de saisie', 'la relecture a effacé la saisie');
  assert.equal(e.lire('dirty'), true);
});

test('D-BACK-MODULE-RENOMMAGE-IGNORE-01 : un module renommé est relu sous son nouveau nom ; un nom ignoré se dit', async () => {
  const s = serveur();
  const e = await maquette(s);
  e.l.select('Algo 1'); await calme();
  e.l.openModule(e.lire('modules')[0]);
  await e.l.submitModule({ course_name: 'Algorithmes', custom_coefficient: 4, custom_module_nature: 'Standard' });
  await calme();
  assert.equal(e.lire('selectedModuleId'), 'Algorithmes', 'la sélection est restée sur l\'ancien nom');
  assert.match(e.lire('done'), /Algorithmes.*Coefficient : 4/);

  const ignore = serveur({ garde: false });
  const e2 = await maquette(ignore);
  e2.l.openModule(e2.lire('modules')[0]);
  await e2.l.submitModule({ course_name: 'Algorithmes', custom_coefficient: 4, custom_module_nature: 'Standard' });
  await calme();
  assert.equal(e2.lire('done'), '');
  assert.match(e2.lire('ecart'), /n’a pas gardé intitulé/);
});

test('ce que l\'on tape PENDANT l\'enregistrement reste ; un code non touché ne part pas, même écrit en minuscules', async () => {
  const s = serveur();
  s.etat.ue.code = 'Lis-S1-01';
  const vraie = s.api.updateUe;
  let lacher;
  s.api.updateUe = async (p) => { await new Promise((r) => { lacher = r; }); return vraie(p); };
  const e = await maquette(s);
  e.l.form.label = 'Premier';
  const fini = e.l.save(); await calme();
  e.l.form.label = 'Premier, puis la suite';
  lacher(); await fini; await calme();
  assert.deepEqual(s.etat.partis[0][1].values, { ue_name: 'Premier' });
  assert.equal(e.l.form.label, 'Premier, puis la suite', 'la relecture a effacé la frappe');
  assert.match(e.lire('done'), /Intitulé : Premier\./);
});

test('une relecture qui échoue après un succès n\'est pas dite « l\'acte a échoué »', async () => {
  const s = serveur();
  const lire = s.api.getUe;
  let coupe = false;
  s.api.getUe = async (ue) => { if (coupe) throw new Error('coupure'); return lire(ue); };
  const e = await maquette(s);
  e.l.form.label = 'Accepté';
  coupe = true;
  await e.l.save(); await calme();
  assert.equal(e.lire('actError'), '');
  assert.equal(e.lire('done'), '');
  assert.match(e.lire('ecart'), /a accepté la modification/);
});

/* ── B-5 : le calendrier. ── */
const ANNEES = () => [{ name: '2026-2027', year_start_date: '2026-09-01', year_end_date: '2027-08-31', is_current: true,
  closed: false, holidays: [], terms: [{ name: '2026-2027 (S1)', term_name: 'S1', parity: 'impair',
    term_start_date: '2026-09-15', term_end_date: '2027-01-31' }] }];
async function calendrier({ refuse = false, muet = false, cles = null } = {}) {
  const years = ANNEES();
  const partis = [];
  const ecrire = (nom, trouver) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw new Error('Refusé : l\'année est close.');
    if (!muet) Object.assign(trouver(), p.values);
    return { name: p.name };
  };
  const rien = async () => ({});
  const e = await jouerEcran('views/CalendarView.vue', {
    'useSession.js': cles ? { useSession: () => ({ can: (k) => cles.includes(k) }) } : session,
    'charpente.js': { getAcademicCalendar: async () => structuredClone({ years, current_academic_year: '2026-2027' }),
      createAcademicYear: rien, createAcademicTerm: rien, addHoliday: rien, removeHoliday: rien, setCurrentAcademicYear: rien },
    'structure.js': { updateAcademicYear: ecrire('annee', () => years[0]), updateAcademicTerm: ecrire('semestre', () => years[0].terms[0]) },
  });
  return { e, partis };
}

test('B-5 : modifier les dates d\'une année — les valeurs lues sont proposées, l\'envoi part, le relu se dit', async () => {
  const { e, partis } = await calendrier();
  assert.equal(typeof e.l.editYear, 'function', 'aucun acte ne modifie une année');
  e.l.editYear();
  const f = Object.fromEntries(e.lire('editing').fields.map((x) => [x.key, x]));
  assert.equal(f.year_start_date.initial, '2026-09-01');
  assert.equal(f.academic_year_name.fixed, true, 'le nom de l\'année se laisserait saisir');
  await e.l.submitEdit({ year_start_date: '2026-09-01', year_end_date: '2027-09-10' }); await calme();
  assert.deepEqual(partis, [['annee', { name: '2026-2027', values: { year_start_date: '2026-09-01', year_end_date: '2027-09-10' } }]]);
  assert.equal(e.lire('editing'), null);
  assert.match(e.lire('done'), /Année 2026-2027.*10 sept\. 2027/);
});

test('B-5 : modifier les dates d\'un semestre ; un refus reste dans la fenêtre ; un succès non gardé se dit', async () => {
  const { e, partis } = await calendrier();
  assert.equal(typeof e.l.editTerm, 'function', 'aucun acte ne modifie un semestre');
  e.l.editTerm(e.lire('selected').terms[0]);
  await e.l.submitEdit({ term_start_date: '2026-09-15', term_end_date: '2027-02-05' }); await calme();
  assert.equal(partis[0][0], 'semestre');
  assert.match(e.lire('done'), /Semestre S1.*5 févr\. 2027/);

  const refus = await calendrier({ refuse: true });
  refus.e.l.editYear();
  await refus.e.l.submitEdit({ year_end_date: '2027-09-10' }); await calme();
  assert.match(refus.e.lire('formError'), /close/);
  assert.ok(refus.e.lire('editing'), 'le refus a fermé la fenêtre et perdu la saisie');

  const muet = await calendrier({ muet: true });
  muet.e.l.editYear();
  await muet.e.l.submitEdit({ year_end_date: '2027-09-10' }); await calme();
  assert.equal(muet.e.lire('done'), '');
  assert.match(muet.e.lire('ecart'), /n’a pas gardé dernier jour/);
});

test('B-5 : qui lit le calendrier sans `write:calendar` ne voit aucun acte de modification', async () => {
  const lecteur = await calendrier({ cles: ['read:structure', 'write:structure'] });
  assert.equal(lecteur.e.lire('writable'), false);
  assert.equal((await calendrier({ cles: ['read:structure', 'write:calendar'] })).e.lire('writable'), true);
  const patron = readFileSync(path.join(racine, 'views/CalendarView.vue'), 'utf8').split('<script setup>')[0];
  for (const acte of ['editYear', 'editTerm(t)']) {
    const avant = patron.slice(0, patron.indexOf('@click="' + acte + '"'));
    assert.match(avant.slice(avant.lastIndexOf(acte === 'editYear' ? '<button' : '<td')), /v-if="writable"/, acte + ' s\'affiche sans la clé');
  }
});

test('le formulaire de modification envoie un champ vidé, et jamais un champ fixe', async () => {
  const envois = [];
  const fields = [{ key: 'code', label: 'Code', fixed: true, initial: 'L1' }, { key: 'nom', label: 'Nom', initial: 'A' },
    { key: 'duree', label: 'Durée', type: 'number', initial: 2 }];
  for (const modification of [true, false]) {
    const fichier = path.join(racine, 'views/structure/CharpenteForm.vue');
    const { descriptor } = parse(readFileSync(fichier, 'utf8'), { filename: fichier });
    const code = compileScript(descriptor, { id: 's1', inlineTemplate: false }).content
      .replace(/^import .*$/gm, '').replace('export default', 'return');
    const c = new Function('computed', 'reactive', 'watch', 'StateBanner', code)(Vue.computed, Vue.reactive, Vue.watch, {});
    const l = c.setup({ fields, modification, name: 'x' }, { emit: (n, v) => envois.push(v), expose() {} });
    l.form.duree = '';
    l.submit();
  }
  assert.deepEqual(envois, [{ nom: 'A', duree: null }, { nom: 'A' }]);
});

test('lot 3 : une liste qui dépend de la saisie efface la valeur qu\'elle ne propose plus', async () => {
  const { l } = await jouerEcran('views/structure/CharpenteForm.vue', {}, { name: 'x', title: 't', fields: [
    { key: 'annee', label: 'Année', type: 'select', initial: 'A', options: ['A', 'B'] },
    { key: 'semestre', label: 'Semestre', type: 'select', initial: 'A-S1', options: (f) => (f.annee === 'A' ? ['A-S1'] : ['B-S1']) }] });
  assert.equal(l.form.semestre, 'A-S1');
  l.form.annee = 'B'; await calme();
  assert.equal(l.form.semestre, '', 'le semestre de l\'autre année partirait');
});

/* ── D-BACK-REECRITURE-SANS-VERSION-AUTRES-01 : deux testeurs sur la même unité. ── */
function serveurAVersions() {
  const s = serveur();
  s.etat.ue.modified = 'u1';
  const ecrire = s.api.updateUe;
  s.api.updateUe = async (p) => {
    if (p.modified && p.modified !== s.etat.ue.modified) throw Object.assign(new Error('Cette unité a été modifiée par quelqu\'un d\'autre.'), { status: 409 });
    const out = await ecrire(p);
    s.etat.ue.modified = 'u' + (Number(s.etat.ue.modified.slice(1)) + 1);
    return out;
  };
  return s;
}

test('l\'unité part avec la version lue ; changée entre-temps, elle n\'est pas réécrite et l\'écran propose de la relire', async () => {
  const s = serveurAVersions();
  const e = await maquette(s);
  Object.assign(s.etat.ue, { label: 'Celui du collègue', modified: 'u2' });
  e.l.form.label = 'Le mien';
  await e.l.save(); await calme();
  assert.equal(s.etat.ue.label, 'Celui du collègue', 'la saisie du collègue est écrasée');
  assert.match(e.lire('actError'), /quelqu'un d'autre/);
  assert.equal(e.lire('uePerimee'), 'LIS-S1-01');
  assert.equal(e.l.form.label, 'Le mien', 'le refus a effacé la saisie');
  await e.l.reprendreUe(); await calme();
  assert.equal(e.l.form.label, 'Celui du collègue');
  assert.equal(e.lire('actError'), '');
  e.l.form.label = 'Le mien, relu';
  await e.l.save(); await calme();
  assert.equal(s.etat.ue.label, 'Le mien, relu');
});

test('une relecture faite pour un autre acte n\'emporte pas la valeur d\'un autre : l\'enregistrement se refuse', async () => {
  const s = serveurAVersions();
  s.api.proposeMaquette = async () => ({});
  const lireArbre = s.api.getStructureTree;
  s.api.getStructureTree = async (p) => ({ ...await lireArbre(p), semestres: [{ name: 'T-1', state: 'brouillon', proposable: true }] });
  const e = await maquette(s);
  e.l.form.label = 'Le mien';
  Object.assign(s.etat.ue, { label: 'Celui du collègue', modified: 'u2' });
  for (let i = 0; i < 2; i += 1) { await e.l.act('propose'); await calme(); }   // deux relectures : le conflit tient
  assert.equal(e.l.form.label, 'Le mien');
  await e.l.save(); await calme();
  assert.equal(s.etat.ue.label, 'Celui du collègue', 'la valeur du collègue est effacée sans un mot');
  assert.equal(e.lire('uePerimee'), 'LIS-S1-01');
  await e.l.reprendreUe(); await calme();
  e.l.form.label = 'Le mien, relu';
  await e.l.save(); await calme();
  assert.equal(s.etat.ue.label, 'Le mien, relu');
});

test('proposer la maquette change la version des unités : l\'enregistrement qui suit n\'est pas refusé', async () => {
  const s = serveurAVersions();
  s.api.proposeMaquette = async () => { s.etat.ue.modified = 'u7'; return {}; };
  const lireArbre = s.api.getStructureTree;
  s.api.getStructureTree = async (p) => ({ ...await lireArbre(p), semestres: [{ name: 'T-1', state: 'brouillon', proposable: true }] });
  const e = await maquette(s);
  await e.l.act('propose'); await calme();
  e.l.form.label = 'Après la proposition';
  await e.l.save(); await calme();
  assert.equal(e.lire('actError'), '');
  assert.equal(s.etat.ue.label, 'Après la proposition');
});

test('lot 12 : les heures d\'un module s\'enregistrent, le total suit, et des heures non gardées se disent', async () => {
  const s = serveur();
  const e = await maquette(s);
  const valeurs = { course_name: 'Algo 1', custom_coefficient: 3, custom_module_nature: 'Standard', hours: { CM: 20, TA: 8 } };
  assert.deepEqual(e.lire('ACTIVITIES').map((c) => c.label), ['CM', 'TD', 'TP', 'PJ']);
  e.l.openModule(e.lire('modules')[0]);
  await e.l.submitModule(valeurs); await calme();
  assert.match(e.lire('done'), /Heures CM : 20 h · Heures TA : 8 h/);
  assert.equal(e.lire('ueTotal'), 28, 'un type prévu manquait au total');
  assert.deepEqual(e.lire('ACTIVITIES').map((c) => c.label), ['CM', 'TA', 'TD', 'TP', 'PJ']);
  const e2 = await maquette(serveur({ garde: false }));
  e2.l.openModule(e2.lire('modules')[0]);
  await e2.l.submitModule(valeurs); await calme();
  assert.match(e2.lire('ecart'), /n’a pas gardé heures cm, heures ta/);
});

test('lot 12 : le formulaire n\'envoie que les heures changées ; un type effacé part à zéro ; « Relire » les remet', async () => {
  const initial = { id: 'A', label: 'A', coefficient: 2, nature: 'Standard', volumes: { cm: 20, td: 30, autres: 4 } };
  const { l } = await jouerEcran('views/structure/ModuleForm.vue', {}, { initial });
  assert.equal('hours' in l.saisie(), false, 'renommer un module réécrirait ses heures');
  Object.assign(l.heures, { CM: '', TD: 30, TP: 12 });
  assert.deepEqual(l.saisie().hours, { CM: 0, TP: 12 });
  const neuf = await jouerEcran('views/structure/ModuleForm.vue', {}, { initial: null });
  neuf.l.heures.CM = 24;
  assert.deepEqual(neuf.l.saisie().hours, { CM: 24 });
});

test('lot 20 : une MHC en brouillon dans un semestre aux unités validées laisse « Proposer » ouvert, et l\'écran la nomme', async () => {
  const s = serveur();
  const lireArbre = s.api.getStructureTree;
  s.api.getStructureTree = async (p) => ({ ...await lireArbre(p), semestres: [{ name: 'T-1', state: 'valide', proposable: false, validable: false, renvoyable: false }] });
  const partis = [];
  s.api.getMaquetteValidationStatus = async (p) => { partis.push(p); return { by_doctype: { 'MHC Module': [{ name: 'M1', validation_status: 'Brouillon' }],
    Parcours: [{ name: 'P1', validation_status: 'Proposé' }, { name: 'P2', validation_status: 'Validé' }] } }; };
  s.api.proposeMaquette = async (p) => { partis.push(p); return {}; };
  const e = await maquette(s);
  await calme();
  assert.deepEqual(partis[0], { program: 'LIS', academic_term: 'T-1' });
  assert.deepEqual(e.lire('actions').map((a) => a.visible), [true, true, true]);
  assert.match(e.lire('actionHint'), /Hors des unités : 1 MHC en brouillon, 1 parcours à valider\./);
  await e.l.act('propose');
  assert.deepEqual(partis.slice(1), [{ program: 'LIS', academic_term: 'T-1' }, { program: 'LIS', academic_term: 'T-1' }], 'proposer, puis relire l\'état');
});

test('lot 20 : l\'état des MHC illisible ne retire rien aux unités, et se dit', async () => {
  const s = serveur();
  s.api.getMaquetteValidationStatus = async () => { throw new Error('muet'); };
  const lireArbre = s.api.getStructureTree;
  s.api.getStructureTree = async (p) => ({ ...await lireArbre(p), semestres: [{ name: 'T-1', state: 'brouillon', proposable: true }] });
  const e = await maquette(s);
  await calme();
  assert.equal(e.lire('actions')[0].visible, true);
  assert.match(e.lire('actionHint'), /ne se lit pas/);
});

test('lot 20 : une unité partagée nomme qui prévenir ; « personne » et « pas lu » restent deux choses', async () => {
  for (const muet of [false, true]) {
    const s = serveur();
    s.etat.ue.partners = [{ id: 'LRC', program: 'LRC', active: true }, { id: 'LGC', program: 'LGC', active: true }];
    s.api.getUeSharedPrograms = async () => { if (muet) throw new Error('muet'); return { programs: [{ program: 'LRC', responsables: [{ user: 'b@x', full_name: 'Bio' }] }, { program: 'LGC', responsables: [] }] }; };
    const e = await maquette(s);
    await calme();
    const [lrc, lgc] = e.lire('partners');
    assert.deepEqual(lrc.responsables, muet ? null : [{ user: 'b@x', full_name: 'Bio' }]);
    assert.equal(e.l.sansResponsable(lgc), muet ? 'responsables illisibles' : 'aucun responsable lié à cette filière');
  }
});

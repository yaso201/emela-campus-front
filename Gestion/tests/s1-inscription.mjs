// tests/s1-inscription.mjs — S1, MANDAT-40, lot 3 : le guichet des inscriptions d'un étudiant existant (C-11, C-12). Le
// panneau est joué contre un petit serveur qui garde ce qu'on lui envoie ; l'écran doit dire ce qu'il RELIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';

const { jouerEcran, calme, racine } = await import('./s1-structure-ecran.mjs');

async function guichet({ cles = ['write:groups'], garde = true, refuse = '', bloque = null, gardes = [], manques = [], plus = {}, calendrier = true, entree = {} } = {}) {
  const partis = [];
  const base = {
    'ETU-1': [{ name: 'PE-1', program: 'LIS', program_label: 'Licence IS', academic_year: '2026-2027', academic_level_label: 'Licence 1',
      year_closed: false, courses: [{ name: 'CE-1', course: 'Algo', course_name: 'Algorithmique', ue: 'LIS-S1-01' }] }],
    'ETU-2': [],
  };
  const mhc = [];
  const acte = (nom, ecrire) => async (p) => {
    partis.push([nom, structuredClone(p)]);
    if (refuse) throw new Error(refuse);
    return ecrire(p);
  };
  const e = await jouerEcran('views/inscriptions/GuichetPanel.vue', {
    'useSession.js': { useSession: () => ({ can: (k) => cles.includes(k) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'charpente.js': {
      getAcademicCalendar: async () => {
        if (!calendrier) throw new Error('Serveur muet.');
        return { years: [{ name: '2026-2027', terms: [{ name: '2026-2027 (S1)', term_name: 'S1' }] }, { name: '2024-2025', closed: true, terms: [] }] };
      },
      getProgramDetail: async ({ program }) => ({ levels: [{ name: program + '-L1', level_name: 'Licence 1' }] }) },
    'structure.js': { listPrograms: async () => [{ name: 'LIS', program_name: 'Licence IS' }, { name: 'LRC', program_name: 'Licence RC' },
      { name: 'CAT', program_name: 'Vitrine', custom_catalogue_only: 1 }] },
    'groups.js': {
      getStudentEnrollments: async ({ student }) => structuredClone({
        student: { name: student, student_name: 'Étudiant ' + student, program: 'LIS', academic_level: 'LIS-L1' },
        blocked_reason: bloque, program_enrollments: base[student], mhc_enrollments: mhc }),
      getStudentGroups: async ({ student }) => { if (plus.groupesMuets) throw new Error('muet'); return [
        { name: 'G-0', student_group_name: 'L1 — A', academic_year: '2025-2026', active: 0 }, { name: 'G-1 ' + student, academic_year: '2026-2027', active: 1 }]; },
      listEnrollmentChoices: async () => ({ courses: [{ course: 'Python', course_name: 'Python', ue: 'LIS-S1-01', academic_term: '2026-2027 (S1)', debt: true }],
        mhc: mhc.length ? [] : [{ name: 'MHC-1', mhc_code: 'MHC-1', mhc_name: 'Anglais', mhc_type: 'Obligatoire', academic_term: '2026-2027 (S1)' }] }),
      createProgramEnrollment: acte('filiere', (p) => {
        if (garde) base[p.student].unshift({ name: 'PE-9', program: p.program, program_label: 'Licence IS', academic_year: p.academic_year,
          academic_level_label: 'Licence 1', courses: [{ name: 'CE-8', course_name: 'A' }, { name: 'CE-9', course_name: 'B' }] });
        return { name: 'PE-9', badge_missing: true };
      }),
      runPedagogicalEnrollment: acte('completer', () => ({ groups_added: 2, mhc_enrolled: 1, courses_enrolled: 0, errors: manques, ...plus })),
      enrollStudentInCourse: acte('module', (p) => {
        if (garde) base[p.student][0].courses.push({ name: 'CE-2', course: p.course, course_name: p.course });
        return { name: 'CE-2', ...entree };
      }),
      withdrawCourseEnrollment: acte('retrait', (p) => {
        if (garde) base['ETU-1'][0].courses = base['ETU-1'][0].courses.filter((c) => c.name !== p.course_enrollment);
        return { withdrawn: true, groups_left: gardes.length ? [] : ['TD 1'], groups_not_left: gardes };
      }) },
    'mhc.js': { enrollStudentInMhc: acte('mhc', (p) => {
      if (garde) mhc.push({ name: 'MHCE-1', mhc_code: p.mhc_module, mhc_name: 'Anglais', academic_term: '2026-2027 (S1)' });
      return { name: 'MHCE-1' };
    }) },
  });
  const champ = (k) => e.lire('fenetre').fields.find((f) => f.key === k);
  const pe = () => e.lire('inscriptions')[0];
  await e.l.choisir('ETU-1');
  return { e, partis, champ, pe };
}

test('C-11 : un étudiant existant s\'inscrit à une filière ; l\'écran dit ce qu\'il relit', async () => {
  const { e, partis, champ } = await guichet();
  await e.l.ouvrirProgramme();
  assert.deepEqual(champ('program').options.map((o) => o.value), ['LIS', 'LRC'], 'une filière de catalogue ne reçoit pas d\'inscription');
  assert.deepEqual([champ('program').initial, champ('academic_level').initial, champ('academic_year').initial], ['LIS', 'LIS-L1', '2026-2027']);
  assert.deepEqual(champ('academic_year').options, ['2026-2027'], 'une année close est proposée');
  assert.deepEqual(champ('academic_term').options({ academic_year: '2026-2027' }).map((o) => o.value), ['2026-2027 (S1)']);
  assert.match(champ('program').live({ program: 'LRC' }).text, /réorientation/);
  await e.l.suivre({ program: 'LRC' });
  assert.deepEqual(champ('academic_level').options({ program: 'LRC' }).map((o) => o.value), ['LRC-L1']);
  await e.l.inscrire({ program: 'LIS', academic_level: 'LIS-L1', academic_year: '2026-2027' });
  assert.deepEqual(partis[0][1], { student: 'ETU-1', program: 'LIS', academic_year: '2026-2027', academic_term: null, academic_level: 'LIS-L1', pathway: null });
  assert.equal(e.lire('fenetre'), null);
  assert.equal(e.lire('fait').ok, true);
  assert.match(e.lire('fait').texte, /Licence IS, 2026-2027, Licence 1 — 2 modules\. Restent à poser ses groupes et ses MHC obligatoires\. Le badge/);
});

test('C-12 : un module et une MHC s\'inscrivent sous l\'inscription choisie', async () => {
  const { e, partis, champ, pe } = await guichet();
  await e.l.ouvrirModule(pe());
  assert.match(champ('course').options[0].label, /Python — LIS-S1-01.*en dette/);
  await e.l.inscrire({ course: 'Python' });
  assert.deepEqual(partis[0], ['module', { student: 'ETU-1', course: 'Python', program_enrollment: 'PE-1' }]);
  assert.match(e.lire('fait').texte, /Python/);
  await e.l.ouvrirMhc(pe());
  await e.l.inscrire({ mhc_module: 'MHC-1' });
  assert.deepEqual(partis[1], ['mhc', { student: 'ETU-1', mhc_module: 'MHC-1' }]);
  assert.match(e.lire('fait').texte, /MHC-1 Anglais, 2026-2027 \(S1\)/);
  await e.l.ouvrirMhc(pe());
  assert.equal(e.lire('fenetre'), null);
  assert.match(e.lire('refus'), /Aucune MHC à proposer/);
});

test('dette : l\'inscription à un module dit les groupes rejoints, refusés, à choisir ; la complétion, ceux où il revient', async () => {
  const dire = async (entree) => {
    const { e, pe } = await guichet({ entree });
    await e.l.ouvrirModule(pe());
    await e.l.inscrire({ course: 'Python' });
    return e.lire('fait');
  };
  const joints = await dire({ groups_joined: ['PY-CM', 'PY-TD1'], groups_not_joined: [], groups_to_choose: [] });
  assert.deepEqual([joints.ok, joints.texte], [true, 'Inscrit au module « Python ». Groupes rejoints : PY-CM, PY-TD1.']);
  const reste = await dire({ groups_joined: [], groups_not_joined: [{ group: 'PY-CM', reason: 'Effectif maximal atteint.' }], groups_to_choose: [['PY-TD1', 'PY-TD2']] });
  assert.equal(reste.ok, false, 'un groupe manquant passerait pour réglé');
  assert.match(reste.texte, /Non rejoint : PY-CM \(Effectif maximal atteint\)\. Groupe à choisir, à l’écran Groupes : PY-TD1 ou PY-TD2\./);
  const c = await guichet({ plus: { groups_rejoined: ['PY-TD1'], groups_to_choose: [['A', 'B']] } });
  await c.e.l.completer(c.pe());
  assert.equal(c.e.lire('fait').ok, false);
  assert.match(c.e.lire('fait').texte, /Remis dans : PY-TD1\. Groupe à choisir, à l’écran Groupes : A ou B\./);
});

test('C-12 : un retrait part avec son motif, et dit les groupes quittés ou gardés', async () => {
  const { e, partis, pe } = await guichet();
  await e.l.retirer(pe(), pe().courses[0], { reason: 'Autre', detail: 'double saisie' });
  assert.deepEqual(partis[0][1], { course_enrollment: 'CE-1', reason: 'Autre — double saisie' });
  assert.equal(e.lire('fait').ok, true);
  assert.match(e.lire('fait').texte, /Groupes quittés : TD 1/);
  const g = await guichet({ gardes: [{ group: 'TD 2', reason: 'année close' }] });
  await g.e.l.retirer(g.pe(), g.pe().courses[0], { reason: 'Erreur de saisie', detail: '' });
  assert.equal(g.e.lire('fait').ok, false);
  assert.match(g.e.lire('fait').texte, /reste dans TD 2 \(année close\)/);
});

test('C-11 : les groupes et les MHC obligatoires se posent d\'un acte, et ce qui manque se dit', async () => {
  const { e, partis, pe } = await guichet();
  await e.l.completer(pe());
  assert.deepEqual(partis[0], ['completer', { student: 'ETU-1' }]);
  assert.match(e.lire('fait').texte, /2 groupes, 1 MHC, 0 module\./);
  const m = await guichet({ manques: ['Groupe TD 1: complet'] });
  await m.e.l.completer(m.pe());
  assert.equal(m.e.lire('fait').ok, false);
  assert.match(m.e.lire('fait').texte, /Non posé : Groupe TD 1: complet/);
  const q = await guichet({ plus: { options_quittees: ['Algo'], choix_a_poser: ['UE libres (S5)'] } });
  await q.e.l.completer(q.pe());
  assert.equal(q.e.lire('fait').ok, false, 'les modules de l\'option quittée passeraient pour retirés');
  assert.match(q.e.lire('fait').texte, /À retirer, l’option est quittée : .+\. Choix de parcours à poser : UE libres \(S5\)\./);
});

test('C-12 : un retrait paraît parmi les orphelins, à la forme que le SERVEUR rend', async () => {
  const { orphelinsMoodle } = await import('../src/api/groups.js');
  const { families } = orphelinsMoodle([{ name: 'IL-1', source_name: 'CE-1', creation: '2026-12-30 10:00:00',
    pivots: { student: 'ETU-1', course: 'Algo', withdrawn_on: '2026-12-30 09:00:00', reason: 'Erreur de saisie' } }]);
  assert.equal(families[0].items[0].subject, 'ETU-1');
  assert.equal(families[0].items[0].detail, 'Module Algo · retiré le 30/12/2026 · Erreur de saisie');
  assert.deepEqual(orphelinsMoodle([]), { families: [] });
});

test('C-12 : l\'onglet des orphelins se relit quand on l\'ouvre, après un retrait fait au guichet', async () => {
  let lectures = 0;
  const vide = async () => ({ items: [], count: 0, families: [] });
  const e = await jouerEcran('views/EnrollmentView.vue', {
    'groups.js': { listMoodleOrphans: async () => { lectures += 1; return { families: [] }; }, listIncompleteEnrollments: vide,
      listAdmissionRefusals: vide, getEnrollmentLog: vide, replayAdmissionInscription: vide, replayEnrollment: vide, runPedagogicalEnrollment: vide },
  });
  const avant = lectures;
  e.l.tab.value = 'orphans'; await calme();
  assert.equal(lectures, avant + 1, 'le retrait du guichet manquerait à la liste');
});

test('un succès que la relecture ne montre pas n\'est pas annoncé comme un succès', async () => {
  const { e, pe } = await guichet({ garde: false });
  await e.l.ouvrirModule(pe()); await e.l.inscrire({ course: 'Python' });
  assert.equal(e.lire('fait').ok, false);
  await e.l.retirer(pe(), pe().courses[0], { reason: 'Erreur de saisie', detail: '' });
  assert.equal(e.lire('fait').ok, false);
  assert.match(e.lire('fait').texte, /toujours là/);
});

test('un refus du serveur se dit, la fenêtre et la saisie restent ; un calendrier muet n\'ouvre rien', async () => {
  const { e, pe } = await guichet({ refuse: 'L’année est CLOSE.' });
  await e.l.ouvrirModule(pe()); await e.l.inscrire({ course: 'Python' });
  assert.equal(e.lire('erreurFenetre'), 'L’année est CLOSE.');
  assert.ok(e.lire('fenetre'));
  const muet = await guichet({ calendrier: false });
  await muet.e.l.ouvrirProgramme();
  assert.equal(muet.e.lire('fenetre'), null);
  assert.equal(muet.e.lire('refus'), 'Serveur muet.');
});

test('le message d\'un acte est amené à l\'écran ; une saisie efface l\'erreur de la précédente', async () => {
  const { e, pe } = await guichet({ refuse: 'Un résultat est déjà calculé.' });
  let vus = 0;
  e.l.messages.value = { scrollIntoView: () => { vus += 1; } };
  await e.l.retirer(pe(), pe().courses[0], { reason: 'Erreur de saisie', detail: '' }); await calme();
  assert.equal(e.lire('refus'), 'Un résultat est déjà calculé.');
  assert.equal(vus, 1);
  e.l.erreurFenetre.value = 'Les niveaux ne se lisent pas';
  await e.l.suivre({ program: 'LIS' });
  assert.equal(e.lire('erreurFenetre'), '');
});

test('changer d\'étudiant ferme la fenêtre et abandonne une préparation en cours', async () => {
  const { e, pe } = await guichet();
  const lente = e.l.ouvrirModule(pe());
  const choix = e.l.choisir('ETU-2');
  await Promise.all([lente, choix]); await calme();
  assert.equal(e.lire('fenetre'), null, 'la fenêtre d\'un autre étudiant s\'est ouverte');
  assert.equal(e.lire('fiche').name, 'ETU-2');
});

test('les actes suivent les droits, et un étudiant bloqué n\'en reçoit aucun', async () => {
  const em = await guichet({ cles: ['decide:mhc'] });
  assert.deepEqual([em.e.lire('agitCours'), em.e.lire('agitMhc')], [false, true]);
  const lecteur = await guichet({ cles: ['read:groups'] });
  assert.deepEqual([lecteur.e.lire('agitCours'), lecteur.e.lire('agitMhc')], [false, false]);
  assert.equal((await guichet({ bloque: 'Exclusion.' })).e.lire('blocage'), 'Exclusion.');
  const gabarit = readFileSync(path.join(racine, 'views/inscriptions/GuichetPanel.vue'), 'utf8');
  assert.match(gabarit, /v-if="agitCours && !blocage"[^>]*@click="ouvrirProgramme"/);
  assert.match(gabarit, /v-if="!pe\.year_closed && !blocage"/);
  assert.match(readFileSync(path.join(racine, 'views/EnrollmentView.vue'), 'utf8'),
    /can\('write:groups'\) \|\| can\('decide:mhc'\) \? \[\{ key: 'guichet'/);
});

test('lot 18 : les groupes de l\'étudiant se lisent, les récents d\'abord ; illisibles, le guichet reste ouvert', async () => {
  const { e } = await guichet();
  assert.deepEqual(e.lire('groupes').map((g) => g.name), ['G-1 ETU-1', 'G-0']);
  const muet = await guichet({ plus: { groupesMuets: true } });
  assert.deepEqual([muet.e.lire('etatGroupes'), muet.e.lire('state')], ['error', 'ready']);
});

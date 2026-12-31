// tests/s2-41-epreuve-deplacee.mjs — S2, MANDAT-41, lot 3 (DEC-393) : déplacer une épreuve déplace sa séance. L'écran montre avant,
// après et combien de personnes l'apprennent, fait confirmer à moins d'une semaine, et le planning renvoie à l'épreuve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';

const { jouerEcran, texteRendu, calme } = await import('./s1-structure-ecran.mjs');
const vrai = await import('../src/api/planning.js');
const PREVU = { linked: true, schedule: 'S-1', moved: true, published: true, conflicts: [], days_ahead: 20, min_days: 7, short_notice: false,
  from: 'le 20/01/2028, de 8 h 00 à 10 h 00, Amphi A', to: 'le 24/01/2028, de 8 h 00 à 10 h 00, Amphi A', recipients: 32 };

async function ecran({ prevu = {}, seance = {}, refus = null, liste = true, query = {} } = {}) {
  const epreuve = { name: 'EX-1', course: 'Algo', course_name: 'Algorithmique', exam_type: 'EXM', exam_modality: 'Écrit', program: 'LIS', schedule_date: '2028-01-20',
    from_time: '8:00:00', to_time: '10:00:00', room: 'R1', examiner: null, source_course_schedule: 'S-1', custom_planning_status: 'Publié' };
  const liee = { name: 'S-1', schedule_date: '2028-01-20', from_time: '8:00:00', to_time: '10:00:00', room: 'R1', room_name: 'Amphi A', in_step: true, last_move: null, ...seance };
  const envois = [];
  const vu = { ...PREVU, ...prevu };
  const e = await jouerEcran('views/ExamView.vue', {
    'planning.js': { ...vrai, listExamSchedules: async () => (liste ? [{ ...epreuve, student_count: 0, has_linked_schedule: true }] : []), getExamSchedule: async () => ({ ...epreuve, students: [], linked_schedule: { ...liee } }),
      listExamOptions: async () => ({ courses: [], rooms: [{ room: 'R1', room_name: 'Amphi A' }, { room: 'R2', room_name: 'Amphi B' }], instructors: [] }),
      checkExamMove: async ({ values }) => { envois.push(['voir', values]); return vu; },
      updateExamSchedule: async ({ values, ...plus }) => {
        if (refus) throw new Error(refus);
        envois.push(['enregistrer', values, plus.confirm_short_notice || 0]); Object.assign(epreuve, values); Object.assign(liee, values, { in_step: true });
        return { schedule: { name: 'S-1', moved: vu.moved, published: vu.published, notified: vu.published ? vu.recipients : 0 } }; } },
    'groups.js': { listGroups: async () => [], getGroup: async () => ({ students: [] }) },
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'vue-router': { useRoute: () => ({ query }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A', term: 'T' }), term: Vue.ref({ id: 'T' }) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('LIS'), options: Vue.ref([{ name: 'LIS' }]), loaded: Vue.ref(true), label: Vue.ref('LIS'), load: async () => {} }) },
  });
  await calme();
  return { e, envois };
}
const saisir = async (e, plus) => {
  await e.l.ouvrirCalendrier(); await calme();
  const saisie = Object.fromEntries(e.lire('calendrier').filter((c) => !c.fixed).map((c) => [c.key, c.initial]));
  await e.l.modifierCalendrier({ ...saisie, ...plus }); await calme();
};

test('une épreuve publiée : avant, après, combien de personnes ; puis elle se déplace et la séance suit', async () => {
  const { e, envois } = await ecran();
  await saisir(e, { schedule_date: '2028-01-24' });
  assert.deepEqual(envois, [['voir', { schedule_date: '2028-01-24' }]]);
  assert.deepEqual([e.lire('calendrier'), e.lire('deplacement').vu.recipients], [null, 32]);
  await e.l.deplacer(false); await calme();
  assert.deepEqual(envois[1], ['enregistrer', { schedule_date: '2028-01-24' }, 0]);
  assert.deepEqual([e.lire('deplacement'), e.lire('fait').lead, e.lire('fait').text], [null, 'Épreuve déplacée.', '24/01/2028 · 08:00 – 10:00, Amphi A. La séance suit. 32 personnes sont prévenues.']);
});

test('renoncer rend le formulaire avec la saisie ; la confirmation du préavis part avec l’acte', async () => {
  const { e, envois } = await ecran({ prevu: { short_notice: true, days_ahead: 3 } });
  await saisir(e, { schedule_date: '2028-01-24', room: 'R2' });
  e.l.renoncer(); await calme();
  const champ = (k) => e.lire('calendrier').find((c) => c.key === k).initial;
  assert.deepEqual([e.lire('deplacement'), champ('schedule_date'), champ('room')], [null, '2028-01-24', 'R2']);
  await e.l.modifierCalendrier(Object.fromEntries(e.lire('calendrier').filter((c) => !c.fixed).map((c) => [c.key, c.initial]))); await calme();
  await e.l.deplacer(true); await calme();
  assert.deepEqual(envois.at(-1), ['enregistrer', { schedule_date: '2028-01-24', room: 'R2' }, 1]);
});

test('un conflit revient dans le formulaire ; un brouillon et un surveillant s’enregistrent sans confirmation', async () => {
  const pris = await ecran({ prevu: { conflicts: ['la salle est prise'] }, refus: 'Créneau déjà pris : la salle est prise.' });
  await saisir(pris.e, { schedule_date: '2028-01-24' });
  assert.deepEqual([pris.e.lire('formError'), pris.e.lire('deplacement'), !!pris.e.lire('calendrier')], ['Créneau déjà pris : la salle est prise.', null, true]);
  const brouillon = await ecran({ prevu: { published: false, recipients: 0 } });
  await saisir(brouillon.e, { schedule_date: '2028-01-24' });
  assert.match(brouillon.e.lire('fait').text, /La séance suit ; elle n’est pas publiée/);
  const autre = await ecran();
  await saisir(autre.e, { exam_modality: 'Mixte' });
  assert.deepEqual(autre.envois.map((x) => x[0]), ['enregistrer']);
});

test('une liaison d’avant la règle dit son écart et se remet au pas, dans un sens ou dans l’autre', async () => {
  for (const [sens, jour] of [['exam', '2028-01-20'], ['seance', '2028-01-27']]) {
    const { e, envois } = await ecran({ seance: { schedule_date: '2028-01-27', in_step: false }, prevu: { moved: sens === 'exam' } });
    assert.match(e.lire('ecart'), /inscrite au 20\/01\/2028 .*sa séance au 27\/01\/2028 .*Amphi A\. Les étudiants lisent la séance/);
    await e.l.accorder(sens === 'exam' ? e.lire('exam') : e.lire('exam').linked_schedule); await calme();
    if (sens === 'exam') { await e.l.deplacer(false); await calme(); }
    assert.equal(envois.at(-1)[1].schedule_date, jour);
    assert.equal(e.lire('ecart'), '');
  }
});

test('la fenêtre de confirmation : la case du préavis retient le bouton', async () => {
  const props = { vu: { ...PREVU, short_notice: true, days_ahead: 1 }, titre: 'Algo — EXM', error: '', busy: false };
  const e = await jouerEcran('views/notes/ConfirmerDeplacement.vue', {}, props);
  const texte = await texteRendu('views/notes/ConfirmerDeplacement.vue', { ...e.l, ...props });
  assert.match(texte, /Le 24\/01\/2028/); assert.match(texte, /32 personnes seront prévenues/); assert.match(texte, /dans 1 jour : le règlement \(Art\. 14\.1\)/);
  const seul = await texteRendu('views/notes/ConfirmerDeplacement.vue', { ...e.l, ...props, vu: { ...PREVU, recipients: 1 } });
  assert.match(seul, /1 personne sera prévenue/); assert.doesNotMatch(seul, /14\.1/);
});

test('au planning, la séance d’une épreuve ne change ni de date, ni d’heure, ni de salle : l’écran renvoie à l’épreuve', async () => {
  const initial = { name: 'S-1', student_group: 'L1', course: 'Algo', custom_session_type: 'EXM', room: 'R1', instructor: 'E1', schedule_date: '2028-01-20', from_time: '8:00:00', to_time: '10:00:00', exam_schedule: 'EX-1' };
  const montre = async (plus) => {
    const props = { mode: 'edit', initial, lienEpreuve: '', error: '', busy: false, term: null, ...plus };
    const e = await jouerEcran('views/planning/SessionForm.vue', { 'planning.js': { ...vrai, listScheduleOptions: async () => ({ courses: [], rooms: [], instructors: [] }) }, 'groups.js': { listGroups: async () => [] } }, props);
    return texteRendu('views/planning/SessionForm.vue', { ...e.l, ...props });
  };
  assert.match(await montre({ lienEpreuve: '#/planning/examens?epreuve=EX-1' }), /Séance de l’épreuve.*se changent sur l’épreuve.*Ouvrir l’épreuve/s);
  assert.match(await montre(), /Le responsable de formation, l’Education Manager ou le Program Manager/);
  assert.doesNotMatch(await montre({ initial: { ...initial, exam_schedule: null } }), /Séance de l’épreuve/);
});

test('ouverte depuis le planning, une épreuve d’un autre semestre se montre dans son état : publiée, pas en brouillon', async () => {
  const { e } = await ecran({ liste: false, query: { epreuve: 'EX-1' }, seance: { custom_planning_status: 'Modifié',
    last_move: { text: 'Épreuve déplacée : A → B. Personnes prévenues : 32.', by_label: 'Une responsable', at: '2028-01-10 09:00:00' } } });
  assert.deepEqual([e.lire('exam')?.name, e.lire('exam')?.custom_planning_status], ['EX-1', 'Modifié']);
  const texte = await texteRendu('views/ExamView.vue', e.l);
  assert.match(texte, /Séance modifiée depuis sa publication/);
  assert.match(texte, /Un déplacement les prévient ; un autre changement, non/);
  assert.match(texte, /Personnes prévenues : 32\. Par Une responsable, le 10\/01\/2028/);
  assert.doesNotMatch(texte, /En brouillon/);
});

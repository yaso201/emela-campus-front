// tests/s1-dettes-relecture.mjs — S1, MANDAT-39, lot 12 : D-GESTION-RELECTURE-MUETTE-01 et D-GESTION-AFFECTER-NOM-ANNONCE-01.
//
// Avant : un écran gardé pendant sa relecture ne la disait pas ; le conseil ne disait pas ses succès ; « + Affecter » se
// lisait seul, l'avertissement revenu ne s'annonçait pas, et le focus tombait au document après un retrait.
//   Exécution : `node --test tests/s1-dettes-relecture.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';
import { parse } from '@vue/compiler-sfc';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

globalThis.window = globalThis.window || { innerWidth: 1366, addEventListener() {} };
const R = await import('../src/composables/useResource.js');
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const gabarit = (rel) => parse(readFileSync(path.join(racine, rel), 'utf8')).descriptor.template;
function chemins(node, garde, haut = [], out = []) {
  for (const el of (node.children || []).filter((c) => c.type === 1)) {
    if (garde(el)) out.push([...haut, el]);
    chemins(el, garde, [...haut, el], out);
  }
  return out;
}
const attribut = (el, nom) => el.props.find((p) => p.type === 6 && p.name === nom)?.value?.content;
const lie = (el, nom) => el.props.find((p) => p.type === 7 && p.name === 'bind' && p.arg?.content === nom)?.exp?.content;
const siVu = (el) => el.props.some((p) => p.type === 7 && ['if', 'else-if', 'else'].includes(p.name));

function tenue() {
  let finir;
  const r = R.useResource(() => new Promise((ok, ko) => { finir = { ok: () => ok({ items: [1] }), ko: () => ko(new Error('panne')) }; }));
  return { r, finir: () => finir };
}

test('relectureEnCours : levée par une relecture qui garde l’écran, baissée à sa fin, à son échec et au démontage', async () => {
  const { r, finir } = tenue();
  const dite = () => R.relectureEnCours?.value;
  let p = r.load({ a: 1 }); assert.equal(dite(), false, 'un premier chargement a son squelette');
  finir().ok(); await p;
  p = r.load({ a: 1 }); assert.equal(dite(), true, 'la relecture ne se dit pas');
  finir().ok(); await p; assert.equal(dite(), false);
  p = r.load({ a: 1 }); finir().ko(); await p; assert.equal(dite(), false, 'une relecture en échec se dit encore');

  const portee = Vue.effectScope();
  const b = portee.run(() => tenue());
  p = b.r.load({}); b.finir().ok(); await p;
  b.r.load({}); assert.equal(dite(), true);
  portee.stop(); assert.equal(dite(), false, 'un écran quitté se dit encore en relecture');
  b.finir().ok();
});

test('la coquille le dit, sans bruit pour une relecture brève', async () => {
  const contexte = Object.fromEntries(['year', 'term', 'note', 'failure', 'denied', 'needsTermChoice'].map((k) => [k, Vue.ref(null)]));
  const { lire } = await jouerEcran('App.vue', {
    'vue-router': { useRoute: () => Vue.reactive({ fullPath: '/', name: 'queue' }), useRouter: () => ({ push() {} }) },
    'useSession.js': { useSession: () => ({ person: Vue.ref({}), roles: Vue.ref([]), spaces: Vue.ref({}), open: async () => {}, can: () => true, ready: Vue.ref(true), failure: Vue.ref(null) }) },
    'useAcademicContext.js': {
      useAcademicContext: () => ({ ...contexte, params: Vue.ref({}), ready: Vue.ref(true), load: async () => {}, years: Vue.ref([]), yearTerms: Vue.ref([]), candidateTerms: Vue.ref([]) }),
      coquilleReglee: () => true, relireApresRefus: async () => {}, sessionFailurePhrase: () => '',
    },
    'queues.js': { workQueueCounts: async () => ({ total: 0, by_domain: {}, overdue: 0 }) },
    'session.js': { closeSession: async () => {} },
  });
  const { r, finir } = tenue();
  let p = r.load({}); finir().ok(); await p;
  p = r.load({}); await calme();
  assert.equal(lire('relectureDite'), false, 'une relecture brève clignote');
  finir().ok(); await p; await attendre(500);
  assert.equal(lire('relectureDite'), false, 'une relecture finie se dit après coup');
  p = r.load({}); await attendre(500);
  assert.equal(lire('relectureDite'), true, 'une relecture qui dure ne se dit pas');
  finir().ok(); await p; await calme();
  assert.equal(lire('relectureDite'), false);

  const t = gabarit('App.vue').ast;
  const [region] = chemins(t, (el) => attribut(el, 'role') === 'status' && el.loc.source.includes('relectureDite'));
  assert.ok(region && !region.some(siVu), 'la région d’annonce n’est pas toujours montée');
  const [vue] = chemins(t, (el) => el.tag === 'router-view');
  assert.ok(vue.some((el) => lie(el, 'aria-busy') === 'relectureDite'), 'la zone gardée ne porte pas aria-busy');
});

const semestre = Vue.ref({ academic_year: 'A', term: 'A-S1' });
const commun = {
  'useSession.js': { useSession: () => ({ can: () => true }) },
  'useAcademicContext.js': { useAcademicContext: () => ({ params: semestre }) },
};
const contrat = { name: 'P-1', kind: 'contrat', student_name: 'Awa Dossou', finding: null };

test('le conseil dit ses succès, et les efface à l’acte suivant ou à l’échec', async () => {
  let echoue = false;
  const acte = async () => { if (echoue) throw new Error('refus'); };
  const seuils = await jouerEcran('views/CouncilAbsenceView.vue', { ...commun, 'council.js': {
    listAbsenceThresholds: async () => ({ blocks: [{ level: 1, count: 1, items: [{ student: 'E' }] }] }), pronounceAbsenceWarning: acte } });
  const prononcer = async () => {
    seuils.l.doAct({ student: 'E', student_name: 'Awa Dossou' }, 'avertissement');
    assert.equal(seuils.lire('fait'), '', 'le succès d’avant reste sous l’acte suivant');
    seuils.l.pronounceNote.value = 'Motif.'; await seuils.l.submitPronounce(); await calme();
  };
  await prononcer(); assert.equal(seuils.lire('fait'), 'Awa Dossou : l’avertissement est prononcé.');
  echoue = true; await prononcer(); assert.equal(seuils.lire('fait'), ''); assert.equal(seuils.lire('actError'), 'refus');

  echoue = false;
  const p = await jouerEcran('views/CouncilRecommendationsView.vue', { ...commun, 'council.js': {
    listCouncilPreconisations: async () => ({ count: 1, items: [contrat], types: [{ key: 'contrat', needs_finding: true }] }),
    postPreconisationFinding: acte, closePreconisation: acte, addCouncilPreconisation: acte, CONTRACT_FINDINGS: ['Atteints'] } });
  p.l.verdict.value = 'Atteints'; p.l.appreciation.value = 'Bien.'; await p.l.postFinding();
  assert.equal(p.lire('fait'), 'Awa Dossou : le constat est posé, le contrat est clos.');
  p.l.closeTarget.value = contrat; await p.l.submitClose({ detail: 'Note.' });
  assert.equal(p.lire('fait'), 'Awa Dossou : la préconisation est close.');
  p.l.actError.value = 'refus d’avant';
  await p.l.submitAdd({ student: 'E', kind: 'Tutorat', details: 'x' });
  assert.equal(p.lire('actError'), '', 'le refus d’avant reste sous le succès');
  assert.equal(p.lire('fait'), 'La préconisation « Tutorat » est ajoutée.');
  echoue = true; p.l.closeTarget.value = contrat; await p.l.submitClose({ detail: 'Note.' });
  assert.equal(p.lire('fait'), '', 'un échec laisse le succès d’avant');
  echoue = false; p.l.closeTarget.value = contrat;
  const enVol = p.l.submitClose({ detail: 'Note.' });
  semestre.value = { academic_year: 'A', term: 'A-S2' };
  await enVol; await calme();
  assert.equal(p.lire('fait'), '', 'le succès d’un autre semestre se dit sous celui-ci');
});

test('le succès du conseil vit dans une région toujours montée', () => {
  for (const vue of ['CouncilAbsenceView', 'CouncilRecommendationsView']) {
    const [c] = chemins(gabarit(`views/${vue}.vue`).ast, (el) => el.tag === 'StateBanner' && attribut(el, 'variant') === 'success');
    const region = c?.findIndex((el) => attribut(el, 'role') === 'status');
    assert.ok(region >= 0 && !c.slice(0, region + 1).some(siVu), `${vue} : le succès n’est pas annoncé`);
  }
});

test('« + Affecter » : nom, état ouvert, avertissement annoncé, focus rendu après un retrait', async () => {
  const t = gabarit('views/GroupsView.vue').ast;
  const [bouton] = chemins(t, (el) => el.tag === 'button' && el.loc.source.includes('openAssign')).map((c) => c.at(-1));
  assert.equal(attribut(bouton, 'aria-label'), 'Affecter un enseignant à ce groupe');
  assert.equal(lie(bouton, 'aria-expanded'), 'assignOpen');
  assert.match(attribut(bouton, 'class'), /ln-btn-secondary/);
  const [alerte] = chemins(t, (el) => el.tag === 'b' && el.loc.source.includes('Aucun enseignant n'));
  assert.ok(alerte.some((el) => attribut(el, 'role') === 'status' && !siVu(el)), 'l’avertissement revenu ne s’annonce pas');

  let refus = false;
  const corps = {}; globalThis.document = { body: corps, activeElement: corps };
  const G = await import('../src/api/groups.js');
  const { l, lire } = await jouerEcran('views/GroupsView.vue', { ...commun,
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref({ label: 'A' }) }) },
    'groups.js': { ...G, getCohortOverview: async () => ({ groups: [{ name: 'G-1' }] }), getGroup: async () => ({ name: 'G-1', instructors: [] }),
      listAssignableInstructors: async () => ({ instructors: [] }), removeGroupInstructor: async () => { if (refus) throw new Error('refus'); return { status: 'removed' }; } },
  });
  let retrait = 0; l.boutonRetrait.value = { focus: () => { retrait += 1; } };
  let rendus = 0; l.boutonAffecter.value = { focus: () => { rendus += 1; } };
  l.openAssign(); assert.equal(lire('assignOpen'), true);
  l.openAssign(); assert.equal(lire('assignOpen'), false, 'le bouton dit « ouvert » et ne ferme pas');
  await l.unassign({ instructor: 'I-1', instructor_name: 'M. Dossou' });
  assert.equal(rendus, 1, 'le focus tombe au document');
  refus = true; l.confirm.value = { kind: 'unassign', instructor: {} };
  await l.unassign({ instructor: 'I-1', instructor_name: 'M. Dossou' });
  assert.deepEqual([rendus, retrait], [1, 1], 'un retrait refusé quitte sa confirmation');
  refus = false; document.activeElement = { tag: 'ailleurs' };
  await l.unassign({ instructor: 'I-1', instructor_name: 'M. Dossou' });
  assert.equal(rendus, 1, 'le focus est repris à qui l’a déjà posé ailleurs');
});

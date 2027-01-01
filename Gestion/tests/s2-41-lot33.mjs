// S2 — MANDAT-41, lot 33 : une correction de note accordée se suit jusqu'à la moyenne ; l'écran la propose, la personne valide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresseDe, FILE_DOMAINES } from '../src/api/queues.js';
import * as M from '../src/api/mock/grades.js';
import { aCocher, corrections, etatModule, motifDeCorrection, motifRequis, reprendre, saisiesInitiales } from '../src/views/notes/moyennes.js';
import { calme, jouerEcran, texteRendu } from './s1-structure-ecran.mjs';

const ligne = (plus) => ({ student: 'E1', status: 'complete', proposed_average: 11.2, current: null, locked_reason: null,
  corrections: [{ name: 'GMOD-1', component: 'CC', previous: 10, granted: 15 }], corrected_average: 13.2, ...plus });

test('la correction se lit, se reprend avec son motif, et rien ne se coche à sa place', () => {
  const r = ligne();
  assert.equal(corrections(r), 'contrôle continu, 10 → 15');
  const s = reprendre(r, saisiesInitiales([r]).E1);
  assert.deepEqual(s, { choisi: true, moyenne: '13,2', motif: 'Correction accordée : contrôle continu, 10 → 15.' });
  assert.equal(motifRequis(r, s.moyenne), true, 'elle s’écarte du calcul : le serveur attend le motif');
  assert.deepEqual(aCocher([r]), [], '« Tout cocher » validerait l’ancienne moyenne et effacerait la correction');
  assert.equal(aCocher([ligne({ corrections: [] })]).length, 1);
});

test('sans moyenne calculable, la saisie reste à la personne ; deux corrections se disent ensemble', () => {
  assert.equal(reprendre(ligne({ corrected_average: null }), { moyenne: '9', motif: '', choisi: false }).moyenne, '9');
  assert.match(motifDeCorrection(ligne({ corrections: [{ component: 'CC', previous: 10, granted: 15 }, { component: 'DE', previous: 12.5, granted: 14 }] })), /10 → 15 ; examen final, 12,5 → 14\.$/);
});

test('le module qui attend une correction le dit, même quand toutes ses moyennes sont validées', () => {
  assert.equal(etatModule({ student_count: 3, validated_count: 3, corrections: ['GMOD-1'] }).statusLabel, '1 correction à reporter');
  assert.equal(etatModule({ student_count: 3, validated_count: 3, corrections: [] }).statusLabel, 'toutes validées');
});

test('« À traiter » ouvre les moyennes, sur la correction', () => {
  assert.equal(FILE_DOMAINES.corrections_notes.ecran, 'grades');
  assert.deepEqual(adresseDe({ domain: 'corrections_notes', name: 'GMOD-1' }), { onglet: 'moyennes', numero: 'GMOD-1' });
});

test('de l’accord à la moyenne, à l’écran : la demande acceptée mène à son module, la ligne se reprend, la correction disparaît', async () => {
  const d = M.listModificationRequests({ decided: 0 }).items.find((x) => x.student === 'ETU-24-0188' && !x.locked_reason);
  const visites = [];
  const gestes = { 'grades.js': { listModificationRequests: async (p) => M.listModificationRequests(p), decideModification: async (p) => M.decideModification(p),
    listModuleAverages: async (p) => M.listModuleAverages(p), getModuleAverages: async (p) => M.getModuleAverages(p), validateModuleAverage: async (p) => M.validateModuleAverage(p) },
  'useSession.js': { useSession: () => ({ can: () => true }) }, 'vue-router': { useRouter: () => ({ replace: async (r) => visites.push(r.query) }) } };
  const { l } = await jouerEcran('views/notes/DemandesPanel.vue', gestes, {});
  await calme();
  l.choisie.value = d.name;
  await l.decider('Acceptée');
  await calme();
  assert.equal(l.accordee.value, d.name);
  await l.versLaMoyenne(d.name);
  assert.deepEqual(visites, [{ onglet: 'moyennes', numero: d.name }]);

  const { l: m } = await jouerEcran('views/notes/MoyennesPanel.vue', { ...gestes, 'useFiche.js': { lienDirect: () => ({ numero: d.name }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: { value: { academic_year: '2026-2027' } } }) } });
  await calme();
  assert.equal(m.choisi.value, 'INF-204|LINFO-L2-A', 'le module s’ouvre seul');
  await calme();
  const r = m.lignes.value.find((x) => x.student === d.student);
  assert.match(await texteRendu('views/notes/MoyennesPanel.vue', { ...m, r }), /Correction accordée : contrôle continu, 9 → 12,5\. Avec elle, 15,2\. Reprendre/);
  m.saisies.value[d.student] = reprendre(r, m.saisies.value[d.student]);
  await m.valider();
  await calme();
  assert.deepEqual(m.lignes.value.find((x) => x.student === d.student).corrections, []);
  assert.equal(m.lignes.value.find((x) => x.student === d.student).current.module_average, 15.2);
});

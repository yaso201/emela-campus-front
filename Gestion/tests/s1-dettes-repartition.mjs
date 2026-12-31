// S1 — MANDAT-40, lot 64 (E-43) : la répartition d'une filière neuve peut commencer ; l'enseignant se lit par son nom.
// Avant : le formulaire n'offrait que les enseignants et les groupes déjà portés par une ligne de la filière.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { calme, jouerEcran } from './s1-structure-ecran.mjs';

const PLAN = { program: 'P', academic_year: 'A', lines: [], missing: [{ course: 'M1', activity_type: 'CM', target_hours: 20, assigned: 0, ue: 'U', ue_label: 'UE' }],
  teachers: [], over_norm_notes: {}, unassigned_draft_hours: 0, instructor_choices: [{ instructor: 'ENS-1', instructor_name: 'Ama K.' }], group_choices: [{ name: 'L1-TD1' }] };
const LIGNE = { name: 'SRV-1', instructor: 'ENS-9', instructor_name: 'Koffi D.', course: 'M1', activity_type: 'CM', student_group: 'ANCIEN', hours: 20, validation_status: 'Brouillon', ue: 'U', ue_label: 'UE' };

/** `service.js` au vrai, sur un serveur dit ici. */
async function service(reponses) {
  const { readFileSync, writeFileSync, mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const src = new URL('../src/api/', import.meta.url);
  const dossier = mkdtempSync(tmpdir() + '/s1-');
  globalThis.__reponses = reponses;
  const texte = readFileSync(new URL('service.js', src), 'utf8')
    .replace(/import \{ call \} from '\.\/client\.js';/, 'const call = async (m, p) => globalThis.__reponses[m.split(".").pop()](p);')
    .replace(/from '(\.[^']+)'/g, (_, r) => `from '${new URL(r, src).href}'`);
  writeFileSync(dossier + '/service.mjs', texte);
  return import(dossier + '/service.mjs');
}
async function options(plan) {
  const s = await service({ get_service_plan: async () => plan });
  const { lire } = await jouerEcran('views/RepartitionView.vue', {
    'useSession.js': { useSession: () => ({ can: () => true, user: Vue.ref({}) }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: 'A' }), year: Vue.ref(null), years: Vue.ref([]) }) },
    'useProgramScope.js': { useProgramScope: () => ({ program: Vue.ref('P'), options: Vue.ref([]), locked: Vue.ref(true), load: async () => {} }) },
    'vue-router': { useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push() {} }) },
    'service.js': { ...s, getServiceCoverage: async () => ({ modules: [] }) } });
  await calme();
  return lire('formOptions');
}

test('sur une filière sans aucune ligne, on choisit un enseignant et un groupe', async () => {
  assert.deepEqual(await options(PLAN), { courses: ['M1'], teachers: [{ id: 'ENS-1', name: 'Ama K.' }], groups: ['L1-TD1'] });
});
test('l’enseignant parti et le groupe clos d’une ligne restent offerts', async () => {
  const o = await options({ ...PLAN, lines: [LIGNE], teachers: [{ instructor: 'ENS-9', instructor_name: 'Koffi D.', engaged: 20 }] });
  assert.deepEqual(o.teachers, [{ id: 'ENS-1', name: 'Ama K.' }, { id: 'ENS-9', name: 'Koffi D.' }]);
  assert.deepEqual(o.groups, ['L1-TD1', 'ANCIEN']);
});
test('la validation, le bilan et le réalisé nomment l’enseignant', async () => {
  const s = await service({ list_service_lines: async () => [{ ...LIGNE, validation_status: 'Proposé' }],
    get_instructor_service_summary: async () => ({ instructor: 'ENS-9', instructor_name: 'Koffi D.', lines: [], per_activity: {} }), get_service_realized: async () => ({ sessions: [] }),
    get_service_reconciliation: async () => ({ instructor: 'ENS-9', instructor_name: 'Koffi D.', lines: [{ ...LIGNE, realized_hours: 0, gap_hours: -20 }] }) });
  assert.equal((await s.getServiceProposal({ program: 'P', academic_year: 'A' })).lines[0].teacher, 'Koffi D.');
  assert.equal((await s.getTeacherLoad({ teacher: 'ENS-9', academic_year: 'A' })).teacher_name, 'Koffi D.');
  assert.equal((await s.getServiceProgress({ program: 'P', academic_year: 'A' })).lines[0].teacher, 'Koffi D.');
});

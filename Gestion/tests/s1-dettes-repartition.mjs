// tests/s1-dettes-repartition.mjs — S1, MANDAT-39, lot 11 : le rapport de validation nomme sa répartition
// (D-GESTION-RAPPORT-VALIDATION-ANONYME-01). La proposition toute validée quitte la file : l'écran ouvre la suivante, et le
// rapport, gardé (Q-33-5), se lisait sous le nom d'une autre filière.
//   Exécution : `node --test tests/s1-dettes-repartition.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as Vue from 'vue';
import { parse } from '@vue/compiler-sfc';
import { calme, jouerEcran, racine } from './s1-structure-ecran.mjs';

const VUE = 'views/RepartitionValidationView.vue';
const ligne = { id: 'L-1', module_id: 'M-1', module_code: 'M1', teacher: 'M. Dossou', hours: 20, needs_reason: false };

async function ecran() {
  let file = [{ id: 'L2-GL' }, { id: 'M1-SI' }];
  const vu = await jouerEcran(VUE, {
    'useSession.js': { useSession: () => ({ can: () => true }) },
    'useAcademicContext.js': { useAcademicContext: () => ({ params: Vue.ref({ academic_year: '2026-2027' }) }) },
    'service.js': {
      listServiceProposals: async () => ({ items: file }),
      getServiceProposal: async ({ proposal, academic_year }) => ({
        proposal, academic_year, program_label: proposal === 'L2-GL' ? 'L2 Génie logiciel' : 'M1 Systèmes d’information',
        line_count: 1, lines: [ligne],
      }),
      validateServicePlan: async () => { file = [{ id: 'M1-SI' }]; return { total: 1, ok: 1, ko: 0, lines: [] }; },
      returnServicePlan: async () => ({}),
    },
  });
  await calme();
  return vu;
}

test('le rapport garde le nom de la répartition validée quand l’écran passe à la suivante', async () => {
  const { l, lire } = await ecran();
  assert.equal(lire('current').program_label, 'L2 Génie logiciel');
  await l.validateAll();
  await calme();
  assert.equal(lire('current').program_label, 'M1 Systèmes d’information', 'l’écran n’est pas passé à la suivante');
  assert.equal(lire('report').ok, 1);
  assert.equal(lire('titreRapport'), 'Validation des lignes — L2 Génie logiciel');
});

test('le gabarit rend ce titre', () => {
  const { descriptor } = parse(readFileSync(path.join(racine, VUE), 'utf8'));
  assert.match(descriptor.template.content, /<BatchReport :title="titreRapport"/);
});

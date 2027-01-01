/**
 * S2 — MANDAT-42, lot 22 (A-42-49) : une page ouverte sans droit dit son refus. Cinq pages restaient sur « Chargement… » : quatre attendaient leur
 * filière, dont la lecture était refusée sans que personne ne le dise ; « Contrôle des notes » n'interrogeait pas le serveur.
 *
 *   node --test tests/s2-42-refus-de-page.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Le simulacre lit l'adresse : `?simulate=denied` refuse chaque lecture, `error` la fait échouer.
globalThis.location = { search: '', href: 'http://gestion.test/' };
globalThis.history = { replaceState() {} };
const simuler = (etat) => { globalThis.location.search = etat ? `?simulate=${etat}` : ''; };
const { denial, scopeFailure } = await import('../src/composables/useResource.js');
const { useProgramScope } = await import('../src/composables/useProgramScope.js');
const vue = (f) => readFileSync(fileURLToPath(new URL('../src/views/' + f, import.meta.url)), 'utf8');

test('la lecture des filières refusée se dit à la place de la page, et rejette toujours', async () => {
  simuler('denied');
  await assert.rejects(useProgramScope().load());
  assert.ok(denial.value?.message, 'la coquille n\'a rien à dire');
  assert.equal(scopeFailure.value, null, 'un refus n\'est pas une panne à réessayer');
  denial.value = null;
});

test('il ne remplace jamais le refus de la session', async () => {
  const session = Object.assign(new Error('session'), { globalDenial: true });
  denial.value = session;
  await assert.rejects(useProgramScope().load());
  assert.equal(denial.value, session);
  denial.value = null;
});

test('une panne reste une panne, puis la liste se lit', async () => {
  simuler('error');
  await assert.rejects(useProgramScope().load());
  assert.equal(denial.value, null);
  assert.ok(scopeFailure.value, 'la panne ne se dit plus');
  simuler('');
  await scopeFailure.value.retry();
  assert.equal(scopeFailure.value, null);
  assert.ok(useProgramScope().program.value, 'la filière n\'est pas lue');
});

test('« Contrôle des notes » sans aucun onglet ouvert laisse le serveur refuser ; qui n\'a que les demandes ne lit pas les dépôts', () => {
  const corps = vue('GradeControlView.vue').match(/\nfunction reload\(\) \{[\s\S]*?\n\}/)[0];
  const jouer = (droit, onglets) => { let lus = 0; new Function('can', 'onglets', 'res', 'params', corps + '\nreload();')((d) => d === droit, { value: onglets }, { load: () => { lus += 1; } }, { value: {} }); return lus; };
  assert.equal(jouer('aucun', []), 1, 'la page reste sur « Chargement… »');
  assert.equal(jouer('decide:grade_changes', [{ k: 'demandes' }]), 0);
  assert.equal(jouer('control:grades', [{ k: 'controle' }]), 1);
});

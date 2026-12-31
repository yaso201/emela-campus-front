// tests/s2-41-blocages.mjs — S2, MANDAT-41, lot 7 (D27) : ce qui bloque l'espace, le geste qui le lève, et le délai que l'annuaire annonce.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { delaiAnnonce, geste, lireBlocages } from '../src/components/dossier/mesBlocages.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const B = { name: 'BLOCK-1', kind_label: 'Paiement des frais', reason: 'Deuxième tranche en retard.', is_active: true, activated_at: '2026-12-01 08:00:00', action_url: '/app-emela/support?type=finance', action_label: 'Écrire au service financier' };

test('le geste : écrire au service, ouvrir la campagne, ou rien', () => {
  assert.deepEqual(geste(B), { ecrire: 'finance' });
  assert.deepEqual(geste({ ...B, action_url: '/app-emela/evals?campaign=EC-1' }), { vers: '/evals?campaign=EC-1' });
  for (const b of [{ ...B, is_active: false }, { ...B, action_url: '/app-emela/' }, { ...B, action_url: null }]) assert.equal(geste(b), null);
});

test('un blocage dit depuis quand ; un blocage levé dit quand, et ne propose plus rien', () => {
  const [a, l] = lireBlocages([B, { ...B, name: 'BLOCK-2', is_active: false, resolved_at: '2026-12-15 10:00:00' }], (d) => d.slice(0, 10));
  assert.deepEqual([a.quand, a.actif, l.quand, l.actif, l.geste], ['Depuis le 2026-12-01', true, 'Levé le 2026-12-15', false, null]);
  assert.deepEqual(lireBlocages(null), []);
});

test('la page d’aide les montre à l’étudiant, et ne promet plus 48 h pour tous', () => {
  const page = src('pages/SupportRequestPage.vue');
  assert.match(page, /<MesBlocages v-if="profile\.profile === 'student'" @ecrire="ecrireA"/);
  assert.doesNotMatch(page, /sous 48h/);
  assert.equal(delaiAnnonce({ response_sla_hours: 24 }), 'Réponse sous 24 h. Vous serez averti de la réponse.');
  assert.equal(delaiAnnonce({ response_sla_hours: 0 }), 'Vous serez averti de la réponse.');
});

test('l’espace appelle les vrais noms du support, plus les alias', () => {
  const api = src('composables/useSupportApi.js');
  assert.match(api, /'get_available_services'[\s\S]*'get_support_request_detail'/);
  assert.doesNotMatch(api, /get_service_directory|'get_request_detail'|create_request|get_my_requests/);
});

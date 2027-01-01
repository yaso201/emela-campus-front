<template>
  <!-- S2 — MANDAT-41, lot 6 (DEC-394) : le serveur propose le retrait d'un étudiant parti ; la scolarité le confirme, un à un.
       Lot 16 : le réorienté accepté aussi, pour les seuls groupes de sa filière d'origine. -->
  <section v-if="partis.length || erreur || fait" class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200" aria-labelledby="partis-titre">
    <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
      <h2 id="partis-titre" class="text-[14px] font-semibold text-ln-gray-900">Étudiants partis ou réorientés, encore dans leur ancien groupe</h2>
      <p class="mt-0.5 text-caption text-ln-gray-600">Toutes filières. Le retrait libère la place ; les présences et les notes passées restent.</p>
    </header>
    <div ref="annonce" class="scroll-mt-24" role="status" aria-live="polite"><StateBanner v-if="fait" class="mx-4 mt-3" variant="success" lead="Retiré." :text="fait" compact /></div>
    <div v-if="erreur" class="flex flex-wrap items-center gap-3 px-4 py-3 text-body-sm text-ln-gray-700" role="alert">
      {{ erreur }} <button type="button" class="ln-btn-secondary" @click="lire">Réessayer</button>
    </div>
    <ul>
      <li v-for="p in partis" :key="p.student" class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ln-gray-100 px-4 py-2.5 last:border-b-0">
        <p class="min-w-0 flex-1 basis-[260px] text-body-sm text-ln-gray-900">
          <b class="font-semibold">{{ p.student_name }}</b> <span class="font-mono text-[11.5px] text-ln-gray-500">{{ p.student }}</span>
          <span class="block text-caption text-ln-gray-600">{{ p.status_label }}<template v-if="p.since"> depuis le {{ enClair(String(p.since).slice(0, 10)) }}</template> · {{ p.groups.map((g) => g.label).join(', ') }}</span>
          <span v-if="refus && cible === p.student" class="block text-caption text-ln-error" role="alert">{{ refus }}</span>
        </p>
        <template v-if="cible === p.student">
          <button type="button" class="ln-btn-secondary" :disabled="busy" @click="cible = ''; refus = ''">Annuler</button>
          <button :id="'parti-' + p.student" type="button" class="ln-btn-primary" :disabled="busy" @click="retirer(p)">{{ busy ? 'Retrait…' : 'Confirmer le retrait de ' + p.student_name }}</button>
        </template>
        <button v-else type="button" class="ln-btn-secondary" :disabled="busy" :aria-label="'Retirer ' + p.student_name + ' de ses groupes'" @click="viser(p)">
          Retirer {{ p.groups.length > 1 ? 'de ses ' + p.groups.length + ' groupes' : 'du groupe' }}…</button>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { listDepartedMembers, removeDepartedStudent } from '../../api/groups.js';
import { enClair } from '../structure/dates.js';

/** `retire` : un étudiant est sorti de ses groupes, la page relit les siens. */
const emit = defineEmits(['retire']);
const lus = ref([]);
const partis = computed(() => lus.value);
const erreur = ref('');
const refus = ref('');
const fait = ref('');
const cible = ref('');
const annonce = ref(null);
const { busy, jouer } = useActe();
async function lire() {
  erreur.value = '';
  try { lus.value = (await listDepartedMembers())?.items || []; }
  catch (e) { erreur.value = e.message || 'Les étudiants partis ne se lisent pas.'; }
}
async function viser(p) { cible.value = p.student; refus.value = ''; fait.value = ''; await nextTick(); document.getElementById('parti-' + p.student)?.focus?.(); }
async function retirer(p) {
  refus.value = '';
  try {
    await jouer(async () => {
      const out = await removeDepartedStudent({ student: p.student });
      fait.value = out.student_name + ' ne compte plus dans ' + out.removed.join(', ') + '.';
      cible.value = '';
    }, async () => { await lire(); emit('retire'); });
    await nextTick();
    annonce.value?.scrollIntoView?.({ block: 'nearest' });
  } catch (e) { refus.value = e.message || 'Le retrait n’a pas eu lieu.'; }
}
onMounted(lire);
</script>

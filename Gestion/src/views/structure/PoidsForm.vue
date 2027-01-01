<template>
  <!-- S2 — MANDAT-42, lot 32 : les poids des épreuves d'un module. Sans eux, sa moyenne ne se calcule pas ; aucun écran ne les posait. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Poids des épreuves" :aria-busy="lecture || busy ? 'true' : 'false'">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Poids des épreuves</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">Module <b class="font-semibold">{{ module.label }}</b></p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <p v-if="lecture" role="status" class="text-body-sm text-ln-gray-500">Lecture des poids…</p>
        <template v-else-if="lignes.length">
          <StateBanner v-if="sansPoids" variant="info" lead="Aucun poids posé." text="Tant qu’il n’y en a pas, la moyenne de ce module ne peut pas se calculer." />
          <div v-for="(l, i) in lignes" :key="i" class="flex items-center gap-3">
            <label :for="'poids-' + i" class="flex-1 text-body-sm font-semibold text-ln-gray-900">{{ l.label }}</label>
            <input :id="'poids-' + i" v-model.number="l.poids" type="number" min="0" max="100" step="any" :disabled="busy"
                   class="h-11 w-24 rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-right text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
            <span class="text-body-sm text-ln-gray-500" aria-hidden="true">%</span>
          </div>
          <p role="status" class="text-body-sm font-semibold" :class="juste ? 'text-ln-gray-900' : 'text-[var(--ln-warning-ink)]'">
            Total : {{ nombre(total) }} %{{ juste ? '' : ' — il doit faire 100 %' }}
          </p>
          <p class="text-caption leading-snug text-ln-gray-500">
            Une épreuve sans poids n’est pas prévue. Posés, les poids ne changent plus dès qu’une note du module est intégrée.
          </p>
        </template>
        <template v-if="erreur">
          <StateBanner variant="error" :lead="lignes.length ? 'Enregistrement refusé.' : 'Lecture impossible.'" :text="erreur" />
          <div v-if="perimee || !lignes.length" class="flex"><button type="button" class="ln-btn-secondary" :disabled="lecture" @click="lire">Relire</button></div>
        </template>
      </div>
      <footer class="flex items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('fermer')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!juste || lecture || busy" @click="enregistrer">{{ busy ? 'Enregistrement…' : 'Enregistrer' }}</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { getModuleWeights, updateModule } from '../../api/structure.js';
import { versionPerimee } from '../../api/service.js';

const props = defineProps({ module: { type: Object, required: true } });   // { id, label }
const emit = defineEmits(['fermer', 'pose']);

// Les trois épreuves dont les notes se saisissent et entrent dans la moyenne. Un autre type, déjà posé, se garde et se montre tel quel.
const EPREUVES = [['Contrôle Continu (CC)', 'Contrôle continu'], ['Devoir Encadré / Examen Final (DE/EF)', 'Examen final'], ['Projet (PJ)', 'Projet']];
const enFrancais = (type) => (EPREUVES.find(([t]) => t === type) || [type, type])[1];

const lecture = ref(false);
const busy = ref(false);
const erreur = ref('');
const perimee = ref(false);
const sansPoids = ref(false);
const lignes = ref([]);
let version = null;

const nombre = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const total = computed(() => lignes.value.reduce((s, l) => s + (Number(l.poids) || 0), 0));
const juste = computed(() => Math.abs(total.value - 100) < 0.01 && lignes.value.every((l) => (Number(l.poids) || 0) >= 0));

async function lire() {
  lecture.value = true; erreur.value = ''; perimee.value = false;
  try {
    const lu = await getModuleWeights(props.module.id);
    version = lu.modified;
    sansPoids.value = lu.weights.length === 0;
    // Toujours dans le même ordre : le serveur rend les lignes sans ordre, et compare l'ordre quand les poids sont figés.
    const trois = EPREUVES.flatMap(([type]) => { const la = lu.weights.filter((w) => w.type === type); return la.length ? la : [{ type, poids: null }]; });
    lignes.value = [...trois, ...lu.weights.filter((w) => !EPREUVES.some(([t]) => t === w.type))].map((l) => ({ ...l, label: enFrancais(l.type) }));
  } catch (e) { lignes.value = []; erreur.value = e.message || 'Les poids n’ont pas pu être lus.'; }
  finally { lecture.value = false; }
}

async function enregistrer() {
  if (!juste.value || busy.value) return;
  busy.value = true; erreur.value = ''; perimee.value = false;
  const poses = lignes.value.filter((l) => Number(l.poids) > 0);
  try {
    const out = await updateModule({ course: props.module.id, modified: version,
      values: { custom_evaluation_modalities: poses.map((l) => ({ evaluation_type: l.type, weight_percent: Number(l.poids) })) } });
    emit('pose', { id: props.module.id, modified: out?.modified, texte: 'Module ' + props.module.label + ' — '
      + poses.map((l) => l.label + ' : ' + nombre(Number(l.poids)) + ' %').join(' · ') + '.' });
  } catch (e) { erreur.value = e.message || 'Enregistrement refusé.'; perimee.value = versionPerimee(e); }
  finally { busy.value = false; }
}

lire();
</script>

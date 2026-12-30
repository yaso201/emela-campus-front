<template>
  <!-- S1 — MANDAT-39, lot 8 : fixer l'échéance de saisie d'un module, composante par composante. Une case sans date n'est
       pas « sans échéance » : la règle s'applique, et l'écran la dit. -->
  <div>
    <StateBanner v-if="fait" variant="success" lead="Échéance enregistrée." :text="fait" />
    <CharpenteForm v-if="cible" name="echeance" :title="'Échéance — ' + COMPOSANTES[cible.component]" :subtitle="cible.titre + '. La date vaut pour tous les groupes du module.'"
                   :fields="champs" modification confirm-label="Enregistrer" refusal-lead="Échéance refusée." :error="formError" :busy="busy"
                   @saisie="formError = ''" @cancel="cible = null" @submit="fixer" />
    <div class="mb-3 flex flex-wrap items-end gap-4">
      <label class="text-body-sm font-semibold text-ln-gray-900">Module ou filière
        <input v-model="texte" type="search" autocomplete="off" :disabled="busy"
               class="mt-1 block h-9 w-[280px] rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm font-normal text-ln-gray-900 outline-none focus:border-ln-blue-600" @input="programmer" />
      </label>
      <p v-if="lues" class="max-w-xl text-caption leading-relaxed text-ln-gray-600">{{ regle(lues.default_days) }}</p>
    </div>
    <p class="mb-2 text-caption text-ln-gray-600" role="status">{{ lues?.truncated ? 'Les ' + lues.items.length + ' premiers modules seulement : cherchez un module ou une filière pour voir les autres.' : '' }}</p>

    <BlockState v-if="!lues" :state="['denied', 'ready'].includes(liste.state.value) ? 'loading' : liste.state.value"
                :title="liste.state.value === 'error' ? 'Les échéances ne se lisent pas' : texte.trim() ? 'Aucun module ne porte ce nom' : 'Aucun module cette année'"
                :message="liste.state.value === 'error' ? (liste.error.value?.message || 'La lecture a échoué.') : ''" :rows="6" :row-height="44" @retry="relire" />
    <div v-else class="overflow-x-auto rounded-md-ln border border-ln-gray-200">
      <table class="w-full border-collapse text-body-sm">
        <thead>
          <tr>
            <th :class="headTh" class="!text-left">Module</th>
            <th v-for="c in Object.keys(COMPOSANTES)" :key="c" :class="headTh" class="!text-left">{{ COMPOSANTES[c] }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in lues.items" :key="m.course" class="align-top">
            <td :class="bodyTd" class="!py-2 !whitespace-normal !text-left">
              <b class="font-semibold text-ln-gray-900">{{ (m.module_code || m.course) + ' — ' + m.course_name }}</b>
              <span class="block text-caption text-ln-gray-600">{{ m.program }} · {{ m.academic_term }}</span>
            </td>
            <td v-for="c in m.components" :key="c.component" :class="bodyTd" class="!py-2 !text-left">
              <component :is="peut ? 'button' : 'span'" :type="peut ? 'button' : undefined" :disabled="peut ? busy : undefined"
                         :class="peut ? 'font-semibold text-ln-blue-600 disabled:text-ln-gray-400' : 'text-ln-gray-900'"
                         :aria-label="COMPOSANTES[c.component] + ', ' + m.course_name + ' : ' + (c.deadline ? jour(c.deadline) + ', modifier' : 'aucune date, fixer')"
                         @click="peut && ouvrir(m, c)">{{ c.deadline ? jour(c.deadline) : peut ? 'Fixer…' : 'Règle' }}</component>
              <span class="block text-caption" :class="c.deadline && c.deadline < ceJour ? 'font-semibold text-ln-error' : 'text-ln-gray-500'">{{ sous(c) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { StateBanner, headTh, bodyTd } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { useResource, memeContexte } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { listModuleDeadlines, setModuleDeadline } from '../../api/grades.js';
import { alerteDate, aujourdhui, COMPOSANTES, jour, regle } from './demande.js';
import { num } from './moyennes.js';

const { can } = useSession();
const { params } = useAcademicContext();
const peut = computed(() => can('control:grades'));
const liste = useResource(listModuleDeadlines);
const texte = ref('');
const ceJour = aujourdhui();

const lues = computed(() => (liste.state.value === 'ready' && memeContexte(liste.dataParams.value, { academic_year: params.value.academic_year })
  ? liste.data.value : null));
const sous = (c) => [c.weight_percent ? num(c.weight_percent) + ' % de la note' : '', c.deadline && c.deadline < ceJour ? 'date passée' : ''].filter(Boolean).join(' · ');

const cible = ref(null);
const formError = ref('');
const fait = ref('');
const { busy, jouer } = useActe();
const champs = computed(() => [{ key: 'deadline', label: 'Dernier jour de saisie', type: 'date', initial: cible.value.deadline || '',
  hint: 'Laissez vide pour revenir à la règle. Un brouillon déjà commencé garde l’ancienne date jusqu’à son prochain enregistrement.',
  live: (f) => { const t = alerteDate(f.deadline, ceJour); return t ? { text: t + ' Un brouillon déjà commencé garde l’ancienne date jusqu’à son prochain enregistrement.' } : null; } }]);
function ouvrir(m, c) {
  fait.value = ''; formError.value = '';
  cible.value = { course: m.course, titre: (m.module_code || m.course) + ' — ' + m.course_name, component: c.component, deadline: c.deadline };
}

let minuteur = null;
const relire = () => (params.value.academic_year ? liste.load({ academic_year: params.value.academic_year, query: texte.value.trim() }) : undefined);
function programmer() { clearTimeout(minuteur); minuteur = setTimeout(relire, 250); }
onBeforeUnmount(() => clearTimeout(minuteur));

async function fixer({ deadline }) {
  const v = cible.value;
  if ((deadline || null) === (v.deadline || null)) { formError.value = 'Rien n’a changé.'; return; }
  formError.value = '';
  try {
    await jouer(async () => {
      await setModuleDeadline({ course: v.course, evaluation_component: v.component, deadline_date: deadline || null });
      cible.value = null;
    }, async () => {
      await relire();
      const lue = lues.value?.items.find((m) => m.course === v.course)?.components.find((c) => c.component === v.component);
      fait.value = v.titre + ', ' + COMPOSANTES[v.component].toLowerCase() + ' : '
        + (!lue ? 'la liste n’a pas pu être relue.' : lue.deadline ? 'dernier jour de saisie le ' + jour(lue.deadline) + '.' : 'plus de date fixée, la règle s’applique.');
    });
  } catch (e) { formError.value = e.message || 'Rien n’a été enregistré.'; }
}

onMounted(relire);
watch(() => params.value.academic_year, () => { cible.value = null; fait.value = ''; texte.value = ''; relire(); });
</script>

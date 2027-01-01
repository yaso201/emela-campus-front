<template>
  <!-- Ouvrir une délibération (M3 g6, arbitrage 2) : create → start, depuis l'écran. S2 — MANDAT-41, lot 5 (DEC-392) : le jury est celui du
       règlement (Art. 31.3) ; chaque siège propose les personnes qui peuvent l'occuper, le président est celui de son siège. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <div class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
         role="dialog" aria-modal="true" aria-label="Ouvrir une délibération">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">Ouvrir une délibération</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
          Année <b class="font-semibold">{{ yearLabel }}</b> · <b class="font-semibold">{{ termLabel || 'semestre à choisir' }}</b>.
          Le jury se compose ici, siège par siège.
        </p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label for="dop-program" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Filière <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <select id="dop-program" v-model="form.program" @change="changerDeFiliere"
                    class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>—</option>
              <option v-for="p in options.programs" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
          <div>
            <label for="dop-level" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Niveau <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <select id="dop-level" v-model="form.academic_level"
                    class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>{{ options.levels.length ? '—' : 'Choisir la filière d’abord' }}</option>
              <option v-for="l in options.levels" :key="l.id" :value="l.id">{{ l.label }}</option>
            </select>
          </div>
        </div>
        <div>
          <div>
            <label for="dop-date" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              Date de délibération <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <input id="dop-date" v-model="form.deliberation_date" type="date"
                   class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
          </div>
        </div>

        <SiegesDuJury v-model:rangs="form.rangs" kind="deliberation" :program="form.program" id="ouvrir" @manque="manque = $event" />
        <StateBanner v-if="error" variant="error" lead="L'ouverture a échoué." :text="error" />
      </div>
      <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <p class="mr-auto text-caption text-ln-gray-500">{{ (form.program && manque) || 'Crée le jury, puis démarre la délibération.' }}</p>
        <button type="button" class="ln-btn-secondary" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!complete || busy" @click="submit">
          Ouvrir et démarrer
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import SiegesDuJury from '../../components/jury/SiegesDuJury.vue';

const props = defineProps({
  // { programs: [noms], levels: [{id,label}] } — lus (structureOptions + arbre de la filière choisie).
  options: { type: Object, default: () => ({ programs: [], levels: [] }) },
  yearLabel: { type: String, default: '' },
  termLabel: { type: String, default: '' },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit', 'program']);

const form = reactive({ program: '', academic_level: '', deliberation_date: '', rangs: [] });
const manque = ref('');
const complete = computed(() => !!form.program && !!form.academic_level && !!form.deliberation_date && form.rangs.length > 0 && !manque.value);

/** Le niveau appartient à sa filière : il se rechoisit avec elle. */
function changerDeFiliere() { form.academic_level = ''; emit('program', form.program); }

function submit() {
  emit('submit', {
    program: form.program,
    academic_level: form.academic_level,
    deliberation_date: form.deliberation_date,
    president: form.rangs.find((r) => r.seat === 'Président')?.user || '',
    members: form.rangs.map((r) => ({ member_role: r.seat, user: r.user })),
  });
}
</script>

<template>
  <!-- S1 — MANDAT-39, A-2 : créer un compte, ou poser un profil à un compte qui n'en a plus (`compte` donné).
       Aucun champ de mot de passe : la personne reçoit l'invitation du cadre. Ce que le profil ouvre et les
       avertissements sont RÉDIGÉS AU SERVEUR ; l'accusé est une donnée transmise à l'acte (patron de GrantPanel). -->
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
    <form class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
          role="dialog" aria-modal="true" :aria-label="titre" novalidate @submit.prevent="envoyer">
      <header class="border-b border-ln-gray-200 p-5">
        <h3 class="text-[17px] font-semibold text-ln-gray-900">{{ titre }}</h3>
        <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
          {{ compte ? 'Un compte porte un seul profil.' : 'La personne recevra un courriel pour choisir son mot de passe.' }}
        </p>
      </header>
      <div class="flex flex-col gap-4 p-5">
        <template v-if="!compte">
          <div v-for="c in CHAMPS" :key="c.key">
            <label :for="'cp-' + c.key" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
              {{ c.label }} <span class="font-bold text-ln-error">obligatoire</span>
            </label>
            <input :id="'cp-' + c.key" v-model="form[c.key]" :type="c.type" autocomplete="off"
                   class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600" />
          </div>
        </template>
        <div>
          <label for="cp-profil" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Profil <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <select id="cp-profil" v-model="form.profile"
                  class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
            <option value="" disabled>Choisir un profil…</option>
            <option v-for="p in options.profiles" :key="p.profile" :value="p.profile">{{ p.profile }}</option>
          </select>
          <p v-for="(o, i) in (profil ? profil.opens : [])" :key="i" class="mt-2 text-caption leading-relaxed text-ln-gray-600">{{ o }}</p>
        </div>
        <fieldset v-if="profil && profil.by_program">
          <legend class="text-body-sm font-semibold text-ln-gray-900">Filières suivies</legend>
          <p v-if="!options.programs.length" class="mt-1 text-caption text-ln-gray-500">Aucune filière n’est créée.</p>
          <div class="mt-2 max-h-40 overflow-auto">
            <label v-for="p in options.programs" :key="p.name" class="flex min-h-[32px] items-center gap-2 text-body-sm text-ln-gray-900">
              <input v-model="form.programs" type="checkbox" :value="p.name" class="h-4 w-4 accent-ln-blue-800" /> {{ p.program_name || p.name }}
            </label>
          </div>
        </fieldset>
        <div v-if="warnings.length" class="rounded-md-ln border border-ln-warning bg-ln-warning-bg p-4">
          <p class="text-body-sm font-semibold text-[var(--ln-warning-ink)]">À lire et à cocher avant d’enregistrer</p>
          <label v-for="w in warnings" :key="w.code" class="mt-3 flex cursor-pointer items-start gap-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <input v-model="coches" type="checkbox" :value="w.code" class="mt-0.5 h-4 w-4 accent-ln-warning" />
            <span>{{ w.message }}</span>
          </label>
        </div>
        <StateBanner v-if="error" variant="error" :lead="compte ? 'Profil refusé.' : 'Création refusée.'" :text="error" />
      </div>
      <footer class="flex items-center justify-end gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
        <button type="button" class="ln-btn-secondary" :disabled="busy" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="ln-btn-primary" :disabled="!complet || busy">{{ compte ? 'Appliquer le profil' : 'Créer et inviter' }}</button>
      </footer>
    </form>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { StateBanner } from '../../components/index.js';
import { accuses, avertissements } from './compte.js';

const props = defineProps({
  options: { type: Object, required: true }, // { profiles, programs } de `get_staff_options`
  compte: { type: Object, default: null },
  error: { type: String, default: '' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['cancel', 'submit']);

const CHAMPS = [
  { key: 'first_name', label: 'Prénom', type: 'text' },
  { key: 'last_name', label: 'Nom', type: 'text' },
  { key: 'email', label: 'Adresse électronique', type: 'email' },
];
const form = reactive({ first_name: '', last_name: '', email: '', profile: '', programs: [...(props.compte?.programs || [])] });
const coches = ref([]);
const titre = computed(() => (props.compte ? 'Appliquer un profil — ' + props.compte.full_name : 'Créer un compte du personnel'));
const profil = computed(() => props.options.profiles.find((p) => p.profile === form.profile) || null);
const warnings = computed(() => avertissements(profil.value, form.programs));
const complet = computed(() => !!profil.value && accuses(warnings.value, coches.value) !== null
  && (!!props.compte || CHAMPS.every((c) => form[c.key].trim() !== '')));

function envoyer() {
  if (!complet.value || props.busy) return;
  emit('submit', {
    ...(props.compte ? { user: props.compte.user } : { first_name: form.first_name.trim(), last_name: form.last_name.trim(), email: form.email.trim() }),
    profile: form.profile,
    // Les filières ne valent que pour un profil qui s'y cloisonne.
    programs: profil.value.by_program ? [...form.programs] : [],
    acknowledged_warnings: accuses(warnings.value, coches.value),
  });
}
</script>

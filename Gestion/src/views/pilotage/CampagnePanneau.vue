<template>
  <ObjectPanel :title="fiche?.course_name || 'Campagne'" :subtitle="fiche ? sousTitre(fiche) : ''" :state="state" state-title="La campagne ne se lit pas" :state-message="message" @retry="emit('retry')">
    <template #header-right><StatusPill v-if="fiche" :status="pastille(fiche.status)" :label="fiche.status" /></template>

    <template v-if="fiche">
      <dl class="grid grid-cols-1 gap-x-6 gap-y-3 text-body-sm sm:grid-cols-2">
        <div v-for="l in repere" :key="l.label"><dt class="text-caption text-ln-gray-600">{{ l.label }}</dt><dd class="text-ln-gray-900">{{ l.texte }}</dd></div>
      </dl>
      <StateBanner v-if="fait" class="mt-4" variant="success" lead="Fait." :text="fait" />
      <StateBanner v-else-if="datesPassees(fiche)" class="mt-4" variant="warning" lead="Ses dates sont passées." :text="troptard(fiche)" />
      <StateBanner v-if="erreur && !acte" class="mt-4" variant="error" lead="Rien n’a changé." :text="erreur" />

      <form v-if="acte" ref="saisie" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="envoyer">
        <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ acte.titre }}</h4>
        <p class="mt-1 text-body-sm text-ln-gray-700">{{ acte.effet }}</p>
        <template v-if="acte.date">
          <label for="campagne-fin" class="mt-3 block text-caption font-semibold text-ln-gray-700">Dernier jour pour répondre</label>
          <input id="campagne-fin" v-model="acte.fin" type="date" required :min="aujourdhui" :disabled="busy" :class="CHAMP" class="max-w-[220px]" />
        </template>
        <template v-if="acte.motif">
          <label for="campagne-motif" class="mt-3 block text-caption font-semibold text-ln-gray-700">Motif de la dispense</label>
          <input id="campagne-motif" v-model="acte.raison" type="text" required minlength="5" maxlength="140" :disabled="busy" :class="CHAMP" />
        </template>
        <StateBanner v-if="erreur" class="mt-3" variant="error" lead="Refusé." :text="erreur" />
        <div class="mt-3 flex flex-wrap justify-end gap-2">
          <button type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy" @click="fermer">Annuler</button>
          <button type="submit" class="min-h-[44px]" :class="acte.danger ? 'ln-btn-danger' : 'ln-btn-primary'" :disabled="busy">{{ busy ? 'Envoi…' : acte.bouton }}</button>
        </div>
      </form>

      <section v-if="fiche.results" class="mt-6">
        <h4 class="text-[15px] font-semibold text-ln-gray-900">Résultats</h4>
        <p v-if="!fiche.results.questions.length" class="mt-1 text-body-sm text-ln-gray-600">{{ pourquoiRien[fiche.results.state] }}</p>
        <ul v-else class="mt-2 divide-y divide-ln-gray-100">
          <li v-for="q in questions" :key="q.text" class="py-3">
            <div class="flex items-baseline gap-4 text-body-sm"><p class="flex-1 text-ln-gray-900">{{ q.text }}</p><b v-if="q.dit" class="tabular whitespace-nowrap font-semibold text-ln-gray-900">{{ q.dit }}</b></div>
            <span v-if="q.scale" class="mt-2 block h-2 rounded-r-[4px] bg-ln-gray-100" aria-hidden="true"><span class="block h-2 rounded-r-[4px] bg-ln-blue-700" :style="{ width: q.part + '%' }"></span></span>
            <dl v-else class="mt-2 grid max-w-[560px] grid-cols-[minmax(96px,200px)_1fr_auto] items-center gap-x-3 gap-y-1.5 text-body-sm">
              <template v-for="d in q.choix" :key="d.label">
                <dt class="truncate text-ln-gray-700" :title="d.label">{{ d.label }}</dt>
                <dd class="h-2 rounded-r-[4px] bg-ln-gray-100" aria-hidden="true"><span class="block h-2 rounded-r-[4px] bg-ln-blue-700" :style="{ width: d.part + '%' }"></span></dd>
                <dd class="tabular text-right text-ln-gray-900">{{ d.count }}</dd>
              </template>
            </dl>
          </li>
        </ul>
      </section>

      <section v-if="fiche.comments" class="mt-6">
        <h4 class="text-[15px] font-semibold text-ln-gray-900">Commentaires</h4>
        <template v-if="fiche.comments.state === 'review'">
          <p v-if="!fiche.comments.can_publish" class="mt-1 text-body-sm text-ln-gray-600">{{ fiche.comments.waiting > 1 ? fiche.comments.waiting + ' commentaires attendent' : 'Un commentaire attend' }} la relecture du responsable qualité.</p>
          <form v-else @submit.prevent="publier">
            <p class="mt-1 text-body-sm text-ln-gray-600">Décochez ceux qui nomment quelqu’un ou le blessent : ils seront supprimés, et les autres publiés.</p>
            <ul class="mt-2 divide-y divide-ln-gray-100">
              <li v-for="(c, i) in fiche.comments.items" :key="c.name">
                <p v-if="c.question !== fiche.comments.items[i - 1]?.question" class="pt-3 text-body-sm font-semibold text-ln-gray-700">{{ c.question }}</p>
                <label class="flex min-h-[44px] items-start gap-3 py-2.5 text-body-sm text-ln-gray-900"><input v-model="gardes" type="checkbox" class="mt-1 h-4 w-4" :value="c.name" :disabled="busy" />
                  <span>{{ c.text }}</span></label>
              </li>
            </ul>
            <StateBanner v-if="erreurRelecture" class="mt-3" variant="error" lead="Refusé." :text="erreurRelecture" />
            <button type="submit" class="ln-btn-primary mt-3 min-h-[44px]" :disabled="busy">{{ busy ? 'Envoi…' : libelleRelecture(fiche.comments.items.length, gardes.length) }}</button>
          </form>
        </template>
        <p v-else-if="!fiche.comments.items.length" class="mt-1 text-body-sm text-ln-gray-600">{{ sansCommentaire[fiche.comments.state] }}</p>
        <ul v-else class="mt-2 divide-y divide-ln-gray-100">
          <li v-for="(c, i) in fiche.comments.items" :key="c.name" class="py-2.5 text-body-sm text-ln-gray-900"><span v-if="c.question !== fiche.comments.items[i - 1]?.question" class="block pb-1.5 font-semibold text-ln-gray-700">{{ c.question }}</span>{{ c.text }}</li>
        </ul>
      </section>

      <section v-if="fiche.students" class="mt-6">
        <h4 class="text-[15px] font-semibold text-ln-gray-900">Étudiants</h4>
        <p class="mt-1 text-body-sm text-ln-gray-600">{{ fiche.students.length ? suivi(fiche.students) : 'Aucun étudiant actif dans ce groupe.' }}</p>
        <ul v-if="etudiants.length" class="mt-2 divide-y divide-ln-gray-100">
          <li v-for="e in etudiants" :key="e.student" class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-body-sm">
            <div class="min-w-[200px] flex-1"><b class="font-semibold text-ln-gray-900">{{ e.student_name }}</b><span class="block text-caption text-ln-gray-600">{{ e.student }}</span></div>
            <div class="min-w-[170px] text-ln-gray-700">{{ reponse(e) }}<span v-if="e.exemption !== null" class="block text-caption text-ln-gray-600">Dispense : {{ e.exemption || 'sans motif' }}</span></div>
            <StatusPill v-if="e.is_blocked" status="suspendue" label="Bloqué" />
            <button v-if="fiche.can_exempt && (e.exemption !== null || e.response !== 'Soumise')" type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy"
                    :aria-label="(e.exemption !== null ? 'Retirer la dispense de ' : 'Dispenser ') + e.student_name" @click="dispenser(e)">{{ e.exemption !== null ? 'Retirer la dispense…' : 'Dispenser…' }}</button>
            <button v-if="canSync && fiche.status === 'Ouverte'" type="button" class="ln-btn-secondary min-h-[44px]" :disabled="busy" :aria-label="'Resynchroniser ' + e.student_name" @click="resynchroniser(e)">Resynchroniser</button>
          </li>
        </ul>
      </section>
    </template>
    <template #actions><ActionBar v-if="fiche && !acte" :actions="boutons" @act="choisir" /></template>
  </ObjectPanel>
</template>

<script setup>
/** S2 — MANDAT-41, lot 10 (D23) — une campagne ouverte. Ce que le lecteur n'a pas à lire n'arrive pas du serveur : la section n'existe pas. */
import { computed, nextTick, ref, watch } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, StatusPill } from '../../components/index.js';
import { useActe } from '../../composables/useActe.js';
import { publishComments, removeExemption, setCampaignStatus, setCommentReview, setExemption, syncStudentToEval } from '../../api/pilotage.js';
import { datesPassees, definitif, effet, troptard, jour, libelleRelecture, parUrgence, pastille, pourquoiRien, question, reponse, sansCommentaire, SANS_REPONSE, sousTitre, suivi, TYPES } from './campagnes.js';

const props = defineProps({
  fiche: { type: Object, default: null },
  state: { type: String, default: 'loading' },
  message: { type: String, default: '' },
  canSync: { type: Boolean, default: false },
});
const emit = defineEmits(['retry', 'relue']);
const CHAMP = 'mt-1 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900';
const { busy, jouer } = useActe();
const acte = ref(null);
const erreur = ref('');
const erreurRelecture = ref('');
const fait = ref('');
const gardes = ref([]);
const saisie = ref(null);
const aujourdhui = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const questions = computed(() => (props.fiche?.results?.questions || []).map(question));
const etudiants = computed(() => parUrgence(props.fiche?.students));
const repere = computed(() => {
  const c = props.fiche;
  return [{ label: 'Réponses', texte: 'du ' + jour(c.start_date) + ' au ' + jour(c.end_date) }, { label: 'Moment', texte: TYPES[c.campaign_type] || c.campaign_type },
    { label: 'Enseignant', texte: c.instructor_name || 'Toute l’équipe du module' }, { label: 'Questionnaire', texte: c.questionnaire_name || '—' },
    { label: 'Sans réponse', texte: SANS_REPONSE[c.blocking_mode] || c.blocking_mode },
    { label: 'Commentaires', texte: c.review_comments ? 'Relus avant publication' : 'Publiés à la clôture, sans relecture' }];
});
const boutons = computed(() => {
  const c = props.fiche;
  return [
    ...(c.can_choose_review ? [{ key: 'relecture', label: c.review_comments ? 'Publier les commentaires sans relecture…' : 'Relire les commentaires avant publication…', kind: 'secondary' }] : []),
    ...[...c.acts].reverse().map((a) => ({ key: a.status, label: a.label + '…', kind: a.status === 'Annulée' ? 'danger' : a.status === 'Ouverte' || a.status === 'Close' ? 'primary' : 'secondary' })),
  ];
});
watch(() => props.fiche?.comments, (c) => { gardes.value = c?.state === 'review' ? c.items.map((x) => x.name) : []; }, { immediate: true });

async function poser(a) {
  fait.value = ''; erreur.value = ''; acte.value = a;
  await nextTick();
  saisie.value?.scrollIntoView?.({ block: 'nearest' });
  saisie.value?.querySelector?.('input, button[type=submit]')?.focus?.();
}
function choisir(cle) {
  const c = props.fiche;
  if (cle === 'relecture') {
    const relire = !c.review_comments;
    return poser({ titre: 'Commentaires', bouton: relire ? 'Relire avant publication' : 'Publier sans relecture', dit: relire ? 'Les commentaires attendront votre relecture.' : 'Les commentaires se publieront à la clôture.',
      effet: relire ? 'À la clôture, les commentaires attendront que vous les relisiez.' : 'À la clôture, les commentaires se publieront seuls, une fois les noms retirés.',
      jouer: () => setCommentReview({ name: c.name, review: relire ? 1 : 0, modified: c.modified }) });
  }
  const a = c.acts.find((x) => x.status === cle);
  return poser({ titre: a.label + ' la campagne', bouton: a.label, effet: effet(cle, c), danger: cle === 'Annulée', dit: 'La campagne est « ' + cle + ' »' + (definitif(cle) ? ', définitivement.' : '.'),
    date: cle === 'Ouverte', fin: cle === 'Ouverte' && c.end_date >= aujourdhui ? c.end_date : '',
    jouer: (x) => setCampaignStatus({ name: c.name, status: cle, end_date: cle === 'Ouverte' ? x.fin : undefined, modified: c.modified }) });
}
function dispenser(e) {
  const c = props.fiche;
  if (e.exemption !== null) {
    return poser({ titre: e.student_name, bouton: 'Retirer la dispense', effet: 'Sa réponse est de nouveau attendue' + (c.status === 'Ouverte' && c.blocking_mode === 'Strict' ? ' : son espace se bloque jusque-là.' : '.'),
      dit: 'La dispense de ' + e.student_name + ' est retirée.', jouer: () => removeExemption({ name: c.name, student: e.student, modified: c.modified }) });
  }
  return poser({ titre: 'Dispenser ' + e.student_name, bouton: 'Dispenser', effet: 'La campagne ne bloquera plus son espace. Le motif et votre nom restent à la campagne.', motif: true, raison: '',
    dit: 'La dispense de ' + e.student_name + ' est gardée.', jouer: (x) => setExemption({ name: c.name, student: e.student, reason: x.raison.trim(), modified: c.modified }) });
}
function fermer() { acte.value = null; erreur.value = ''; }
async function envoyer() {
  const a = acte.value;
  erreur.value = '';
  try {
    await jouer(() => a.jouer(a), (rendu) => { acte.value = null; fait.value = a.dit; emit('relue', rendu); });
  } catch (e) { erreur.value = e.message || 'Rien n’a changé.'; }
}
async function publier() {
  erreurRelecture.value = ''; fait.value = '';
  const { items } = props.fiche.comments;
  const ecartes = items.map((c) => c.name).filter((n) => !gardes.value.includes(n));
  try {
    await jouer(() => publishComments({ name: props.fiche.name, excluded: ecartes }), (rendu) => { fait.value = 'Les commentaires sont relus.'; emit('relue', rendu); });
  } catch (e) { erreurRelecture.value = e.message || 'Rien n’est publié.'; }
}
async function resynchroniser(e) {
  fait.value = ''; erreur.value = '';
  try {
    await jouer(() => syncStudentToEval({ student: e.student }), (r) => { if (r.status === 'rejected') erreur.value = 'Il manque la filière ou le niveau à la fiche de ' + e.student_name + '.'; else fait.value = 'L’espace de ' + e.student_name + ' est à jour.'; emit('retry'); });
  } catch (err) { erreur.value = err.message || 'Réessayez.'; }
}
</script>

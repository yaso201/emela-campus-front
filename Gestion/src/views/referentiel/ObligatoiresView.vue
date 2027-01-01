<template>
  <div>
    <header class="mb-4 flex flex-wrap items-end gap-3">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Étudiants · <b class="font-semibold text-ln-gray-900">Documents obligatoires</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Documents obligatoires</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">Chacun les valide avant d’entrer au portail : le règlement de l’année, par exemple.</p>
      </div>
      <button v-if="lu.can_create" type="button" class="ln-btn-primary ml-auto" :disabled="busy || quizOuvert" @click="rediger(null)">+ Rédiger un document</button>
    </header>

    <div ref="annonce" class="scroll-mt-24">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    </div>
    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'Lecture impossible' : 'Aucun document obligatoire'"
                :message="etat === 'error' ? lecture.error.value?.message : 'Le portail s’ouvre à tous sans rien à valider.'"
                :rows="3" :row-height="56" :skeleton-widths="[220, 160, 120]" @retry="lire" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_minmax(0,1fr)]">
      <div>
        <StateBanner v-if="retenu" variant="warning" lead="Le quiz n’est pas enregistré." text="Enregistrez-le, ou annulez, avant d’ouvrir un autre document." />
        <WorkQueue title="Documents" :items="file" :selected-id="choisi" state="ready" @select="choisir" />
      </div>

      <div ref="panneau" class="scroll-mt-24">
        <ObjectPanel v-if="doc" :title="doc.title" :subtitle="doc.name + ' · version ' + doc.version" state="ready">
          <StateBanner v-if="texte?.returned" variant="warning" :lead="'Renvoyé le ' + jour(texte.returned.on) + '.'" :text="texte.returned.reason" />
          <StateBanner v-if="quizIncomplet(doc)" variant="warning" lead="Quiz incomplet."
                       :text="'Il lui faut deux questions, il en a ' + doc.active_questions + '. ' + (doc.can_edit ? 'Écrivez-les ci-dessous.' : doc.status === 'Brouillon' ? 'La scolarité les écrit.' : 'Renvoyé au brouillon, il pourra les recevoir.') + ' D’ici là, il ne se publie pas.'" />
          <dl class="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            <div v-for="f in faits" :key="f.label">
              <dt class="text-caption text-ln-gray-500">{{ f.label }}</dt>
              <dd class="break-words text-body-sm text-ln-gray-900">{{ f.valeur }}</dd>
            </div>
          </dl>
          <h4 class="mt-5 text-[14px] font-semibold text-ln-gray-900">Texte</h4>
          <p v-if="!texte" class="mt-1 text-body-sm text-ln-gray-500">
            {{ illisible || 'Lecture…' }}
            <button v-if="illisible" type="button" class="ml-1 font-semibold text-ln-blue-600" @click="lireTexte">Réessayer</button>
          </p>
          <div v-else-if="texte.content" class="mt-1 max-h-80 overflow-auto whitespace-pre-line rounded-md-ln border border-ln-gray-200 p-4 text-body-sm text-ln-gray-900" tabindex="0">{{ enClair(texte.content) }}</div>
          <a v-if="texte?.content_url" :href="texte.content_url" target="_blank" rel="noopener noreferrer" class="mt-2 inline-block break-all text-body-sm font-semibold text-ln-blue-600">{{ texte.content_url }}</a>

          <QuizDuReglement v-if="texte && aQuiz(doc)" :key="doc.name + texte.modified" :document="doc.name" :version="texte.modified" :questions="texte.questions || []" :minimum="texte.questions_min"
                           :maximum="texte.questions_max" :modifiable="!!doc.can_edit && !geste" @garde="quizGarde" @ouvert="quizOuvert = $event; retenu = false" />

          <form v-if="geste" class="mt-5 rounded-md-ln border border-ln-blue-900 p-4" @submit.prevent="mener">
            <h4 class="text-[14px] font-semibold text-ln-gray-900">{{ geste.label }}</h4>
            <p id="obligatoire-effet" class="mt-1 text-body-sm text-ln-gray-700">{{ geste.effet }}</p>
            <template v-if="geste.motif">
              <label for="obligatoire-motif" class="mt-3 block text-caption font-semibold text-ln-gray-700">Motif — obligatoire</label>
              <textarea id="obligatoire-motif" v-model="motif" rows="3" :disabled="busy" aria-describedby="obligatoire-effet"
                        class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900" />
            </template>
            <StateBanner v-if="refus" class="mt-3" variant="error" lead="Refusé." :text="refus" />
            <div class="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="fermer">Annuler</button>
              <button type="submit" class="ln-btn-primary" :disabled="busy || (geste.motif && !motif.trim())">{{ busy ? 'Envoi…' : geste.label }}</button>
            </div>
          </form>
          <template #actions><ActionBar v-if="!geste && !quizOuvert && boutons.length" :actions="boutons" @act="agir" /></template>
        </ObjectPanel>
      </div>
    </div>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" name="obligatoire" :title="fenetre.titre" :subtitle="fenetre.sous" :fields="fenetre.champs"
                   footnote="Le Director le relit avant sa publication." :modification="!!fenetre.name" :confirm-label="fenetre.name ? 'Enregistrer' : 'Créer le brouillon'"
                   :refusal-lead="fenetre.name ? 'Modification refusée.' : 'Création refusée.'" :error="erreur" :busy="busy" @cancel="fenetre = null" @submit="enregistrer" />
  </div>
</template>

<script setup>
/** S1 — MANDAT-40, lot 35 (T2-03) — les documents obligatoires, du brouillon à l'archive. Les actes offerts sont ceux que le serveur rend. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, WorkQueue } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
// S2 — MANDAT-41, lot 6 (Q-40-15).
import QuizDuReglement from './QuizDuReglement.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { getMandatoryDocument, listMandatoryDocuments, moveMandatoryDocument, saveMandatoryDocument } from '../../api/referentiel.js';
import { listPrograms } from '../../api/structure.js';
import { ATTENTE, POPULATIONS, TONS, VALIDATIONS, aQuiz, acte, enClair, estRiche, lecteurs, quizIncomplet, versHtml, versTexte } from './obligatoires.js';

const { years, year } = useAcademicContext();
const lecture = useResource(listMandatoryDocuments, { isEmpty: (d) => !d?.documents?.length });
const { busy, jouer } = useActe();
const etat = computed(() => (lecture.state.value === 'denied' ? 'loading' : lecture.state.value));
const lu = computed(() => lecture.data.value || { can_create: false, documents: [] });
const choisi = ref(null);
const texte = ref(null);
const illisible = ref('');
const vers = ref('');
const motif = ref('');
const refus = ref('');
const fait = ref('');
const fenetre = ref(null);
const erreur = ref('');
const annonce = ref(null);
const panneau = ref(null);
// S2 — MANDAT-41, lot 6 : un quiz en cours d'écriture ne se perd pas d'un clic sur un autre document, ni par un acte sur celui-ci.
const quizOuvert = ref(false);
const retenu = ref(false);

const jour = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '');
const anneeDite = (id) => years.value.find((y) => y.id === id)?.label || id;
const doc = computed(() => lu.value.documents.find((d) => d.name === choisi.value) || null);
const file = computed(() => lu.value.documents.map((d) => ({ id: d.name, title: d.title, subtitle: anneeDite(d.academic_year) + ' · version ' + d.version,
  status: TONS[d.status], statusLabel: d.status, due: d.status === 'Publié' ? 'validé par ' + d.validations : '' })));
const faits = computed(() => [['État', doc.value.status + ' — ' + ATTENTE[doc.value.status]], ['Lecteurs', lecteurs(doc.value)],
  ['Validation', VALIDATIONS.find((v) => v.value === doc.value.validation_type)?.label], ['Année', anneeDite(doc.value.academic_year)],
  ['Publié le', ['Publié', 'Archivé'].includes(doc.value.status) && jour(doc.value.publication_date)], ['Validations', String(doc.value.validations)],
].filter(([, v]) => v).map(([label, valeur]) => ({ label, valeur })));
const geste = computed(() => (vers.value && doc.value ? acte(vers.value, doc.value, lu.value.documents) : null));
const boutons = computed(() => [
  ...(doc.value?.can_edit ? [{ key: 'modifier', label: 'Modifier…', kind: 'secondary', disabled: !texte.value }] : []),
  // « Renvoyer » (vers le brouillon) reste second : l'acte attendu d'abord.
  ...[...(doc.value?.acts || [])].sort((a, b) => (a === 'Brouillon') - (b === 'Brouillon')).map((v) => ({ key: v, label: acte(v, doc.value, []).label + '…',
    kind: v === 'Brouillon' || v === 'Archivé' ? 'secondary' : 'primary', disabled: v === 'Publié' && quizIncomplet(doc.value) })),
]);

async function lire() {
  await lecture.load();
  if (!doc.value) choisi.value = lu.value.documents[0]?.name || null;
  await lireTexte();
}
async function lireTexte() {
  const nom = choisi.value;
  texte.value = null; illisible.value = '';
  if (!nom) return;
  try {
    const t = await getMandatoryDocument({ name: nom });
    if (choisi.value === nom) texte.value = t;
  } catch (e) { if (choisi.value === nom) illisible.value = e.message || 'Le texte ne se lit pas.'; }
}
function fermer() { vers.value = ''; motif.value = ''; refus.value = ''; }
async function choisir(nom) {
  if (busy.value || nom === choisi.value) return;
  if (quizOuvert.value) { retenu.value = true; return; }
  choisi.value = nom; fermer(); fait.value = '';
  await Promise.all([lireTexte(), nextTick()]);
  panneau.value?.scrollIntoView?.({ block: 'nearest' });
}
function agir(cle) {
  fait.value = '';
  if (cle === 'modifier') return rediger(doc.value);
  motif.value = ''; refus.value = ''; vers.value = cle;
}
const montrer = async () => { await nextTick(); annonce.value?.scrollIntoView?.({ block: 'nearest' }); };
async function mener() {
  const d = doc.value;
  const statut = vers.value;
  if (geste.value.motif && !motif.value.trim()) return;
  refus.value = '';
  try {
    await jouer(async () => {
      await moveMandatoryDocument({ name: d.name, status: statut, modified: d.modified, reason: motif.value.trim() || undefined });
      fait.value = '« ' + d.title + ' » : ' + statut.toLowerCase() + '. ' + ATTENTE[statut];
      fermer();
    }, lire);
    if (fait.value) await montrer();
  } catch (e) { refus.value = e.message || 'Le document n’a pas changé.'; }
}

async function quizGarde(phrase) { fait.value = phrase; await lire(); await montrer(); }

async function rediger(d) {
  erreur.value = ''; fait.value = '';
  let filieres = [];
  try { filieres = await listPrograms({}); } catch { /* le choix « Programme spécifique » restera vide, le serveur le dira */ }
  const t = d && texte.value;
  const riche = estRiche(t?.content);
  const champ = (key, label, plus = {}) => ({ key, label, initial: d?.[key], ...plus });
  fenetre.value = { key: d?.name || 'neuf', name: d?.name, modified: d?.modified, titre: d ? 'Modifier le brouillon' : 'Rédiger un document obligatoire', sous: d?.name || '', champs: [
    ...(d ? [] : [{ key: 'code', label: 'Code', required: true, placeholder: 'REGLEMENT-2027', hint: 'Lettres majuscules, chiffres et tirets. Il ne changera plus.' }]),
    champ('title', 'Titre', { required: true }),
    champ('version', 'Version', { required: true, placeholder: 'V1' }),
    champ('academic_year', 'Année académique', { required: true, type: 'select', initial: d?.academic_year || year.value?.id, options: years.value.map((y) => ({ value: y.id, label: y.label })) }),
    champ('target_population', 'Lecteurs', { required: true, type: 'select', options: POPULATIONS }),
    champ('target_program', 'Filière, pour un programme spécifique', { type: 'select', aucun: '—', options: (f) => (f.target_population === 'Programme spécifique' ? filieres.map((p) => ({ value: p.name, label: p.program_name || p.name })) : []) }),
    champ('validation_type', 'Validation', { required: true, type: 'select', options: VALIDATIONS, live: (f) => (/Quiz/.test(f.validation_type) ? { text: 'Vous écrirez les questions une fois le brouillon créé : deux au moins.' } : null) }),
    { key: 'content', label: 'Texte', type: 'textarea', initial: riche ? t.content : versTexte(t?.content), hint: riche ? 'Ce texte a été mis en forme au Desk : gardez ses balises.' : 'Une ligne vide sépare deux paragraphes.' },
    { key: 'content_url', label: 'Lien vers le document', initial: t?.content_url, placeholder: 'https://', hint: 'Montré aux lecteurs seulement si le texte est vide.' },
  ] };
}
async function enregistrer(values) {
  const f = fenetre.value;
  erreur.value = '';
  try {
    await jouer(async () => {
      const out = await saveMandatoryDocument({ name: f.name, modified: f.modified, values: 'content' in values ? { ...values, content: versHtml(values.content) } : values });
      choisi.value = out.name; fenetre.value = null;
      fait.value = 'Le brouillon « ' + (values.title || out.name) + ' » est gardé. Proposez-le au Director quand il est prêt.';
    }, lire);
    if (fait.value) await montrer();
  } catch (e) { erreur.value = e.message || 'Le brouillon n’est pas gardé.'; }
}
onMounted(lire);
</script>

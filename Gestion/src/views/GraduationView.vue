<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Diplomation · <b class="font-semibold text-ln-gray-900">Dossiers</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Dossiers de diplomation</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <button v-if="data.can_create && !ouverture" type="button" class="ln-btn-primary" @click="ouverture = true; message = ''">Ouvrir un dossier…</button>
    </header>
    <StateBanner v-if="introuvable" variant="warning" lead="Ce dossier ne s’ouvre pas." :text="introuvable" class="mb-4" />
    <StateBanner v-if="message" variant="success" lead="Enregistré." :text="message" class="mb-4" />
    <StateBanner v-if="attendre" variant="info" lead="L’acte s’enregistre." text="Attendez sa réponse avant de changer de dossier." class="mb-4" />
    <OuvrirDossier v-if="ouverture" @fermer="ouverture = false" @cree="cree" />

    <!-- ⚠️ LA THÈSE DU DOMAINE : la machine présente, le jury tranche. Un écran qui
         afficherait « non éligible » comme un refus ferait du jury un enregistreur,
         et lui retirerait l'indulgence que le règlement lui donne. -->
    <StateBanner variant="warning" lead="L’éligibilité est présentée, jamais décidée.">
      Les conditions de l'article 45 sont <b class="font-semibold">calculées et affichées</b> ; le
      jury reste souverain. Il peut attribuer le diplôme à un dossier non éligible — c'est une
      <b class="font-semibold">indulgence motivée</b>, et le motif devient alors obligatoire. « Non
      éligible » est une pièce au dossier, pas une conclusion.
    </StateBanner>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Lecture impossible' : 'Aucun dossier de diplomation'"
                :message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun dossier n’a été instruit sur cette année. L’instruction appartient au responsable de la scolarité et au gestionnaire académique.'"
                :rows="4" :row-height="56" :skeleton-widths="[180, 240, 120]"
                @retry="reload" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <div class="flex flex-col gap-5">
        <StateBanner v-if="data.count > data.items.length" variant="warning" lead="Liste incomplète."
                     :text="'Les ' + data.items.length + ' dossiers les plus récents sont affichés, sur ' + data.count + '.'" />
        <WorkQueue title="Dossiers" :items="queueItems" :selected-id="selectedId"
                   :total="data.count" state="ready" @select="select" />
        <p v-if="horsListe" class="-mt-3 text-caption text-ln-gray-600">Le dossier ouvert n’est pas dans la liste affichée.</p>

        <!-- Le jury est une COMPOSITION (Art. 46), pas un bouton. Le quorum est
             vérifié au serveur : le recompter ici dupliquerait la règle.
             MANDAT-16 (X5) : le serveur garde un jury PAR DOSSIER, composé à
             l'ouverture et vérifié par le contrôleur ; aucune date d'ouverture
             n'est gardée. Le bloc montre le jury du dossier choisi. -->
        <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div>
              <h3 class="text-[14px] font-semibold text-ln-gray-900">Jury d'attribution</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">
                {{ dossier ? 'Du dossier ' + dossier.name : 'Choisissez un dossier' }}
              </p>
            </div>
            <span v-if="dossier" class="ml-auto">
              <StatusPill v-if="jury.opened" status="valide" label="Composition vérifiée à l'ouverture" />
              <StatusPill v-else status="a_instruire" label="Jury non ouvert" />
            </span>
          </header>
          <ul v-if="jury.members.length" class="px-4 py-3">
            <li v-for="(m, i) in jury.members" :key="i"
                class="mb-2 flex items-baseline gap-3 last:mb-0">
              <span class="w-[150px] flex-shrink-0 text-caption text-ln-gray-500">{{ m.seat }}</span>
              <span class="text-body-sm text-ln-gray-900">{{ m.person }}</span>
            </li>
          </ul>
          <p v-else-if="dossier" class="px-4 py-3 text-caption leading-relaxed text-ln-gray-500">
            Le directeur compose le jury en l'ouvrant, après la présentation de l'éligibilité.
          </p>
          <!-- S2 — MANDAT-41, lot 5 (DEC-392) : le représentant du président, et le procès-verbal de la séance. -->
          <p v-if="dossier?.representative" class="px-4 pb-3 text-caption leading-relaxed text-ln-gray-700">
            <b class="font-semibold">{{ dossier.representative.person }}</b>, {{ dossier.representative.quality }}, représente le président pour ce jury.</p>
          <p v-if="dossier?.minutes" class="px-4 pb-3 text-caption leading-relaxed text-ln-gray-700">
            Procès-verbal <b class="font-mono font-semibold">{{ dossier.minutes.document_number }}</b>{{ dossier.minutes.specimen ? ' (spécimen sans valeur)' : '' }}.
            <a :href="lienProcesVerbal(dossier.minutes.name)" target="_blank" rel="noopener" class="font-semibold text-ln-blue-600 underline">Ouvrir le PDF</a></p>
          <p v-else-if="dossier?.minutes_blocked" class="px-4 pb-3 text-caption leading-relaxed text-ln-gray-700">Procès-verbal à établir. {{ dossier.minutes_blocked }}</p>
          <p class="border-t border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
            Article 46 — le jury comprend au minimum {{ data.jury_rule }} La conformité est vérifiée
            au serveur : cet écran la lit, il ne la recompte pas.
          </p>
        </section>
      </div>

      <div>
        <ObjectPanel v-if="dossier" :title="dossier.student_name" :subtitle="panelSubtitle"
                     state="ready">
          <template #header-right>
            <StatusPill :status="dossier.pill" :label="dossier.status_label" />
          </template>

          <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
            Conditions de l'article 45 — présentées
            <span v-if="dossier.eligibility_as_of" class="font-normal normal-case tracking-normal">
              · constat du {{ fr(dossier.eligibility_as_of, true) }}
            </span>
          </h4>
          <p v-if="!dossier.presented"
             class="rounded-md-ln border border-ln-gray-200 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
            Rien n'est encore présenté pour ce dossier : l'éligibilité se calcule à la présentation, par
            l'instruction, sur les résultats du moteur.
          </p>
          <ul v-else class="overflow-hidden rounded-md-ln border border-ln-gray-200">
            <li v-for="c in dossier.conditions" :key="c.label"
                class="flex flex-wrap items-start gap-x-4 gap-y-1 border-b border-ln-gray-100 px-4 py-2.5 last:border-b-0">
              <span class="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-micro font-bold"
                    :class="c.met ? 'bg-ln-success-bg text-ln-success' : 'bg-ln-error-bg text-ln-error'"
                    aria-hidden="true">{{ c.met ? '✓' : '×' }}</span>
              <span class="min-w-[240px] flex-1">
                <b class="text-body-sm font-semibold text-ln-gray-900">{{ c.label }}</b>
                <span v-if="c.note" class="block text-caption leading-relaxed text-ln-gray-600">{{ c.note }}</span>
              </span>
              <span class="ml-auto text-body-sm" :class="c.met ? 'text-ln-gray-700' : 'text-ln-error'">
                {{ c.value }}
              </span>
            </li>
          </ul>

          <!-- ⚠️ LA MENTION EST UN DÉRIVÉ IMPOSÉ (Art. 49) : bornes exactes, aucun
               arrondi, absente sous 10,00. Elle s'affiche, elle ne se saisit
               jamais — d'où l'absence de tout champ ici. -->
          <div class="mt-5 flex flex-wrap gap-8 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div>
              <p class="text-caption text-ln-gray-500">Moyenne de la dernière année du cursus</p>
              <p class="text-h2 tabular text-ln-gray-900">{{ decimal(dossier.annual_average) }}</p>
            </div>
            <div>
              <p class="text-caption text-ln-gray-500">Mention — dérivée, jamais saisie</p>
              <p class="text-h2 text-ln-gray-900">{{ dossier.mention || (dossier.decision ? 'Aucune' : 'À la décision') }}</p>
            </div>
            <div>
              <p class="text-caption text-ln-gray-500">Constat d'éligibilité</p>
              <p class="text-h2"
                 :class="dossier.eligible == null ? 'text-ln-gray-500' : dossier.eligible ? 'text-ln-success' : 'text-ln-error'">
                {{ dossier.eligible == null ? 'Non présenté' : dossier.eligible ? 'Éligible' : 'Non éligible' }}
              </p>
            </div>
            <p class="max-w-[300px] self-center text-caption leading-relaxed text-ln-gray-500">
              Bornes exactes de l'article 49, aucun arrondi, mention absente sous 10,00. Le constat
              est <b class="font-semibold text-ln-gray-700">recalculé au moment de l'acte</b> : celui
              affiché ici n'engage pas la décision de demain.
            </p>
          </div>

          <div v-if="dossier.decision" class="mt-5 rounded-md-ln border border-ln-gray-200 px-4 py-3">
            <h4 class="text-[14px] font-semibold text-ln-gray-900">
              Décision du jury — {{ dossier.decision }}
            </h4>
            <p class="mt-1 text-caption text-ln-gray-500">
              Prononcée le {{ fr(dossier.decided_on, true) }} par {{ dossier.decided_by_name || dossier.decided_by }}.
            </p>
            <p v-if="dossier.decision_reason" class="mt-2 text-body-sm leading-relaxed text-ln-gray-700">
              {{ dossier.decision_reason }}
            </p>
            <p v-if="dossier.adjournment_deadline" class="mt-2 text-caption text-ln-gray-600">
              Complément attendu au plus tard le {{ fr(dossier.adjournment_deadline, true) }}.
            </p>
            <p v-if="dossier.felicitations" class="mt-2 rounded-sm-ln bg-ln-success-bg px-3 py-2 text-caption leading-relaxed text-ln-success">
              <b class="font-semibold">Félicitations du jury.</b> {{ dossier.felicitations_note }}
            </p>
          </div>

          <div class="mt-5 overflow-hidden rounded-md-ln border border-ln-gray-200">
            <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-2.5">
              <h4 class="text-[14px] font-semibold text-ln-gray-900">Émission</h4>
              <p class="mt-0.5 text-caption text-ln-gray-500">
                Attestation sous 15 jours, puis diplôme sous 3 mois.
              </p>
            </header>
            <ul v-if="dossier.documents.length">
              <li v-for="d in dossier.documents" :key="d.kind"
                  class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ln-gray-100 px-4 py-2.5 last:border-b-0">
                <span class="min-w-[180px] flex-1 text-body-sm font-semibold text-ln-gray-900">
                  {{ d.kind }}
                  <span class="block text-caption font-normal text-ln-gray-500">Délai : {{ d.due }}</span>
                </span>
                <span v-if="d.registry" class="text-caption text-ln-gray-700">
                  {{ d.number ? 'N°' : 'Registre' }} <b class="font-mono text-[11.5px] font-semibold text-ln-gray-900">{{ d.number || d.registry }}</b>
                  · code <b class="font-mono text-[11.5px] font-semibold text-ln-gray-900">{{ d.code }}</b>
                  <span class="block text-ln-gray-500">Émis le {{ fr(d.issued_on, true) }}{{ d.specimen ? ', en spécimen sans valeur' : '' }}</span>
                  <!-- S2 — MANDAT-41, lot 6 (Q-40-22) -->
                  <span v-if="d.revoked_on" class="block max-w-[420px] break-words font-semibold text-ln-error">Révoqué le {{ fr(d.revoked_on, true) }} : {{ d.revocation_reason }}</span>
                  <a v-if="d.document_uuid" :href="lienPdf(d.document_uuid)" target="_blank" rel="noopener" class="font-semibold text-ln-blue-600 underline">Ouvrir le PDF<span class="sr-only"> : {{ d.kind.toLowerCase() }}</span></a>
                </span>
                <span v-else class="text-caption text-ln-gray-500">Non émis</span>
              </li>
            </ul>
            <p v-else class="px-4 py-4 text-caption leading-relaxed text-ln-gray-500">
              Rien à émettre : l'émission suit une décision « Diplômé ».
            </p>
            <p class="border-t border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
              Un numéro ne se réattribue jamais : une pièce révoquée garde le sien, celle qui la remplace en prend un autre.
              <template v-if="dossier.documents.some((d) => d.registry && !d.number)">Une pièce sans PDF date d'avant sa mise en forme : son numéro au registre fait foi.</template>
            </p>
          </div>

          <RepresentantDuJury v-if="acte === 'designate_representative'" :key="dossier.name" class="mt-5" kind="graduation" :name="dossier.name" :program="dossier.program"
                              :president="president" :actuel="dossier.representative" @fermer="acte = null" @fait="fait" />
          <ActeDiplomation v-else-if="acte" :key="dossier.name + acte" :acte="acte" :dossier="dossier" :issues="data.outcomes"
                           @fermer="acte = null" @fait="fait" @occupe="enCours = $event" />

          <template #actions>
            <ActionBar :actions="actions"
                       attribution="Décision <b>souveraine</b> du jury, enregistrée par son président ou son représentant. L'instruction appartient au responsable de la scolarité."
                       :hint="hint" @act="ouvrirActe" />
            <p v-if="!actions.length && !acte" class="border-t border-ln-gray-200 px-4 py-3 text-caption text-ln-gray-500">{{ attente }}</p>
          </template>
        </ObjectPanel>

        <ObjectPanel v-else title="" state="empty"
                     state-title="Aucun dossier sélectionné"
                     state-message="Choisissez un dossier pour voir ses conditions, sa mention dérivée et son émission." />
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 10 · la diplomation — écran de référence du lot 5.
 *
 * ⚠️ QUATRE RÈGLES DU DOMAINE, ET L'ÉCRAN EST BÂTI POUR N'EN TRAHIR AUCUNE :
 *
 *   — L'ÉLIGIBILITÉ EST PRÉSENTÉE, JAMAIS DÉCIDÉE (Art. 45). Le bouton « Diplômé »
 *     reste donc offert sur un dossier NON éligible — c'est l'indulgence que le
 *     règlement donne au jury — mais le motif devient obligatoire. Retirer le
 *     bouton aurait retiré l'indulgence ;
 *   — LA MENTION EST UN DÉRIVÉ IMPOSÉ (Art. 49). Aucun champ ne la saisit : elle
 *     est calculée au simulacre, à côté de la moyenne dont elle dépend ;
 *   — L'ATTESTATION D'EXAMENS NATIONAUX EST UN INPUT TRACÉ. Elle ne se déduit
 *     d'aucune note : la condition dit qui l'a attestée et quand, ou dit qu'elle
 *     manque ;
 *   — LE CONSTAT EST RECALCULÉ AU MOMENT DE L'ACTE, et l'écran le dit : le constat
 *     affiché n'engage pas la décision du lendemain.
 *
 * S2 — MANDAT-41, lot 11 : l'attestation et le diplôme s'ouvrent en PDF, pour qui peut les lire
 * (`document_uuid`, rendu par le serveur). Une pièce émise avant garde son seul numéro.
 *
 * 🟢 MANDAT-16 (X5, D-FRONT-DIPLOMATION-LECTURE-01) : la lecture est branchée — elle
 * rend ce que le dossier garde, et l'adaptateur (`api/graduation.js`) range.
 * S1 — MANDAT-40, lot 19 : les actes sont branchés. Le serveur dit ceux du lecteur (`available_acts`).
 */
import { computed, onMounted, ref, watch } from 'vue';
import { ActionBar, ObjectPanel, StateBanner, StatusPill, WorkQueue } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource } from '../composables/useResource.js';
import { useFiche } from '../composables/useFiche.js';
import { getGraduationDossier, listGraduationDossiers } from '../api/graduation.js';
import OuvrirDossier from './diplomation/OuvrirDossier.vue';
import ActeDiplomation from './diplomation/ActeDiplomation.vue';
import RepresentantDuJury from '../components/jury/RepresentantDuJury.vue';
import { lienProcesVerbal } from '../api/jury.js';
import { lienPdf } from '../api/documents.js';
import { ACTES } from './diplomation/actes.js';

const { params } = useAcademicContext();
const res = useResource(listGraduationDossiers, { isEmpty: (d) => !d?.items?.length });
const state = res.state;
const message = ref('');
const ouverture = ref(false);
const acte = ref(null);

const data = computed(() => res.data.value || { items: [], outcomes: [] });
// S2 — MANDAT-41, lot 8 : « À traiter » mène au dossier ; il se relit seul à l'ouverture, avant qu'on ne décide.
const { choisie: selectedId, fiche: dossier, horsListe, introuvable, suivre } = useFiche(computed(() => data.value.items || []), getGraduationDossier);
const queueItems = computed(() => (data.value.items || []).map((r) => ({
  id: r.name,
  title: r.student_name,
  subtitle: r.program_label + (r.annual_average == null ? ' · non présenté'
    : ' · moyenne ' + decimal(r.annual_average) + (r.mention ? ' · ' + r.mention : '')),
  status: r.pill,
  statusLabel: r.status_label,
  done: !!r.decision,
})));

const jury = computed(() => (dossier.value && dossier.value.jury) || { opened: false, members: [] });
const president = computed(() => jury.value.members.find((m) => m.seat.startsWith('Présidence'))?.user || '');

const fr = (iso, an = false) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', an ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' })
  .replace(/^1 /, '1er ') : '—');

const subtitle = computed(() => {
  // Recette du lot 6 (MANDAT-16) : une liste vide ou illisible ne se dit pas « Chargement » (un sous-titre par état).
  if (state.value === 'empty') return 'Aucun dossier de diplomation';
  if (state.value === 'error') return 'Lecture impossible';
  if (state.value !== 'ready') return state.value === 'loading' ? 'Chargement des dossiers' : '';
  return [
    ...[['dossier instruit', 'dossiers instruits', data.value.count], ['présenté éligible', 'présentés éligibles', data.value.eligible],
      ['décidé par le jury', 'décidés par le jury', data.value.decided]].map(([un, des, n]) => n + ' ' + (n > 1 ? des : un)),
  ].join(' · ');
});

const panelSubtitle = computed(() => {
  const d = dossier.value;
  if (!d) return '';
  return [d.name, d.student, d.program_label].join(' · ');
});

function decimal(v) { return v == null ? '—' : Number(v).toFixed(2).replace('.', ','); }

// Les actes que le serveur ouvre à CE lecteur sur ce dossier ; un acte ouvert remplace la barre.
const actions = computed(() => (!dossier.value || acte.value ? [] : (dossier.value.available_acts || []).filter((k) => ACTES[k] || k === 'designate_representative')
  .map((k, i) => ({ key: k, label: (ACTES[k] ? ACTES[k].label(dossier.value) : dossier.value.representative ? 'Changer de représentant' : 'Désigner un représentant') + '…',
    // Révoquer n'est jamais l'acte attendu (S2 — MANDAT-41, lot 6).
    kind: k === 'revoke_graduation_document' ? 'secondary' : i === 0 ? 'primary' : 'secondary' }))));

/** Sans acte pour ce lecteur : qui le dossier attend. */
const ATTENTE = {
  Brouillon: 'Le responsable de la scolarité présente l’éligibilité.', 'Présenté': 'Le directeur ouvre le jury, qu’il préside.',
  'En jury': 'Le jury décide ; son président, ou son représentant, enregistre.', 'Ajourné': 'L’étudiant apporte son complément, puis le directeur rouvre le dossier.',
  'Diplômé': 'La Direction émet les documents.', 'Non-attribué': 'La décision est définitive ; le recours de l’article 53 reste ouvert.',
  'Émis': 'Les deux documents sont émis.',
};
const attente = computed(() => ((dossier.value?.documents || []).some((p) => p.revoked_on) ? 'Un document est révoqué : la Direction l’émet de nouveau.' : ATTENTE[dossier.value?.status] || ''));

const hint = computed(() => {
  const d = dossier.value;
  if (!d) return '';
  if (d.status === 'Brouillon' || d.status === 'Présenté') {
    return 'Le dossier n’est pas encore au jury : l’instruction présente l’éligibilité, puis le directeur '
      + 'ouvre le jury en le composant.';
  }
  if (d.decision === 'Non-attribué') {
    return 'Diplôme non attribué : la décision est définitive à ce niveau ; le recours de l’article 53 reste ouvert.';
  }
  if (d.decision === 'Ajourné') {   // S2 — MANDAT-41, lot 31 : rien à émettre, le dossier attend un complément
    return 'Décision ajournée : l’étudiant apporte son complément. Le directeur établit le procès-verbal de cette séance, puis rouvre le dossier '
      + 'devant le jury.';
  }
  if (d.decision) {
    return 'Décision prononcée. L’émission suit son propre calendrier : attestation sous 15 jours, '
      + 'puis diplôme sous 3 mois. Les félicitations restent un acte séparé.';
  }
  if (!d.eligible) {
    return 'Ce dossier n’est pas éligible. « Diplômé » reste offert — le jury est souverain — mais '
      + 'la décision devient une indulgence, et le motif est alors obligatoire.';
  }
  return 'Le constat est recalculé au moment de l’acte : ce qui est affiché ici n’engage pas la '
    + 'décision. « Ajourné » et « Non attribué » exigent un motif.';
});

// Audit de conception (lot 7) : le bandeau d'un dossier ne survit pas au choix d'un autre dossier.
// S2 — MANDAT-41, lot 5 : un acte parti garde son dossier jusqu'à sa réponse ; sinon elle se perdait, ou s'annonçait sur le dossier suivant.
const enCours = ref(false);
const attendre = ref(false);
function select(id) {
  attendre.value = enCours.value && id !== selectedId.value;
  if (enCours.value) return;
  selectedId.value = id; message.value = ''; acte.value = null;
}
function ouvrirActe(k) { acte.value = k; message.value = ''; }
async function fait(phrase) {
  enCours.value = true;
  acte.value = null;
  await reload();
  message.value = phrase + (state.value === 'ready' ? '' : ' L’écran, lui, n’a pas pu être relu.');
  enCours.value = attendre.value = false;
}
async function cree({ name, nom }) {
  ouverture.value = false;
  await reload();
  selectedId.value = name;
  message.value = 'Dossier ' + name + ' ouvert pour ' + nom + '.';
}

async function reload() { await res.load({ ...params.value }); await suivre(); }
onMounted(reload);
// Répétition du lot 6 (08/12) : un contexte qui arrive après le montage, ou qui change, relit les dossiers.
watch(params, () => { message.value = ''; acte.value = null; reload(); });
</script>

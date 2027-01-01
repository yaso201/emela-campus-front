<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start gap-4">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Conseil pédagogique · <b class="font-semibold text-ln-gray-900">Seuils d'absence</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Signaux de seuils d'absence</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="ml-auto">
        <button type="button" class="ln-btn-secondary" @click="exportList">Exporter</button>
      </div>
    </header>

    <!-- S1 — MANDAT-39 (D-GESTION-RELECTURE-MUETTE-01) : le succès se dit, dans une région toujours montée. -->
    <div ref="message" role="status" aria-live="polite" class="scroll-mt-28">
      <StateBanner v-if="fait" variant="success" lead="Enregistré." :text="fait" />
    </div>

    <StateBanner variant="info" lead="Rien ne se déclenche seul.">
      Franchir un seuil ne produit ni avertissement, ni convocation, ni inscription au dossier. Le
      système compte et affiche ; <b class="font-semibold">l'acte appartient à quelqu'un</b>, et tant
      qu'il n'est pas posé la ligne reste ici.
    </StateBanner>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Lecture impossible' : sansSemestre ? 'Aucun semestre choisi' : 'Aucun seuil franchi'"
                :message="state === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : sansSemestre ? 'Choisissez le semestre dans le bandeau du contexte : les seuils d’absence se comptent par semestre.' : 'Aucun étudiant n’atteint le premier seuil sur ce semestre. C’est l’état normal d’un semestre sans décrochage.'"
                :rows="5" :row-height="56" :skeleton-widths="[180, 'auto', 220]"
                @retry="reload" />

    <template v-else>
      <section v-for="block in blocks" :key="block.key"
               class="mb-5 overflow-hidden rounded-md-ln border last:mb-0"
               :class="block.level === 2 ? 'border-ln-error' : 'border-ln-warning'">
        <header class="flex items-start gap-3 border-b px-4 py-3"
                :class="block.level === 2 ? 'border-ln-error-bg bg-ln-error-bg' : 'border-ln-warning-bg bg-ln-warning-bg'">
          <div>
            <h2 class="text-[15px] font-semibold text-ln-gray-900">{{ block.title }}</h2>
            <p class="mt-0.5 text-body-sm font-semibold"
               :class="block.level === 2 ? 'text-ln-error' : 'text-ln-warning'">{{ block.verb }}</p>
            <p class="mt-1 max-w-3xl text-caption leading-relaxed text-ln-gray-700">{{ block.note }}</p>
          </div>
          <span class="ml-auto text-h2 tabular text-ln-gray-900">{{ block.count }}</span>
        </header>

        <ul>
          <li v-for="row in block.items" :key="row.student"
              class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ln-gray-100 px-4 py-3 last:border-b-0">
            <span class="w-[180px] flex-shrink-0">
              <b class="text-body-sm font-semibold text-ln-gray-900">{{ row.student_name }}</b>
              <span class="block font-mono text-[11.5px] text-ln-gray-500">{{ row.student }}</span>
            </span>
            <span class="min-w-[280px] flex-1 text-caption leading-relaxed text-ln-gray-600">
              {{ row.program_label ? row.program_label + ' · ' : '' }}<b class="font-semibold text-ln-gray-900">{{ row.sessions }} séances</b>
              {{ [row.modules != null && '/ ' + row.modules + ' modules', row.last_absence && '· dernière absence le ' + enClair(row.last_absence)].filter(Boolean).join(' ') }}
              <!-- ⚠️ LE FAIT QUI JUSTIFIE DEUX ACTES PLUTÔT QU'UN. Il est écrit en
                   clair : sans lui, on croirait à un doublon d'interface. -->
              <b v-if="!row.first_pronounced && row.level === 2" class="block font-semibold text-ln-error">
                Aucun avertissement prononcé — les deux seuils sont franchis, et le premier reste dû.
              </b>
              <span v-else-if="row.first_pronounced_on" class="block text-ln-gray-500">
                Avertissement du premier seuil prononcé le {{ enClair(row.first_pronounced_on) }}
              </span>
            </span>
            <span class="ml-auto flex flex-wrap items-center gap-2">
              <StatusPill :status="row.status" :label="row.status_label" />
              <!-- Les actes sont DÉRIVÉS de la ligne au simulacre, jamais énumérés
                   ici : c'est ce qui garantit que les deux restent proposés. -->
              <!-- Règle 3 (MANDAT-10) : l'avertissement non permis n'est pas RENDU (il était seulement masqué par
                   `v-show`, donc présent au DOM et à l'arbre d'accessibilité). -->
              <!-- MANDAT-33 (lot E, Q-33-10) : la liste reste à l'écran pendant sa relecture ; ses boutons sont tenus
                   par le drapeau de l'acte, jusqu'à la ligne relue (l'avertissement d'un étudiant déjà averti). -->
              <button v-for="a in row.acts.filter((x) => x !== 'convocation' && (x !== 'avertissement' || can('hold:council')))" :key="a"
                      type="button" :disabled="busy"
                      class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 bg-white px-2.5 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                      @click="doAct(row, a)">{{ ACTS[a] }}</button>
              <!-- Règlement des études, 9.2 : au-delà de quinze séances, le conseil de DISCIPLINE. Le dossier s'ouvre par le
                   formulaire de « Dossiers », prérempli ; rien ne part d'ici. -->
              <router-link v-if="row.acts.includes('convocation') && can('instruct:dossiers')" class="text-caption font-semibold"
                           :to="{ path: '/dossiers', query: { ouvrir: row.student, nature: 'discipline', motif: 'Absentéisme excessif' } }">{{ ACTS.convocation }}</router-link>
            </span>
          </li>
        </ul>
      </section>

      <!-- DEC-341 : la mention d'un « retrait par acte motivé » est retirée — aucun
           acte de retrait d'avertissement n'existe au serveur, et l'affirmer serait
           promettre ce que le système ne fait pas (la question du retrait reste MOA,
           VOCABULAIRES §4). L'avertissement prononcé SUBSISTE ; on n'en dit pas plus. -->
      <p class="mt-4 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
        Le décompte porte les <b class="font-semibold text-ln-gray-900">absences non justifiées</b>,
        <b class="font-semibold text-ln-gray-900">toutes séances confondues</b>, sur le semestre.
        Un justificatif accepté retire la séance du compte et peut faire repasser un étudiant sous le
        seuil. Un avertissement déjà prononcé, lui,
        <b class="font-semibold text-ln-gray-900">subsiste</b>.
      </p>
    </template>

    <StateBanner v-if="actError && !pronounceTarget" variant="error" lead="L'acte a échoué." :text="actError" class="mt-4" />
    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" class="mt-4" />

    <!-- Prononcer l'avertissement (motif obligatoire) — PRONONCER, jamais déclencher. -->
    <div v-if="pronounceTarget" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <div class="w-full max-w-lg overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
           role="dialog" aria-modal="true" aria-label="Prononcer l’avertissement">
        <header class="border-b border-ln-gray-200 p-5">
          <h3 class="text-[17px] font-semibold text-ln-gray-900">Prononcer l'avertissement — {{ pronounceTarget.student_name }}</h3>
          <p class="mt-1 text-body-sm leading-normal text-ln-gray-500">
            L'acte appartient au directeur des études : franchir le seuil ne l'a pas produit.
            Il devient une préconisation, rejoint le dossier et sera lu par le jury. L'étudiant en reçoit la notification.
          </p>
        </header>
        <div class="p-5">
          <label for="pr-note" class="flex items-center gap-1.5 text-body-sm font-semibold text-ln-gray-900">
            Motif de l'avertissement <span class="font-bold text-ln-error">obligatoire</span>
          </label>
          <textarea id="pr-note" v-model="pronounceNote" rows="3"
                    class="mt-2 w-full rounded-sm-ln border border-ln-gray-300 p-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                    placeholder="Ce qui fonde l’avertissement…"></textarea>
          <!-- S2 — MANDAT-41 : le refus se lit dans la fenêtre ; il s'affichait derrière elle. -->
          <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" class="mt-3" />
        </div>
        <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
          <button type="button" class="ln-btn-secondary ml-auto" @click="pronounceTarget = null; pronounceNote = ''">Annuler</button>
          <button type="button" class="ln-btn-primary" :disabled="!pronounceNote.trim() || busy" @click="submitPronounce">
            Prononcer
          </button>
        </footer>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 8 · écran N11 du lot 7 — les deux seuils d'absence.
 *
 * ⚠️ FRANCHIR LE SECOND SEUIL N'EFFACE PAS LE PREMIER, et c'est la décision de
 * conception de cet écran.
 *
 * Deux seuils, deux verbes : au-delà de dix séances un avertissement À PRONONCER,
 * au-delà de quinze une convocation À ENVISAGER. Un étudiant qui franchit le second
 * sans que le premier ait été prononcé doit voir les DEUX actes proposés — sinon
 * l'avertissement reste dû indéfiniment, et personne ne le sait.
 *
 * ⚠️ Les actes proposés sont DÉRIVÉS de l'état de la ligne au simulacre (`acts`),
 * jamais énumérés dans la vue. Une cascade de conditions dans le patron aurait été
 * la même règle écrite deux fois, et elle aurait divergé au premier amendement.
 *
 * ⚠️ Et l'écran ne présente jamais l'acte comme fait : tant que personne ne l'a
 * prononcé, la ligne reste dans la liste.
 *
 * 🔴 `list_absence_thresholds` n'est pas tranché : voir `api/council.js`.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { StateBanner, StatusPill } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { listAbsenceThresholds, pronounceAbsenceWarning } from '../api/council.js';
import { enClair } from './structure/dates.js';

/** Le libellé de chaque acte dérivé. Une seule table, ici. */
const ACTS = {
  avertissement: 'Prononcer l’avertissement…',
  convocation: 'Ouvrir un dossier disciplinaire…',
  seance: 'Ouvrir la séance',
  preconisation: 'Voir la préconisation',
};

const { can } = useSession();
const { params } = useAcademicContext();
const res = useResource(listAbsenceThresholds, {
  isEmpty: (d) => !(d?.blocks || []).some((b) => b.items.length),
});
// D-GESTION-SEMESTRE-AUTRE-ANNEE-01 : sans semestre, rien ne se lit et l'écran le dit — ni l'autre année, ni un chargement
// sans fin, ni une lecture sans semestre (le serveur rendrait toutes les années).
const sansSemestre = computed(() => !params.value.term);
const state = computed(() => (sansSemestre.value ? 'empty' : res.state.value));
const pending = ref('');
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (lot E, Q-33-10, VERDICT-MANDAT-33-STOP-E) : l'acte tient son drapeau jusqu'à la fin de la relecture.
const { jouer } = useActe(busy);
// S1 — MANDAT-39 : le succès du dernier acte ; il tombe à l'acte suivant et au changement de contexte.
const fait = ref('');
const message = ref(null);
/** Le semestre a changé pendant l'acte : le succès ne se dit pas au-dessus d'une autre liste. */
function dire(semestre, phrase) { if (params.value.term === semestre) fait.value = phrase; }
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
// Prononcer l'avertissement (motif obligatoire) — DE.
const pronounceTarget = ref(null);
const pronounceNote = ref('');

const data = computed(() => res.data.value || {});
const blocks = computed(() => data.value.blocks || []);

const subtitle = computed(() => {
  if (sansSemestre.value) return 'Aucun semestre choisi';
  if (state.value !== 'ready') return state.value === 'loading' ? 'Chargement des signaux' : state.value === 'error' ? 'Lecture impossible' : '';
  const first = blocks.value.find((b) => b.level === 1);
  const second = blocks.value.find((b) => b.level === 2);
  const due = (second?.items || []).filter((r) => !r.first_pronounced).length;
  return [
    (first?.count || 0) + ((first?.count || 0) > 1 ? ' étudiants' : ' étudiant') + ' au premier seuil',
    (second?.count || 0) + ' au second',
    due ? due + ' dont l’avertissement du premier reste dû' : null,
    data.value.programs ? 'sur ' + data.value.programs + ' filières' : null,
  ].filter(Boolean).join(' · ');
});

function doAct(row, key) {
  fait.value = '';
  if (key === 'seance' || key === 'preconisation') {
    pending.value = ACTS[key] + ' pour ' + row.student_name + ' mène à un écran de la grappe 8 '
      + 'dont la lecture n’est pas tranchée. Rien n’a été modifié.';
    return;
  }
  // avertissement → pronounce_absence_warning (add_preconisation, kind imposé) — DE.
  actError.value = ''; pronounceNote.value = ''; pronounceTarget.value = row;
}

// Prononcer l'avertissement — PRONONCER, jamais déclencher (le motif est obligatoire).
async function submitPronounce() {
  const row = pronounceTarget.value;
  if (!row || !pronounceNote.value.trim()) return;
  actError.value = '';
  const envoi = { student: row.student, term: params.value.term, details: pronounceNote.value.trim() };
  try {
    await jouer(async () => {
      await pronounceAbsenceWarning(envoi);
      pronounceTarget.value = null; pronounceNote.value = '';
      dire(envoi.term, row.student_name + ' : l’avertissement est prononcé.');
    }, reload);
  } catch (e) { actError.value = e.message || 'L’avertissement a échoué.'; }
}

function exportList() {
  pending.value = 'L’export n’est pas branché : le décompte est arrêté à une date, et un fichier '
    + 'sans cette date se lirait comme un état courant.';
}

// La relecture rend sa promesse : `jouer` l'attend avant de rendre le drapeau.
function reload() { return res.load({ ...params.value }); }
// Le contexte arrive APRÈS le mount en mode serveur (stabilisation §5) :
// même patron que le planning — on ne part pas sans le semestre, et on
// recharge quand il arrive. (Les signatures serveur du conseil sont
// positionnelles : un appel sans terme fait 500, pas un vide.)
onMounted(() => { if (params.value.term) reload(); });
watch(params, () => { fait.value = ''; if (params.value.term) reload(); });
</script>

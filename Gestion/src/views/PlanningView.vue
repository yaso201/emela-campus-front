<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Planning · <b class="font-semibold text-ln-gray-900">Séances</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">{{ titreDe(jours) }}</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProgramPicker />
        <div class="flex items-center gap-1" role="group" aria-label="Semaine affichée">
          <button type="button" class="ln-btn-secondary" aria-label="Semaine précédente" :disabled="busy" @click="semaine(-7)">‹</button>
          <button type="button" class="ln-btn-secondary" :disabled="busy || lundi === lundiCourant" @click="allerA(lundiCourant)">Cette semaine</button>
          <button type="button" class="ln-btn-secondary" aria-label="Semaine suivante" :disabled="busy" @click="semaine(7)">›</button>
          <!-- S1 — MANDAT-40, lot 68 : de la rentrée à la semaine d'examens, il fallait vingt clics. -->
          <input type="date" class="rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm" aria-label="Aller à la semaine du"
                 title="Aller à la semaine du…" :value="lundi" :disabled="busy" @change="allerAuJour($event.target.value)" />
        </div>
        <button v-if="can('write:planning')" type="button" class="ln-btn-secondary" @click="openSession('create')">
          + Nouvelle séance
        </button>
        <button v-if="can('publish:planning')" type="button" class="ln-btn-primary"
                :disabled="!draftCount || busy || !semaineDuContexte" @click="publishOpen = true">
          Publier la semaine<span v-if="draftCount"> · {{ draftCount }}</span>
        </button>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />

    <StateBanner variant="info" lead="La répartition propose, le planificateur dispose.">
      L'enseignant vient de la ligne de service du <b class="font-semibold">type d'activité</b> — une
      séance de travaux dirigés reçoit l'enseignant des travaux dirigés. Le remplacement n'est jamais
      refusé : il produit un signal. Et la provenance n'est pas stockée, elle est
      <b class="font-semibold">recalculée à chaque lecture</b> — elle reste donc vraie après un
      remplacement.
    </StateBanner>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_372px]">
      <div>
        <TimeGrid :days="week.days" :hours="week.hours" :slot-height="44"
                  :items="gridItems" :legend="legend" :selected-id="selectedId"
                  :state="gridState" :expected-count="expected"
                  :state-title="gridState === 'error' ? 'Lecture impossible' : 'Aucune séance cette semaine'"
                  :state-message="gridState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : emptyMessage"
                  @select="selectedId = $event" @retry="reload" />

        <p class="mt-3 text-caption leading-relaxed text-ln-gray-500">
          Les conflits de salle, d'enseignant et de groupe sont vérifiés à l'enregistrement de chaque séance.
        </p>
        <SeancesADireTenues v-if="can('write:planning')" :seances="semaineDuContexte ? sessions : []" :busy="busy" :rapport="tenues" @dire="direTenues" />
        <TpARequalifier v-if="can('write:planning')" ref="requalification" :busy="busy" @ouvrir="requalifier" />
      </div>

      <div class="flex flex-col gap-4">
        <!-- Une séance choisie — deux statuts, jamais un seul -->
        <section v-if="detail" class="overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="border-b border-ln-gray-200 px-4 py-3">
            <h3 class="text-[14px] font-semibold text-ln-gray-900">
              {{ [...new Set([detail.course, detail.course_name])].filter(Boolean).join(' — ') }}
            </h3>
            <p class="mt-0.5 text-caption text-ln-gray-500">
              {{ dayLabel(detail.day) }} · {{ hm(detail.from_time) }} – {{ hm(detail.to_time) }} · {{ detail.room_name || detail.room }}{{ detail.student_group ? ' · ' + shortGroup(detail.student_group) : '' }}
            </p>
          </header>
          <div class="px-4 py-3">
            <!-- ⚠️ DEUX CHAMPS, DEUX PASTILLES. Le modèle porte le cycle de la
                 séance et sa publication séparément : « annulée reste publiée »
                 se lit ici, et l'écran ne doit jamais montrer l'un à la place de
                 l'autre. -->
            <dl class="mb-3 flex flex-col gap-2">
              <div class="flex items-baseline gap-3">
                <dt class="w-[86px] flex-shrink-0 text-caption text-ln-gray-500">Séance</dt>
                <dd><StatusPill :status="cycleTone(detail)" :label="detail.custom_status" /></dd>
              </div>
              <div class="flex items-baseline gap-3">
                <dt class="w-[86px] flex-shrink-0 text-caption text-ln-gray-500">Publication</dt>
                <dd><StatusPill :status="publishTone(detail)" :label="detail.custom_planning_status" /></dd>
              </div>
            </dl>

            <!-- S2 — MANDAT-41, lot 35 : annuler une séance publiée la passe « Modifiée » ; l'encart ne s'affichait donc jamais. -->
            <p v-if="annuleeVisible(detail)"
               class="mb-3 rounded-sm-ln bg-ln-warning-bg p-3 text-caption leading-snug text-[var(--ln-warning-ink)]">
              <b class="font-semibold">Annulée, et toujours publiée.</b> Les étudiants la voient, barrée :
              retirer la séance de leur emploi du temps effacerait la trace de l'annulation.
            </p>
            <p v-if="detail.cancellation" class="mb-3 text-caption leading-snug text-ln-gray-700">
              Annulée le <b class="font-semibold text-ln-gray-900">{{ jour(detail.cancellation.at) }}</b> par {{ detail.cancellation.by_label }}
              <span class="mt-0.5 block text-ln-gray-600">« {{ detail.cancellation.reason }} »</span>
            </p>

            <div class="border-t border-ln-gray-100 pt-3">
              <p class="text-caption text-ln-gray-500">Enseignant</p>
              <p class="mt-0.5 text-body-sm font-semibold text-ln-gray-900">{{ detail.instructor_name || detail.instructor }}</p>
              <!-- Trois issues, et la troisième n'est pas la deuxième. -->
              <p v-if="detail.instructor_service_source === 'répartition'"
                 class="mt-1 inline-flex h-[18px] items-center rounded-[3px] bg-ln-blue-100 px-[6px] text-[10px] font-bold uppercase tracking-wide text-ln-blue-800">
                proposé par la répartition
              </p>
              <template v-else-if="detail.instructor_service_source === 'choisi'">
                <p class="mt-1 inline-flex h-[18px] items-center rounded-[3px] bg-ln-warning-bg px-[6px] text-[10px] font-bold uppercase tracking-wide text-ln-warning">
                  choisi au planning
                </p>
                <p class="mt-1.5 text-caption leading-snug text-ln-gray-600">
                  La ligne de service nomme <b class="font-semibold text-ln-gray-900">{{ detail.instructor_service_suggested || 'un autre enseignant' }}</b>
                  pour ce module et ce type d'activité. La séance compte au réalisé de l'enseignant tenu —
                  un enseignant choisi gagne toujours. L'écart est enregistré, il n'est pas contesté.
                </p>
              </template>
              <!-- S2 — MANDAT-41, lot 22 : la répartition porte les cours, jamais les épreuves ; rien ne manque. -->
              <p v-else-if="detail.is_exam" class="mt-1.5 text-caption leading-snug text-ln-gray-500">Choisi au planning : une épreuve n'a pas de ligne de service.</p>
              <p v-else class="mt-1.5 text-caption leading-snug text-ln-gray-500">
                <b class="font-semibold text-ln-gray-700">Aucune ligne de service</b> sur ce module et ce
                type d'activité : personne n'a été contourné. Ce n'est pas un signal — c'est un manque de
                répartition.
              </p>
            </div>

            <!-- MANDAT-12 (M2 ; Q15 de MANDAT-10, Q2 de VERDICT-MANDAT-12-PC1.md) : la dérogation au
                 préavis J-7 — conservée ET lisible. -->
            <div v-if="detail.j7_derogations?.length" class="mt-3 border-t border-ln-gray-100 pt-3">
              <p class="text-caption text-ln-gray-500">Dérogation au préavis</p>
              <p v-for="d in detail.j7_derogations" :key="d.at" class="mt-1 text-caption leading-snug text-ln-gray-700">
                <b class="font-semibold text-ln-gray-900">{{ jour(d.at) }}</b>
                <!-- P16 : jamais « -63 jour » — un écart négatif se dit « après l'épreuve », et le pluriel s'accorde. -->
                · publiée {{ Math.abs(d.days_ahead) }} jour{{ Math.abs(d.days_ahead) >= 2 ? 's' : '' }}
                {{ d.days_ahead < 0 ? 'après' : 'avant' }} l'épreuve · par {{ d.by_label || d.by }}
                <span class="mt-0.5 block text-ln-gray-600">« {{ d.reason }} »</span>
              </p>
            </div>
            <!-- Audit de conception MANDAT-12 (moyen 4) : si `get_schedule` échoue, la ligne de la semaine reste, mais
                 l'écran le DIT — sinon l'avis de dérogation J-7 manquerait sans un mot. -->
            <StateBanner v-if="detailState === 'error'" class="mt-3" variant="error" compact lead="Détail de la séance illisible."
                         text="Les dérogations J-7 et l'état du préavis n'ont pas pu être lus ; seule la ligne de la semaine est affichée." />
            <div v-if="detail.j7_publication?.needs_derogation" class="mt-3 rounded-sm-ln border border-ln-warning bg-ln-warning-bg p-3">
              <p class="text-caption font-semibold text-[var(--ln-warning-ink)]">
                Épreuve à moins de {{ detail.j7_publication.min_days }} jours : la publier exige la dérogation au préavis.
              </p>
              <template v-if="can('derogate:planning')">
                <p class="mt-1 text-caption leading-snug text-[var(--ln-warning-ink)]">
                  Vous publiez cette épreuve vous-même, avec un motif : il est enregistré sur la séance et reste lisible.
                </p>
                <div v-if="derogateOne" class="mt-2">
                  <label for="pl-derog" class="text-caption font-semibold text-[var(--ln-warning-ink)]">Motif de la dérogation <span class="text-ln-error">obligatoire</span></label>
                  <textarea id="pl-derog" v-model="overrideReason" rows="3"
                            class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 bg-white p-2.5 text-body-sm text-ln-gray-900"
                            placeholder="Ce qui justifie de publier cette épreuve à moins de sept jours…" />
                  <div class="mt-2 flex justify-end gap-2">
                    <button type="button" class="ln-btn-secondary" @click="derogateOne = false">Renoncer</button>
                    <button type="button" class="ln-btn-primary" :disabled="!overrideReason.trim() || busy"
                            @click="publishOneWithDerogation">Publier en dérogation</button>
                  </div>
                </div>
                <button v-else type="button" class="ln-btn-primary mt-2" :disabled="busy" @click="derogateOne = true">Publier en dérogation…</button>
              </template>
              <p v-else class="mt-1 text-caption leading-snug text-[var(--ln-warning-ink)]">
                Cette dérogation appartient au <b class="font-semibold">directeur des études</b> : la publication de la
                semaine laissera l'épreuve en brouillon, et il la publiera lui-même, avec un motif.
              </p>
            </div>

            <div v-if="can('write:planning')" class="mt-4 flex flex-wrap gap-2">
              <!-- MANDAT-12 (M2) : S-9 rend les salles, les modules, les enseignants et la disponibilité. -->
              <button v-if="detail.custom_status !== 'Annulé'" type="button" class="ln-btn-secondary" :disabled="busy" @click="openSession('edit', detail)">Modifier…</button>
              <button v-if="!['Annulé', 'Réalisé'].includes(detail.custom_status)" type="button" class="ln-btn-secondary"
                      :disabled="busy" @click="openSession('instructor', detail)">Remplacer l'enseignant…</button>
              <button v-if="!['Annulé', 'Réalisé'].includes(detail.custom_status)" type="button" class="ln-btn-secondary"
                      :disabled="busy" @click="openCancel(detail)">Annuler la séance…</button>
            </div>
          </div>
        </section>

        <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-5 py-6 text-center">
          <h4 class="text-[14px] font-semibold text-ln-gray-900">Choisissez une séance</h4>
          <p class="mx-auto mt-1.5 max-w-xs text-caption leading-relaxed text-ln-gray-500">
            La grille montre la semaine ; le détail d'une séance porte ses deux statuts et la provenance
            de son enseignant.
          </p>
        </section>

        <!-- Les épreuves : inscrire n'est pas convoquer -->
        <section class="overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div>
              <h3 class="text-[14px] font-semibold text-ln-gray-900">Épreuves de la filière</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">Le préavis de sept jours ne concerne qu'elles.</p>
            </div>
          </header>
          <BlockState v-if="examsState !== 'ready'" :state="examsState === 'denied' ? 'loading' : examsState"
                      :title="examsState === 'error' ? 'Lecture impossible' : 'Aucune épreuve programmée'" :rows="2" :row-height="52" class="m-4"
                      @retry="loadExams" />
          <div v-else>
            <article v-for="e in exams" :key="e.name"
                     class="border-b border-ln-gray-100 px-4 py-3 last:border-b-0">
              <p class="text-body-sm font-semibold text-ln-gray-900">{{ e.course }} — {{ e.exam_type }}</p>
              <p class="mt-0.5 text-caption text-ln-gray-500">
                {{ jour(e.schedule_date) }} · {{ hm(e.from_time) }} – {{ hm(e.to_time) }} · {{ e.room_name || e.room }}
              </p>
              <p class="mt-1.5 flex flex-wrap items-center gap-2">
                <StatusPill v-if="e.custom_status === 'Annulé'" status="annulee" label="Annulée" />
                <StatusPill v-else :status="publishTone(e)" :label="e.custom_planning_status || 'Aucune séance liée'" />
                <span class="text-caption text-ln-gray-600">{{ plural(e.student_count, 'candidat') }} inscrit{{ e.student_count > 1 ? 's' : '' }}</span>
              </p>
              <!-- ⚠️ Inscrire n'est pas convoquer : la convocation naît de la
                   publication, pas de la composition de la liste. -->
              <p v-if="!auPortail(e) && e.custom_status !== 'Annulé'"
                 class="mt-1.5 text-caption leading-snug text-ln-gray-500">
                La liste des candidats se compose avant publication. <b class="font-semibold text-ln-gray-700">Inscrire
                ne convoque personne</b> — c'est la publication de l'épreuve qui vaut convocation.
              </p>
            </article>
          </div>
        </section>
      </div>
    </div>

    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" class="mt-4" />

    <SessionForm v-if="sessionForm" :mode="sessionForm.mode" :initial="sessionForm.initial"
                 :program="program" :program-label="programLabel" :context="params" :term="term" :slot="sessionForm.slot"
                 :error="sessionError" :error-type="sessionErrorType" :busy="busy"
                 :lien-epreuve="can('write:exams') && sessionForm.initial?.exam_schedule ? '#/planning/examens?epreuve=' + encodeURIComponent(sessionForm.initial.exam_schedule) : ''" @cancel="sessionForm = null" @submit="submitSession" />

    <!-- Annuler une séance — motif EXIGÉ À L'ÉCRAN (règle d'interface, pas serveur :
         le motif est facultatif côté serveur ; l'écran l'impose pour l'annulation). -->
    <div v-if="cancelOpen" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <ReasonStep class="w-full max-w-xl" name="cancel-schedule"
                  title="Annuler la séance"
                  subtitle="Annuler ne dépublie pas : la séance reste visible, marquée annulée. Le motif est obligatoire."
                  reason-label="Motif de l'annulation"
                  :reason-groups="cancelReasons"
                  detail-label="Précision"
                  detail-hint="Le motif est tracé sur la séance."
                  confirm-label="Annuler la séance" cancel-label="Garder la séance"
                  confirm-kind="danger" :busy="busy"
                  :footnote="suiteDeLAnnulation(cancelTarget)"
                  @cancel="cancelOpen = false" @submit="submitCancel" />
    </div>

    <!-- La publication, et sa dérogation par séance -->
    <div v-if="publishOpen" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <section class="w-full max-w-3xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
               role="dialog" aria-modal="true" aria-label="Publier la semaine">
        <header class="border-b border-ln-gray-200 px-5 py-4">
          <h3 class="text-h3 text-ln-gray-900">Publier la semaine</h3>
          <p class="mt-1 text-body-sm leading-relaxed text-ln-gray-500">
            Publier vaut <b class="font-semibold">convocation</b> : les étudiants voient la séance dans
            leur emploi du temps. La garde du préavis mord <b class="font-semibold">par séance</b>, non
            par lot — une épreuve peut être retenue tandis que les cours passent.
          </p>
        </header>

        <div v-if="report" class="px-5 py-4">
          <BatchReport title="Publication de la semaine" :report="report"
                       ok-label="publiées" ko-label="non publiées"
                       :retryable="(report.retry_ids || []).length > 0 && can('derogate:planning')"
                       retry-label="Publier avec dérogation…"
                       :footnote="(report.retry_ids || []).length && !can('derogate:planning')
                         ? 'Les épreuves refusées pour le préavis ne se publient que par dérogation du directeur des études, avec un motif. Votre rôle ne porte pas la dérogation.'
                         : 'Seules les séances rejouables reparaissent : une dérogation peut être accordée, une séance introuvable restera introuvable.'"
                       @retry-failed="derogationOpen = true" />
          <!-- C-5 (MANDAT-10) : le composant émet `retry-failed` ; l'écran écoutait `retry`, et la branche de
               dérogation ne s'ouvrait jamais — un bouton qui feignait. Revue MANDAT-10 (constat 3) : le bouton n'est
               RENDU qu'à qui porte `derogate:planning` (règle 3) ; les autres lisent pourquoi, en note. Qu'aucun rôle
               seul ne puisse aujourd'hui publier ET déroger était un constat du back (Q15 de MANDAT-10) ; tranchée
               par VERDICT-MANDAT-10-PC2.md §4 : le DE publie lui-même en dérogation (MANDAT-12). -->


          <!-- La dérogation : le motif, pas le bouton -->
          <div v-if="derogationOpen" class="mt-4 rounded-md-ln border border-ln-warning bg-ln-warning-bg p-4">
            <p class="text-body-sm font-semibold text-[var(--ln-warning-ink)]">Dérogation au préavis</p>
            <p class="mt-1 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
              <template v-if="can('derogate:planning')">
                Le motif est enregistré sur chaque séance publiée par dérogation et reste lisible.
              </template>
              <template v-else>
                Cette dérogation appartient au <b class="font-semibold">directeur des études</b>. Votre rôle
                permet de publier, non de déroger : demandez-lui la publication de ces séances.
              </template>
            </p>
            <div v-if="can('derogate:planning')" class="mt-3">
              <textarea v-model="overrideReason" rows="3"
                        class="min-h-[60px] w-full rounded-sm-ln border border-ln-gray-300 bg-white p-2.5 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600"
                        placeholder="Ce qui justifie de publier cette épreuve à moins de sept jours…" />
              <div class="mt-3 flex justify-end gap-2">
                <button type="button" class="ln-btn-secondary" @click="derogationOpen = false">Renoncer</button>
                <button type="button" class="ln-btn-primary" :disabled="!overrideReason.trim() || busy"
                        @click="runPublishDerogation">Publier avec dérogation</button>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="px-5 py-4">
          <p class="text-body-sm text-ln-gray-700">
            {{ plural(draftCount, 'séance') }} en brouillon {{ draftCount > 1 ? 'seront publiées' : 'sera publiée' }}.
          </p>
        </div>

        <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-3">
          <span class="text-caption text-ln-gray-500">Une séance déjà publiée est laissée telle quelle.</span>
          <span class="ml-auto flex gap-2">
            <!-- S2 — MANDAT-41, lot 25 : le rapport se lit avant de fermer ; une épreuve retenue s'y nomme. -->
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="closePublish">Fermer</button>
            <button v-if="!report" type="button" class="ln-btn-primary" :disabled="busy || !semaineDuContexte"
                    @click="runPublish">Publier</button>
          </span>
        </footer>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 5 · planning — la grille temporelle sort de l'atelier.
 *
 * Les quatre contraintes du mandat, et où elles vivent :
 *
 * 1. L'ENSEIGNANT EST PROPOSÉ PAR TYPE D'ACTIVITÉ, et sa provenance est visible.
 *    Le serveur la DÉRIVE (`instructor_service_source`), il ne la stocke pas :
 *    l'écran n'a rien à déduire ni à mémoriser. Trois issues, distinguées —
 *    « répartition », « choisi », et AUCUNE ligne de service, qui n'est pas un
 *    contournement.
 *
 * 2. UNE SÉANCE ANNULÉE RESTE PUBLIÉE. Deux champs indépendants,
 *    `custom_status` et `custom_planning_status` : deux pastilles, jamais une.
 *
 * 3. INSCRIRE N'EST PAS CONVOQUER. La liste des candidats se compose ; la
 *    convocation naît de la publication.
 *
 * 4. LES TRAVAUX PRATIQUES SONT HORS TYPES D'ÉPREUVE. Ils se publient sans
 *    préavis, comme un cours — le préavis ne concerne que les épreuves, et la
 *    garde mord PAR SÉANCE.
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  TimeGrid, StatusPill, StateBanner, BatchReport, ReasonStep,
} from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import ProgramPicker from './planning/ProgramPicker.vue';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useProgramScope } from '../composables/useProgramScope.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  listSchedules, listExamSchedules, publishSchedules, setScheduleStatus, markSchedulesHeld,
  getSchedule, createSchedule, updateSchedule, assignScheduleInstructor,
} from '../api/planning.js';
import SessionForm from './planning/SessionForm.vue';
import SeancesADireTenues from './planning/SeancesADireTenues.vue';
import TpARequalifier from './planning/TpARequalifier.vue';
import { aujourdhui, dateProposee, decaler, joursDe, lundiDe, lundiParDefaut, titreDe } from './planning/semaine.js';
import { motifEnClair } from './motif.js';

const { can } = useSession();
const { params, term } = useAcademicContext();
const { program, label: programLabel, load: loadProgram } = useProgramScope();

// D-GESTION-FILIERE-NON-FILTREE-01 : la semaine montrée se choisit ; elle était écrite en dur.
const lundiCourant = lundiDe(aujourdhui());
const lundi = ref(lundiParDefaut(term.value));
function allerA(l) { lundi.value = l; selectedId.value = null; closePublish(); return reload(); }
function semaine(n) { allerA(decaler(lundi.value, n)); }
/** Une date effacée, ou une année en cours de frappe (« 0002 »), ne déplace rien. */
function allerAuJour(jour) { if (/^2\d{3}-/.test(jour) && lundiDe(jour) !== lundi.value) return allerA(lundiDe(jour)); }

const weekRes = useResource(listSchedules, { isEmpty: (d) => !d?.length });
const examsRes = useResource(listExamSchedules, { isEmpty: (d) => !d?.length });
const gridStateRaw = weekRes.state;
const examsState = examsRes.state;

const selectedId = ref(null);
const publishOpen = ref(false);
const derogationOpen = ref(false);
const report = ref(null);
const pending = ref('');
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture de la semaine.
const { jouer } = useActe(busy);
/**
 * MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : la semaine montrée est-elle celle de l'année, du semestre et de la
 * filière du contexte ? Avant, après un changement de filière, « Publier la semaine · N » publiait les brouillons de la
 * semaine montrée AVANT (gardée pendant la relecture, et pour de bon après une relecture en échec).
 */
const semaineDuContexte = computed(() => memeContexte(weekRes.dataParams.value, {
  academic_year: params.value.academic_year, program: program.value,
  ...(params.value.term ? { term: params.value.term } : {}),
  date_from: lundi.value,
}));
const cancelOpen = ref(false);
const cancelTarget = ref(null);
const overrideReason = ref('');

const cancelReasons = [{
  key: 'main',
  options: [
    { value: 'indisponibilite', label: 'Indisponibilité de l’enseignant' },
    { value: 'salle', label: 'Salle indisponible' },
    { value: 'ferie', label: 'Jour férié ou fermeture' },
    { value: 'autre', label: 'Autre — à préciser' },
  ],
}];

/**
 * ⚠️ Les demi-heures sont RÉELLES : « les séances durent un multiple de trente
 * minutes et s'alignent sur la demi-heure — c'est une validation serveur ». La
 * grille reçoit donc `step: 0.5`, elle ne le devine pas.
 */
const sessions = computed(() => weekRes.data.value || []);
// Une semaine quittée ne prête pas son samedi à celle qu'on ouvre : les colonnes suivent les séances de CETTE semaine.
const jours = computed(() => joursDe(lundi.value, semaineDuContexte.value ? sessions.value : []));
const week = computed(() => ({ days: jours.value, hours: { from: 8, to: 18, step: 0.5 } }));

const exams = computed(() => examsRes.data.value || []);
const expected = computed(() => weekRes.expected.value);

// Le refus n'est pas un état de composant : la coquille rend le refus expliqué.
const gridState = computed(() => (gridStateRaw.value === 'denied' ? 'loading' : gridStateRaw.value));

// S2 — MANDAT-41, lot 42 : une séance annulée avant d'être publiée n'a personne à prévenir ; « Publier la semaine » l'emportait.
const aPublier = (s) => s.custom_planning_status === 'Brouillon' && s.custom_status !== 'Annulé';
const draftCount = computed(() =>
  sessions.value.filter(aPublier).length);

const subtitle = computed(() => {
  if (gridStateRaw.value === 'empty') return [programLabel.value, 'aucune séance cette semaine'].filter(Boolean).join(' · ');
  if (gridStateRaw.value === 'error') return 'Séances indisponibles';
  if (gridStateRaw.value !== 'ready') return gridStateRaw.value === 'loading' ? 'Chargement des séances' : '';
  const off = sessions.value.filter((s) => s.instructor_service_source === 'choisi').length;
  return [programLabel.value,
    plural(sessions.value.length, 'séance'),
    draftCount.value ? plural(draftCount.value, 'brouillon') : null,
    off ? plural(off, 'enseignant') + ' hors répartition' : null].filter(Boolean).join(' · ');
});

/**
 * ⚠️ Le vide de cette liste a DEUX causes, et le serveur ne les distingue pas :
 * rien n'est planifié, ou le groupe est hors du périmètre du lecteur — « scope
 * fail-closed SILENCIEUX en liste : rend [] sans erreur ». L'écran doit donc
 * nommer les deux, sinon un responsable de formation croit sa semaine vide.
 */
const emptyMessage = computed(() =>
  'Aucune séance n’est planifiée pour ' + (programLabel.value || 'cette filière')
  + ' sur cette semaine. Si vous attendiez des séances, vérifiez la filière : le serveur ne'
  + ' rend que celles de votre périmètre, et une semaine hors périmètre se lit comme une semaine vide.');

// S2 — MANDAT-41, lot 35 : ce que les étudiants en sauront. Une épreuve annulée s'annonce ; un cours annulé se lit au planning (Q-41-21).
const auPortail = (s) => ['Publié', 'Modifié'].includes(s?.custom_planning_status);
const annuleeVisible = (s) => s.custom_status === 'Annulé' && auPortail(s);
const suiteDeLAnnulation = (s) => (!auPortail(s) ? 'La séance est en brouillon : personne ne l’a encore lue.'
  : 'Elle reste au planning des étudiants, barrée. ' + (s.is_exam ? 'Les personnes convoquées en reçoivent l’avis.' : 'Aucun avis ne leur est envoyé : prévenez-les si elle est proche.'));

const TONE_BY_PLANNING = { Publié: 'published', Brouillon: 'draft', Modifié: 'modified' };

const gridItems = computed(() => sessions.value.map((s) => ({
  id: s.name,
  day: s.day,
  start: toDecimal(s.from_time),
  end: toDecimal(s.to_time),
  code: s.course + (s.student_group ? ' · ' + shortGroup(s.student_group) : ''),
  lines: [s.custom_session_type + ' · ' + (s.room_name || s.room), s.instructor_name || s.instructor],
  // ⚠️ L'annulation prime sur la publication DANS LE TON, parce que c'est elle
  // qu'on doit voir d'un coup d'œil sur une grille — mais les deux statuts sont
  // écrits en clair au panneau. Le ton résume ; il ne remplace pas.
  tone: s.custom_status === 'Annulé' ? 'cancelled'
    : s.is_exam ? 'exam'
      : (TONE_BY_PLANNING[s.custom_planning_status] || 'draft'),
  origin: s.instructor_service_source === 'répartition' ? 'repartition'
    : s.instructor_service_source === 'choisi' ? 'choisi' : null,
  stateLabel: s.custom_status === 'Annulé'
    ? 'Annulée · reste publiée'
    : s.custom_planning_status,
})));

/**
 * MANDAT-12 (M2) : le détail se LIT par `get_schedule` — il porte ce que la liste ne porte pas :
 * les dérogations J-7 (motif lisible) et l'état du préavis (`j7_publication`), établis au serveur.
 */
const detailRes = useResource(getSchedule, { isEmpty: (d) => !d });
const detailState = detailRes.state;
const detail = computed(() => {
  const row = sessions.value.find((s) => s.name === selectedId.value) || null;
  const read = detailRes.data.value;
  return row && read && read.name === row.name ? { ...row, ...read } : row;
});
const derogateOne = ref(false);
watch(selectedId, (n) => { derogateOne.value = false; if (n) detailRes.load({ name: n }); });

/* ── MANDAT-12 (M2) — créer, modifier, remplacer l'enseignant (S-9) ; dérogation du DE (Q15 de MANDAT-10) ── */
const sessionForm = ref(null);
const sessionError = ref('');
const sessionErrorType = ref('');
function openSession(mode, s = null) {
  sessionError.value = ''; sessionErrorType.value = '';
  sessionForm.value = {
    mode,
    initial: s ? { ...s } : null,
    // K-b (PC1B) : pas de clic sur une case vide — le bouton d'en-tête ouvre un créneau prérempli.
    slot: s ? null : { schedule_date: dateProposee(lundi.value, term.value), from_time: '14:00', to_time: '16:00' },
  };
}
/** S1 — MANDAT-40, lot 17 : un TP qui était une épreuve change de type par l'acte d'édition existant. */
const requalification = ref(null);
async function requalifier(name) {
  actError.value = '';
  try { await jouer(async () => { openSession('edit', await getSchedule({ name })); }); }
  catch (e) { actError.value = e.message || 'La séance ne se lit pas.'; }
}
async function submitSession(values, confirmation = {}) {
  sessionError.value = ''; sessionErrorType.value = '';
  const { mode, initial } = sessionForm.value;
  try {
    await jouer(async () => {
      if (mode === 'create') await createSchedule({ values, ...confirmation });
      else if (mode === 'edit') await updateSchedule({ name: initial.name, values, ...confirmation });
      else await assignScheduleInstructor({ schedules: [initial.name], instructor: values.instructor });
      sessionForm.value = null;
      // Une séance posée dans une autre semaine se montre là où elle est.
      if (values.schedule_date && (!initial?.program || initial.program === program.value)) lundi.value = lundiDe(values.schedule_date);
    }, () => Promise.all([reload(), requalification.value?.relire?.()]));
  } catch (e) { sessionError.value = e.message || 'Enregistrement refusé.'; sessionErrorType.value = e.type || ''; }
}
async function publishOneWithDerogation() {
  actError.value = '';
  const name = detail.value.name;
  const motif = overrideReason.value.trim();
  try {
    await jouer(async () => {
      // Revue adversariale MANDAT-12 (M6) : `publish_schedules` répond 200 avec un RAPPORT par ligne ; une ligne
      // refusée (pas en dérogation, gel, transition) se dit, et le motif saisi n'est pas effacé.
      const out = await publishSchedules({ schedules: [name], override_reason: motif });
      const line = (out?.lines || [])[0];
      if (line && line.status !== 'ok') { actError.value = line.reason || 'Publication refusée.'; return; }
      derogateOne.value = false; overrideReason.value = '';
    }, relirePublication);
  } catch (e) { actError.value = e.message || 'Dérogation refusée.'; }
}

const legend = [
  { label: 'Publiée', color: 'var(--ln-blue-800)' },
  { label: 'Brouillon', color: 'var(--ln-gray-300)' },
  { label: 'Modifiée', color: 'var(--ln-warning)' },
  { label: 'Annulée', color: 'var(--ln-error)' },
  { label: 'Épreuve', color: '#5B21B6' },
];

function toDecimal(hhmm) {
  const [h, m] = String(hhmm || '0:0').split(':').map(Number);
  return h + (m || 0) / 60;
}
function shortGroup(name) {
  return String(name).replace(/^SG-L2GL-/, '');
}
function dayLabel(key) {
  const d = jours.value.find((x) => x.key === key);
  return d ? d.label + ' ' + d.dayNumber : '';
}
/** MANDAT-14 (P16, D-FRONT-LARGEURS-ETROITES-01) : « 14:00:00 » → « 14 h 00 » — jamais de secondes à l'écran. */
function hm(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
  return m ? `${Number(m[1])} h ${m[2]}` : (t || '—');
}
/** P16 : « 2027-06-28 » → « 28 juin 2027 », « 1er ». */
function jour(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return iso || '—';
  return new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`)
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
}
function plural(n, word) {
  const v = Number(n) || 0;
  return v + ' ' + word + (v > 1 ? 's' : '');
}
function cycleTone(s) {
  return { Annulé: 'suspendue', Réalisé: 'valide', Confirmé: 'valide', Planifié: 'propose' }[s.custom_status] || 'propose';
}
function publishTone(s) {
  return { Publié: 'valide', Modifié: 'suspendue', Brouillon: 'brouillon' }[s.custom_planning_status] || 'brouillon';
}

function notBuilt(what) {
  pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré.";
}

/**
 * La publication est un ACTE : elle ne part que d'un geste, jamais d'un cycle de
 * vie. Le rapport qu'elle rend est celui du serveur — l'écran ne le fabrique pas.
 */
/** Le serveur nomme une ligne par son identifiant : l'écran la dit par le module, le jour, l'heure et le groupe. */
function rapportLisible(rapport) {
  const par = Object.fromEntries(sessions.value.map((s) => [s.name, [s.course_name || s.course,
    jour(s.schedule_date) + ' à ' + hm(s.from_time), s.student_group].filter(Boolean).join(' · ')]));
  return rapport && { ...rapport, lines: (rapport.lines || []).map((l) => ({ ...l, label: par[l.id] || l.label })) };
}
async function runPublish() {
  actError.value = '';
  // MANDAT-33 : seulement les brouillons de la semaine du CONTEXTE (jamais ceux d'une semaine montrée avant).
  if (!semaineDuContexte.value) return;
  const names = sessions.value
    .filter(aPublier)
    .map((s) => s.name);
  try {
    await jouer(async () => { report.value = rapportLisible(await publishSchedules({ schedules: names })); }, reload);
  } catch (e) { actError.value = e.message || 'Publication refusée.'; }
}

/* ── Dérogation au préavis — republier les rejouables AVEC un motif (DE seul). ── */
async function runPublishDerogation() {
  actError.value = '';
  const names = (report.value && report.value.retry_ids) || [];
  if (!names.length || !overrideReason.value.trim()) return;
  const motif = overrideReason.value.trim();
  try {
    await jouer(async () => {
      report.value = rapportLisible(await publishSchedules({ schedules: names, override_reason: motif }));
      derogationOpen.value = false;
      overrideReason.value = '';
    }, reload);
  } catch (e) { actError.value = e.message || 'Dérogation refusée.'; }
}

/* ── Annulation d'une séance — motif exigé À L'ÉCRAN (règle d'interface). ── */
function openCancel(s) { actError.value = ''; pending.value = ''; cancelTarget.value = s; cancelOpen.value = true; }
async function submitCancel({ reason, detail }) {
  actError.value = '';
  const motif = motifEnClair(cancelReasons, reason, detail);
  const name = cancelTarget.value.name;
  try {
    await jouer(async () => {
      await setScheduleStatus({ name, status: 'Annulé', reason: motif });
      cancelOpen.value = false;
    }, relirePublication);
  } catch (e) { cancelOpen.value = false; actError.value = e.message || 'Annulation refusée.'; }
}

/* ── S2 — MANDAT-41, lot 37 : les séances finies de la semaine, dites tenues. Le rapport est celui du serveur. ── */
const tenues = ref(null);
watch([lundi, program], () => { tenues.value = null; });
async function direTenues(schedules) {
  actError.value = ''; tenues.value = null;
  try { await jouer(async () => { tenues.value = rapportLisible(await markSchedulesHeld({ schedules })); }, reload); }
  catch (e) { actError.value = e.message || 'Les séances n’ont pas été dites tenues.'; }
}

function closePublish() {
  publishOpen.value = false;
  derogationOpen.value = false;
  report.value = null;
}

// MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : aucun appel sans année ni sans filière — à froid, la semaine partait
// sans filière et les épreuves sans année ni semestre.
const contextePret = () => !!(params.value.academic_year && program.value);
function reload() {
  if (!contextePret()) return undefined;
  return Promise.all([
    weekRes.load({ ...params.value, program: program.value, date_from: lundi.value, date_to: decaler(lundi.value, 6) }),
    // Revue adversariale MANDAT-12 (M5) : un acte relit AUSSI le détail de la séance choisie — sinon la lecture
    // d'avant l'acte (salle, enseignant, « Brouillon », encart J-7) recouvrait la ligne fraîche de la semaine.
    selectedId.value ? detailRes.load({ name: selectedId.value }) : null,
  ]);
}
function loadExams() {
  if (!contextePret()) return undefined;
  return examsRes.load({ ...params.value, program: program.value });
}
/** S1 — MANDAT-40, lot 68 : l'état d'une épreuve est celui de sa séance ; publiée, elle se disait encore « Brouillon ». */
function relirePublication() { return Promise.all([reload(), loadExams()]); }
watch(report, (r) => { if (r) loadExams(); });   // le rapport d'une publication de semaine, avec ou sans dérogation

onMounted(async () => {
  await loadProgram();
  reload();
  loadExams();
});
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : un changement de contexte ou de filière ferme la séance ouverte — elle
// est d'une autre semaine ; ses actes (modifier, remplacer, annuler, déroger) ne restent pas sous la nouvelle.
watch([params, program], ([neuf], [avant]) => {
  selectedId.value = null; closePublish();
  // Le semestre a changé : sa semaine s'ouvre.
  if (neuf.term !== avant.term) lundi.value = lundiParDefaut(term.value);
  reload();
  loadExams();
});
</script>

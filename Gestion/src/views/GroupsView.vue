<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Groupes · <b class="font-semibold text-ln-gray-900">Peuplement</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Groupes — {{ programLabel || '…' }}</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProgramPicker />
        <router-link :to="{ name: 'enrollment' }" class="ln-btn-secondary">Inscriptions</router-link>
        <button v-if="can('write:groups')" type="button" class="ln-btn-primary" @click="openCreate">
          + Créer un groupe
        </button>
      </div>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />
    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
    <!-- Relecture G4 (A2) : une région d'annonce toujours montée — le bandeau inséré seul se taisait. (D6) : la
         phrase du serveur dit déjà « rien n’a changé » ; l'en-tête ne le répète pas. -->
    <div role="status" aria-live="polite">
      <StateBanner v-if="sansEffet" variant="info" lead="Sans effet." :text="sansEffet" />
    </div>

    <div v-if="report" class="mb-4">
      <BatchReport title="Peuplement du groupe" :report="report"
                   ok-label="ajoutés" ko-label="non ajoutés" failures-first :retryable="false"
                   footnote="Un étudiant déjà dans le groupe compte parmi les ajoutés." />
      <button type="button" class="ln-btn-secondary mt-2" @click="report = null">Fermer le rapport</button>
    </div>

    <GroupForm v-if="createOpen" :program="program" :year-label="year?.label || ''" :modules="modules" :modules-erreur="modulesErreur"
               :error="createError" :busy="busy" @cancel="createOpen = false" @submit="submitGroup" />
    <GroupForm v-if="editOpen && enEdition" :key="enEdition.name + enEdition.modified" :program="program" :year-label="year?.label || ''"
               :initial="enEdition" :modules="modules" :modules-erreur="modulesErreur" :error="createError" :busy="busy" :perimee="editPerime" :relu="editRelu"
               @cancel="editOpen = false" @submit="submitEdit" @relire="relireEdition" />

    <EtudiantsPartis v-if="can('write:groups')" @retire="loadGroups" />

    <!-- Un étudiant de deux groupes du même type y compte deux fois : ce sont des places tenues, pas une promotion. -->
    <p v-if="effectifs.length && groupsState === 'ready'" class="mb-4 text-body-sm text-ln-gray-600" data-groupes="effectifs">
      Membres actifs par type de groupe :
      <span v-for="(e, i) in effectifs" :key="e.type">{{ i ? ' · ' : '' }}{{ e.type }} <b class="tabular font-semibold text-ln-gray-900">{{ e.membres }}</b>
        ({{ e.n }} groupe{{ e.n > 1 ? 's' : '' }})</span>
    </p>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[352px_1fr]">
      <WorkQueue title="Groupes de la filière" :items="queueItems" :selected-id="selectedId"
                 :total="queueItems.length"
                 :state="groupsState === 'denied' ? 'loading' : groupsState"
                 :state-title="groupsState === 'error' ? 'Lecture impossible' : 'Aucun groupe'"
                 :state-message="groupsState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Cette filière n’a pas encore de groupe. Un groupe se crée par promotion, par sous-groupe ou par module.'"
                 @select="selectedId = $event" @retry="loadGroups" />

      <section v-if="selected">
        <!-- MANDAT-12 (M1) : le groupe se modifie et se désactive ici — la désactivation est la seule
             sortie d'un groupe créé par erreur (list_groups masque les désactivés). -->
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <h2 class="mr-auto text-h3 text-ln-gray-900">{{ selected.student_group_name || selected.name }}</h2>
          <template v-if="can('write:groups')">
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="openEdit">Modifier…</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="confirm = { kind: 'disable' }">Désactiver le groupe…</button>
          </template>
        </div>
        <div v-if="confirm?.kind === 'disable'" class="mb-4 rounded-md-ln border border-ln-gray-300 bg-white p-4" role="alertdialog">
          <p class="text-body-sm font-semibold text-ln-gray-900">Désactiver « {{ selected.student_group_name || selected.name }} » ?</p>
          <p class="mt-1 text-caption leading-relaxed text-ln-gray-500">
            Le groupe quitte les listes de l'année ; ses membres, ses enseignants et leur historique restent
            attachés au groupe désactivé. Rien n'est supprimé.
          </p>
          <div class="mt-3 flex gap-2">
            <button type="button" class="ln-btn-secondary" @click="confirm = null">Annuler</button>
            <button type="button" class="ln-btn-danger" :disabled="busy" @click="disableGroup">Désactiver le groupe</button>
          </div>
        </div>
        <!-- S2 — MANDAT-41, lot 39 : l'écran disait qu'un dépassement « ne se refuse pas » ; le serveur n'ajoute personne à un groupe plein.
             Un groupe déjà au-delà (une reprise) se signale, et se corrige. -->
        <StateBanner v-if="overCapacity" variant="warning"
                     :lead="'Effectif au-delà de la capacité déclarée : ' + selected.strength + ' pour ' + selected.max_strength + '.'">
          Ses membres y restent, mais le groupe ne reçoit plus personne : retirez des membres ou augmentez sa capacité.
          C'est la cause la plus fréquente d'un étudiant inscrit sans groupe (voir <router-link :to="{ name: 'enrollment' }" class="font-semibold text-ln-blue-600">les orphelins</router-link>).
        </StateBanner>

        <div class="mb-4 flex flex-wrap items-stretch gap-6 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-5 py-4">
          <div v-for="b in totals" :key="b.label" class="flex flex-col gap-0.5">
            <span class="tabular text-[20px] font-bold leading-tight" :class="b.tone">{{ b.value }}</span>
            <span class="text-caption text-ln-gray-500">{{ b.label }}</span>
          </div>
          <p class="ml-auto max-w-[320px] self-center text-caption leading-relaxed text-ln-gray-500">
            L'effectif compte les membres <b class="font-semibold">actifs</b>. Un étudiant désactivé
            reste membre du groupe — il est affiché, jamais retiré en silence.
          </p>
        </div>

        <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Membres du groupe</h4>
        <StateBanner v-if="partis" variant="warning" class="mb-3" lead="Encore dans le groupe." :text="partis" />
        <DenseTable :state="detailState === 'denied' ? 'loading' : detailState" :row-height="40"
                    :skeleton-widths="[56, 240, 140, 110]" max-height="360px"
                    :state-title="detailState === 'error' ? 'Lecture impossible' : 'Groupe vide'"
                    :state-message="detailState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun étudiant n’est rattaché à ce groupe. Le peuplement se fait depuis les inscriptions au programme.'"
                    @retry="loadDetail">
          <template #head>
            <tr>
              <th :class="headTh">N°</th>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh" class="!text-left">Matricule</th>
              <th :class="headTh" class="!text-left">État</th>
              <th :class="headTh"></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="s in members" :key="s.student" :class="s.active ? '' : 'text-ln-gray-500'">
              <td :class="bodyTd">{{ s.group_roll_number }}</td>
              <td :class="bodyTd" class="!text-left">{{ s.student_name }}</td>
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px] text-ln-gray-500">{{ s.student }}</td>
              <td :class="bodyTd" class="!text-left">
                <StatusPill :status="s.active ? 'valide' : 'brouillon'" :label="s.active ? 'Actif' : 'Désactivé'" />
                <!-- S1, lot 70 : « Actif » dit la place dans le groupe ; un démissionnaire s'y lisait actif, sans rien d'autre. -->
                <StatusPill v-if="statutADire(s)" class="ml-1.5" :status="SORTIES.has(s.academic_status) ? 'suspendue' : 'brouillon'" :label="statutADire(s)" />
              </td>
              <td :class="bodyTd">
                <!-- « Retirer du groupe » désactive (l'étudiant RESTE membre, historique) —
                     jamais « effacer ». Offert sur un membre actif seulement. -->
                <span v-if="can('write:groups') && s.active" class="inline-flex gap-1.5">
                  <button type="button" :disabled="busy"
                          class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                          @click="openTransfer(s)">Transférer…</button>
                  <button type="button" :disabled="busy"
                          class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                          @click="deactivateMember(s)">Retirer</button>
                </span>
                <!-- S1, lot 66 : le retour d'un membre désactivé ; l'éligibilité et la capacité restent jugées par le serveur. -->
                <button v-else-if="can('write:groups')" type="button" :disabled="busy" :aria-label="'Réintégrer ' + s.student_name"
                        class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        @click="reintegrer(s)">Réintégrer</button>
              </td>
            </tr>
          </template>
          <template #legend>
            <span>Un étudiant <b class="font-semibold text-ln-gray-900">désactivé</b> reste dans la liste : il a
              produit des présences et des notes. Le masquer ferait disparaître son historique du groupe.</span>
          </template>
        </DenseTable>

        <!-- MANDAT-12 (M1) : le transfert compose deux actes prouvés — ajout au groupe cible, puis
             retrait d'ici. L'étudiant reste membre DÉSACTIVÉ de ce groupe : son historique y reste. -->
        <div v-if="transferFor" class="mt-3 rounded-md-ln border border-ln-gray-300 bg-white p-4" role="dialog"
             aria-label="Transférer un étudiant">
          <p class="text-body-sm font-semibold text-ln-gray-900">Transférer {{ transferFor.student_name }}</p>
          <p class="mt-1 text-caption leading-relaxed text-ln-gray-500">
            L'étudiant est ajouté au groupe choisi, puis désactivé ici — il reste dans cette liste, avec ses
            présences et ses notes. S'il ne peut pas entrer dans le groupe choisi, l'écran dit pourquoi.
          </p>
          <label for="grp-transfer-to" class="mt-3 block text-body-sm font-semibold text-ln-gray-900">Groupe cible</label>
          <select id="grp-transfer-to" v-model="transferTo"
                  class="mt-2 h-11 w-full max-w-md rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900">
            <option value="" disabled>—</option>
            <!-- S2 — MANDAT-41, lot 39 : la liste mêlait les modules ; passer du TD d'un module à celui d'un autre fait perdre le premier. -->
            <optgroup v-for="l in transferTargets" :key="l.titre" :label="l.titre">
              <option v-for="g in l.groupes" :key="g.name" :value="g.name">{{ g.student_group_name || g.name }} · {{ placesDe(g) }}</option>
            </optgroup>
          </select>
          <div class="mt-3 flex gap-2">
            <button type="button" class="ln-btn-secondary" @click="transferFor = null">Annuler</button>
            <button type="button" class="ln-btn-primary" :disabled="!transferTo || busy" @click="transfer">Transférer</button>
          </div>
        </div>

        <h4 class="mb-2 mt-6 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Enseignants affectés</h4>
        <!-- S1 — MANDAT-39 (D-GESTION-AFFECTER-NOM-ANNONCE-01) : l'avertissement s'annonce quand il revient, après le
             retrait du dernier enseignant ; sa bordure n'est plus celle d'un bouton d'ajout. -->
        <div role="status" aria-live="polite">
          <div v-if="detailState === 'ready' && !instructors.length"
               class="flex items-start gap-3 rounded-md-ln border border-[#F3D9A6] bg-ln-warning-bg p-4 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <span class="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-ln-warning"></span>
            <p>
              <b class="font-semibold">Aucun enseignant n'est affecté à ce groupe.</b> Les séances peuvent
              être planifiées quand même — l'enseignant se choisit à la séance — mais aucune feuille de
              présence n'a de titulaire. Ce groupe figure dans les orphelins.
            </p>
          </div>
        </div>
        <!-- MANDAT-33 (Q-33-12, T23) : la liste et « + Affecter » sont rendues aussi sous l'avertissement — en
             `v-else-if`, un groupe sans enseignant n'offrait pas « + Affecter » et n'en recevait jamais. -->
        <div v-if="detailState === 'ready'" class="flex flex-wrap gap-2" :class="{ 'mt-3': !instructors.length && can('write:groups') }">
          <span v-for="i in instructors" :key="i.instructor"
                class="inline-flex items-center gap-2 rounded-sm-ln border border-ln-gray-300 px-3 py-1.5 text-caption">
            {{ i.instructor_name }}
            <span class="font-mono text-[11px] text-ln-gray-500">{{ i.instructor }}</span>
            <!-- D-FRONT-LARGEURS-ETROITES-01 : une cible de 24 px au moins. -->
            <button v-if="can('write:groups')" type="button" class="inline-flex h-6 w-6 items-center justify-center font-semibold text-ln-gray-500 hover:text-ln-error disabled:cursor-not-allowed disabled:text-ln-gray-400 disabled:hover:text-ln-gray-400"
                    :disabled="busy" :aria-label="'Retirer ' + i.instructor_name" @click="confirm = { kind: 'unassign', instructor: i }">×</button>
          </span>
          <!-- MANDAT-12 (M1) : S-7 rend les enseignants affectables — la liste vient du serveur. -->
          <button v-if="can('write:groups')" ref="boutonAffecter" type="button" class="ln-btn-secondary"
                  aria-label="Affecter un enseignant à ce groupe" :aria-expanded="assignOpen"
                  :aria-controls="assignOpen ? 'affecter-enseignant' : undefined" @click="openAssign">+ Affecter</button>
        </div>
        <div v-if="confirm?.kind === 'unassign'" class="mt-3 rounded-md-ln border border-ln-gray-300 bg-white p-4" role="alertdialog">
          <p class="text-body-sm font-semibold text-ln-gray-900">Retirer {{ confirm.instructor.instructor_name }} de ce groupe ?</p>
          <p class="mt-1 text-caption leading-relaxed text-ln-gray-500">
            Les séances déjà planifiées gardent leur enseignant ; les feuilles de présence à venir n'auront plus ce
            titulaire. Sa ligne de service, si elle existe, n'est pas touchée.
          </p>
          <div class="mt-3 flex gap-2">
            <button type="button" class="ln-btn-secondary" @click="confirm = null">Annuler</button>
            <button ref="boutonRetrait" type="button" class="ln-btn-danger" :disabled="busy" @click="unassign(confirm.instructor)">Retirer l'enseignant</button>
          </div>
        </div>
        <div v-if="assignOpen" id="affecter-enseignant" class="mt-3 overflow-hidden rounded-md-ln border border-ln-gray-300 bg-white" role="dialog"
             aria-label="Affecter un enseignant">
          <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div class="mr-auto">
              <h3 class="text-[14px] font-semibold text-ln-gray-900">Affecter un enseignant</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">
                Les enseignants actifs. Ceux qu'une ligne de service validée rattache à ce groupe ou à sa promotion
                viennent d'abord.
              </p>
            </div>
            <button type="button" class="ln-btn-secondary" @click="assignOpen = false">Fermer</button>
          </header>
          <BlockState v-if="assignableRes.state.value !== 'ready'" :state="assignableRes.state.value === 'denied' ? 'loading' : assignableRes.state.value"
                      :title="assignableRes.state.value === 'error' ? 'Lecture impossible' : 'Aucun enseignant actif'" :message="assignableRes.state.value === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun enseignant actif n’est enregistré.'"
                      :rows="4" :skeleton-widths="[220, 90, 160]" :row-height="36" class="m-4"
                      @retry="loadAssignable" />
          <ul v-else class="px-4 py-2">
            <li v-for="i in assignable" :key="i.instructor"
                class="flex items-center gap-3 border-b border-ln-gray-100 py-2 text-caption last:border-0">
              <span class="text-ln-gray-900">{{ i.instructor_name }}</span>
              <span class="font-mono text-[11px] text-ln-gray-500">{{ i.instructor }}</span>
              <span v-if="i.instructor_type" class="text-ln-gray-500">· {{ i.instructor_type }}</span>
              <StatusPill class="ml-auto" :status="i.has_service_line ? 'valide' : 'brouillon'"
                          :label="i.service_match === 'groupe' ? 'Ligne de service · ce groupe'
                            : i.service_match === 'promotion' ? 'Ligne de service · la promotion' : 'Sans ligne de service'" />
              <StatusPill v-if="i.assigned" status="propose" label="Déjà affecté" />
              <button v-else type="button" class="ln-btn-secondary !h-[28px] !px-3" :disabled="busy"
                      @click="assign(i)">Affecter</button>
            </li>
          </ul>
        </div>

        <!-- Le peuplement : éligibles à gauche du geste, rapport ligne à ligne
             après. C'est le seul acte de cet écran qui écrit. -->
        <div class="mt-6 overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="flex flex-wrap items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <div>
              <h3 class="text-[14px] font-semibold text-ln-gray-900">Peupler depuis les inscriptions</h3>
              <p class="mt-0.5 text-caption text-ln-gray-500">
                Les étudiants inscrits au programme, éligibles à ce groupe.
              </p>
            </div>
            <!-- C8 (VERDICT-MANDAT-12-PC1B) : le compte dit ce qu'on peut AJOUTER — les candidats qui
                 ne sont pas déjà membres —, ou ce qui est coché. -->
            <!-- S1, lot 66 : une promotion entière se cochait étudiant par étudiant. -->
            <button v-if="can('write:groups') && aCocher.length > 1" type="button" class="ln-btn-secondary ml-auto" :disabled="busy"
                    @click="toutCocher">{{ toutEstCoche ? 'Tout décocher' : 'Tout cocher' }}</button>
            <button v-if="can('write:groups')" type="button" class="ln-btn-primary" :class="{ 'ml-auto': aCocher.length < 2 }"
                    :disabled="!selectedStudents.length || busy"
                    @click="populate">
              Peupler · {{ selectedStudents.length || aCocher.length }} candidat{{ (selectedStudents.length || aCocher.length) > 1 ? 's' : '' }}
            </button>
          </header>
          <BlockState v-if="eligibleState !== 'ready'" :state="eligibleState === 'denied' ? 'loading' : eligibleState"
                      :title="eligibleState === 'error' ? 'Lecture impossible' : rienAPeupler[0]"
                      :message="eligibleState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : rienAPeupler[1]"
                      :rows="4" :skeleton-widths="[240, 140, 110]" :row-height="36" class="m-4"
                      @retry="loadEligible" />
          <div v-else class="px-4 py-3">
            <label v-for="s in eligible" :key="s.student"
                   class="flex cursor-pointer items-center gap-3 border-b border-ln-gray-100 py-2 text-caption last:border-0">
              <!-- C8 : les cases ne sont rendues qu'à qui peuple (règle 3) ; un lecteur lit la liste. -->
              <!-- MANDAT-33 (lot E, G4 constat 5) : inactives pendant le peuplement et sa relecture — les membres d'avant
                   la relecture ne comptent pas encore ceux qu'on vient d'ajouter, qui se recochaient. -->
              <input v-if="can('write:groups')" type="checkbox" class="h-4 w-4 accent-ln-blue-800"
                     :value="s.student" :checked="picked.has(s.student)"
                     :disabled="memberIds.has(s.student) || busy"
                     @change="togglePick(s.student, $event.target.checked)" />
              <span class="text-ln-gray-900">{{ s.student_name }}</span>
              <span class="font-mono text-[11px] text-ln-gray-500">{{ s.student }}</span>
              <span v-if="s.academic_level_label || s.academic_level" class="text-ln-gray-600">{{ s.academic_level_label || s.academic_level }}</span>
              <!-- MANDAT-10 : un candidat n'a pas d'état « actif » (`list_group_candidates` rend `eligible_via`) —
                   chaque candidat s'affichait « Désactivé » en branché. L'écran dit d'où vient l'éligibilité. -->
              <StatusPill class="ml-auto" :status="s.eligible_via === 'shared' ? 'propose' : 'valide'"
                          :label="s.eligible_via === 'shared' ? 'Tronc commun' : 'Inscrit à la filière'" />
              <StatusPill v-if="s.left_for" status="suspendue" :label="'Réorienté en « ' + s.left_for + ' »'" />
              <StatusPill v-else-if="statutADire(s)" :status="SORTIES.has(s.academic_status) ? 'suspendue' : 'brouillon'" :label="statutADire(s)" />
              <StatusPill v-if="memberIds.has(s.student)" status="propose" label="Déjà membre" />
              <StatusPill v-else-if="desactives.has(s.student)" status="brouillon" label="Désactivé ici" />
            </label>
          </div>
        </div>
      </section>

      <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez un groupe</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">
          Un groupe porte ses membres, ses enseignants et sa capacité. Le peuplement se fait groupe par
          groupe, depuis les inscriptions au programme.
        </p>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 4 · Groupes et peuplement.
 *
 * ⚠️ LES NOMS D'APPEL SONT RÉELS, lus dans le code serveur (voir `api/groups.js`).
 * Le branchement a montré que quatre-vingt-seize noms inventés donnaient zéro
 * correspondance : cette grappe est écrite contre les vraies fonctions.
 *
 * Trois choses que cet écran refuse de taire :
 *   — un étudiant DÉSACTIVÉ reste membre : il a produit des présences et des
 *     notes, le masquer ferait disparaître son historique ;
 *   — un effectif au-delà de la capacité est SIGNALÉ ; un groupe plein ne reçoit plus personne — mais il est
 *     la cause la plus fréquente d'un étudiant inscrit sans groupe ;
 *   — un groupe sans enseignant le dit en ambre : les séances se planifient quand
 *     même, aucune feuille de présence n'a de titulaire.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { WorkQueue, DenseTable, StatusPill, StateBanner, BatchReport, headTh, bodyTd } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import GroupForm from './groupes/GroupForm.vue';
import { listGroupPlans } from '../api/structure.js';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  getCohortOverview, getGroup, listGroupCandidates,
  createGroup, addStudentsToGroup, deactivateStudentsInGroup,
  updateGroup, setGroupDisabled, transferStudent,
  listAssignableInstructors, assignGroupInstructor, removeGroupInstructor,
  phraseRetraitMembres, phraseAffectationEnseignant, phraseRetraitEnseignant,
} from '../api/groups.js';
import { versionPerimee } from '../api/service.js';
import { useProgramScope } from '../composables/useProgramScope.js';
import ProgramPicker from './planning/ProgramPicker.vue';
// S2 — MANDAT-41, lot 6 (DEC-394).
import EtudiantsPartis from './groupes/EtudiantsPartis.vue';

const { can } = useSession();
const { params, year } = useAcademicContext();
const pending = ref('');
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture ; (D-FRONT-SUCCES-
// MUET-01) ce que le serveur n'a pas fait se dit (`sansEffet`).
const { jouer } = useActe(busy);
const sansEffet = ref('');
const report = ref(null);
const createOpen = ref(false);
const picked = reactive(new Set());
const selectedId = ref(null);

/**
 * LE BOUCHON DE FILIÈRE EST RETIRÉ.
 *
 * Il portait un nom de filière écrit en dur, envoyé à un vrai point d'entrée —
 * de la même famille qu'un chemin inventé. La source existe et elle est double :
 * la portée du lecteur quand elle est fixée, les options de structure sinon.
 * `useProgramScope` porte les deux, et le sélecteur affiche un LIBELLÉ quand la
 * portée est verrouillée — jamais un sélecteur grisé.
 */
const { program, label: programLabel, load: loadProgram } = useProgramScope();

// S1 — MANDAT-40, lot 18 (T4-08) : la liste ET les effectifs par type, d'une seule lecture (`list_groups` ne rendait que l'une).
const groupsRes = useResource(getCohortOverview, { isEmpty: (d) => !d?.groups?.length });
/**
 * ⚠️ UN SEUL APPEL DE DÉTAIL. La première version en faisait trois — le groupe,
 * ses membres, ses enseignants — et l'effectif d'en-tête pouvait cesser de
 * s'accorder avec la liste en dessous. `get_group` rend les trois ensemble, et
 * `active_count` est sommé sur `students` au serveur.
 */
const detailRes = useResource(getGroup, { isEmpty: (d) => !d });
const eligibleRes = useResource(listGroupCandidates, { isEmpty: (d) => !d?.length });

const groupsState = groupsRes.state;
const detailState = detailRes.state;
const eligibleState = eligibleRes.state;

const groups = computed(() => groupsRes.data.value?.groups || []);
const effectifs = computed(() => Object.entries(groupsRes.data.value?.totals_by_type || {}).map(([type, membres]) => ({
  type, membres, n: groups.value.filter((g) => (g.custom_group_type || 'Sans type') === type).length })));
// Revue adversariale MANDAT-12 (M4, O-5) : le détail est celui du groupe CHOISI, jamais celui du précédent —
// pendant le chargement de B, les enseignants de A ne s'affichent pas (et ne se retirent pas de B).
const detail = computed(() => (detailRes.data.value?.name === selectedId.value ? detailRes.data.value : null));
const members = computed(() => detail.value?.students || []);
const instructors = computed(() => detail.value?.instructors || []);
const eligible = computed(() => eligibleRes.data.value || []);
// S1 — MANDAT-40, lot 66 : les membres ACTIFS. Un désactivé comptait comme « Déjà membre » : retiré par erreur, il ne
// revenait par aucun geste, alors que `add_students_to_group` le réactive.
const memberIds = computed(() => new Set(members.value.filter((s) => s.active).map((s) => s.student)));
/* S1 — MANDAT-40, lot 70 : `get_group` et `list_group_candidates` rendent le statut académique (MANDAT-26, D3) ; aucun
 * écran ne le montrait. Une sortie (démission, exclusion, diplôme) ne retire personne de son groupe : c'est un geste. */
const SORTIES = new Set(['DEM', 'EXC', 'DIP']);
const statutADire = (s) => (s.academic_status && s.academic_status !== 'ACT' ? s.academic_status_label || s.academic_status : '');
const partis = computed(() => {
  const l = members.value.filter((s) => s.active && SORTIES.has(s.academic_status));
  if (!l.length) return '';
  return l.map((s) => `${s.student_name} (${statutADire(s)})`).join(', ')
    + (l.length > 1 ? ' ont quitté la formation : retirez-les pour qu’ils ne comptent plus dans l’effectif.' : ' a quitté la formation : « Retirer » pour ne plus compter cette personne dans l’effectif.');
});
/** Une liste vide a deux raisons, et l'écran disait toujours la seconde (lot 39) : après avoir peuplé le groupe, c'est la première. */
const rienAPeupler = computed(() => (memberIds.value.size
  ? ['Aucun étudiant à ajouter', 'Tous les étudiants inscrits à cette filière pour l’année sont déjà dans le groupe.']
  : ['Aucun étudiant éligible', 'Aucune inscription au programme ne correspond à cette année et à ce découpage. Ce n’est pas une erreur : la liste est vide.']));
const desactives = computed(() => new Set(members.value.filter((s) => !s.active).map((s) => s.student)));

const selected = computed(() => groups.value.find((g) => g.name === selectedId.value) || null);
const overCapacity = computed(() =>
  !!selected.value && selected.value.max_strength > 0 && selected.value.active_count > selected.value.max_strength);

const queueItems = computed(() => groups.value.map((g) => ({
  id: g.name,
  title: g.student_group_name || g.name,
  subtitle: g.max_strength
    ? membresDe(g) + ' sur ' + g.max_strength + ' · ' + nature(g)
    : membresDe(g) + ' · ' + nature(g),
  // ⚠️ Vocabulaire de StatusPill, pas celui de la file de travail : un statut
  // hors vocabulaire retombe en gris et affiche sa propre clé — trois lignes
  // affichaient littéralement « ok ».
  status: g.max_strength && g.active_count > g.max_strength ? 'suspendue' : 'valide',
  statusLabel: g.max_strength && g.active_count > g.max_strength ? 'Au-delà de la capacité' : 'Dans la capacité',
})));

const BASIS = { Batch: 'par promotion', Course: 'par module', Activity: 'par activité' };
const membresDe = (g) => g.active_count + ' membre' + (g.active_count > 1 ? 's' : '');
/** « TD · Algèbre » quand le groupe tient à un module ; son découpage sinon. */
const nature = (g) => [g.custom_group_type, (g.group_based_on === 'Course' || ['TD', 'TP'].includes(g.custom_group_type)) && g.course
  ? g.course : BASIS[g.group_based_on] || g.group_based_on].filter(Boolean).join(' · ');

/**
 * D-GROUPES-SOUSTITRE-VIDE-01 (MANDAT-12) : le sous-titre suit l'état — une filière
 * sans groupe ne dit plus « Chargement des groupes » pour toujours.
 */
const SUBTITLE = {
  loading: () => 'Chargement des groupes',
  empty: () => 'Aucun groupe · année ' + (year.value?.label || '—'),
  error: () => 'Les groupes n’ont pas pu être lus',
  denied: () => 'Lecture des groupes refusée',
};
const subtitle = computed(() => (SUBTITLE[groupsState.value]
  || (() => groups.value.length + ' groupe' + (groups.value.length > 1 ? 's' : '') + ' · année ' + (year.value?.label || '—')))());

/* ── MANDAT-12 (M1) — modifier, désactiver, transférer, affecter et retirer un enseignant ── */
const editOpen = ref(false);
const confirm = ref(null);
const transferFor = ref(null);
const transferTo = ref('');
const assignOpen = ref(false);
const assignableRes = useResource(listAssignableInstructors, { isEmpty: (d) => !d?.instructors?.length });
const assignable = computed(() => [...(assignableRes.data.value?.instructors || [])].sort((a, b) =>
  (b.service_match === 'groupe') - (a.service_match === 'groupe')
  || (b.has_service_line - a.has_service_line)
  || a.instructor_name.localeCompare(b.instructor_name)));
const memeUsage = (g, s) => g.custom_group_type === s.custom_group_type && (g.course || '') === (s.course || '');
const transferTargets = computed(() => {
  const ici = selected.value;
  const autres = groups.value.filter((g) => ici && g.name !== ici.name);
  const memes = autres.filter((g) => memeUsage(g, ici));
  return [{ titre: ici?.course ? 'Même type, même module' : 'Même type', groupes: memes }, { titre: 'Autres groupes : l’étudiant perd celui-ci', groupes: autres.filter((g) => !memes.includes(g)) }]
    .filter((l) => l.groupes.length);
});
const placesDe = (g) => membresDe(g) + (g.max_strength ? ' sur ' + g.max_strength + (g.active_count >= g.max_strength ? ', plein' : '') : '');
// C8 : les candidats qu'on peut ajouter — ceux qui ne sont pas déjà membres.
const addable = computed(() => eligible.value.filter((s) => !memberIds.value.has(s.student)));

// D-BACK-REECRITURE-SANS-VERSION-AUTRES-01 : le formulaire part d'UNE lecture, valeurs et version ensemble — la plus
// récente des deux que l'écran tient (la liste, le détail : ajouter un membre relit l'un et pas l'autre).
const enEdition = ref(null);
const editPerime = ref(false);
const editRelu = ref(false);
function openEdit() {
  createError.value = ''; editPerime.value = false; editRelu.value = false;
  const [liste, fiche] = [selected.value, detail.value];
  enEdition.value = fiche && String(fiche.modified || '') > String(liste?.modified || '') ? fiche : liste;
  editOpen.value = true;
  lireModules();
}
/** « Relire », après un 409 : le formulaire repart des valeurs et de la version enregistrées. */
async function relireEdition() {
  const { name } = enEdition.value;
  try {
    await jouer(async () => {
      const lu = await getGroup({ name });
      if (!editOpen.value || enEdition.value?.name !== name) return;
      createError.value = ''; editPerime.value = false; editRelu.value = true;
      enEdition.value = lu;
    }, loadGroups);
  } catch (e) { createError.value = e.message || 'Le groupe n’a pas pu être relu.'; }
}
async function submitEdit(values) {
  createError.value = '';
  const { name, modified } = enEdition.value;
  try {
    await jouer(async () => {
      await updateGroup({ name, values, modified });
      editOpen.value = false;
    }, loadGroups);
  } catch (e) {
    createError.value = e.message || 'Modification refusée.';
    editPerime.value = versionPerimee(e);
  }
}
/** `fn` rend la réponse de l'acte ; `after(out)` relit (et rend sa promesse) ; `muet(out)` dit ce qui n'a pas eu lieu. */
async function act(fn, after, muet = () => '') {
  actError.value = ''; pending.value = ''; sansEffet.value = '';
  const groupe = selectedId.value;
  // Relecture G4 (constat 8) : la phrase ne se dit que sous le groupe de l'acte — un autre choisi pendant l'acte
  // l'aurait reçue.
  try { await jouer(fn, async (out) => { if (selectedId.value === groupe) sansEffet.value = muet(out); await after(out); }); }
  catch (e) { actError.value = e.message || 'Acte refusé.'; }
}
function disableGroup() {
  const name = selectedId.value;
  act(() => setGroupDisabled({ name, disabled: 1 }),
    () => { confirm.value = null; selectedId.value = null; return loadGroups(); });
}
function openTransfer(s) { transferFor.value = s; transferTo.value = ''; }
function transfer() {
  const envoi = { from_group: selectedId.value, to_group: transferTo.value, student: transferFor.value.student };
  act(() => transferStudent(envoi),
    () => { transferFor.value = null; return relireMembres(); });
}
function loadAssignable() { return selectedId.value ? assignableRes.load({ group: selectedId.value }) : undefined; }
function openAssign() { assignOpen.value = !assignOpen.value; if (assignOpen.value) loadAssignable(); }
// S1 — MANDAT-39 : le « × » cliqué part avec l'enseignant retiré ; le focus perdu revient à « + Affecter » — ou, si le
// retrait est refusé, au bouton de la confirmation, restée ouverte.
const boutonAffecter = ref(null);
const boutonRetrait = ref(null);
async function rendreFocus() {
  await nextTick();
  if (!document.activeElement || document.activeElement === document.body) (confirm.value ? boutonRetrait : boutonAffecter).value?.focus();
}
function assign(i) {
  const group = selectedId.value;
  act(() => assignGroupInstructor({ group, instructor: i.instructor }),
    () => Promise.all([loadDetail(), loadAssignable()]),
    (out) => phraseAffectationEnseignant(out, i.instructor_name));
}
function unassign(i) {
  const group = selectedId.value;
  return act(() => removeGroupInstructor({ group, instructor: i.instructor }),
    () => { confirm.value = null; return loadDetail(); },
    (out) => phraseRetraitEnseignant(out, i.instructor_name)).then(rendreFocus);
}

const totals = computed(() => {
  const g = selected.value;
  if (!g) return [];
  return [
    { value: g.active_count, label: 'Membres actifs', tone: 'text-ln-gray-900' },
    { value: g.max_strength || '—', label: 'Capacité déclarée',
      tone: overCapacity.value ? 'text-ln-warning' : 'text-ln-gray-900' },
    { value: instructors.value.length, label: 'Enseignants affectés',
      tone: instructors.value.length ? 'text-ln-gray-900' : 'text-ln-warning' },
  ];
});

function notBuilt(what) { pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré."; }

/* ── Actes BRANCHÉS (M2 g4) — création, peuplement, retrait de membre. ── */
const selectedStudents = computed(() => [...picked]);
function togglePick(student, on) { if (on) picked.add(student); else picked.delete(student); }
// S2 — MANDAT-41, lot 39 : « Tout cocher » prenait aussi qui a quitté la formation, ou la filière ; la page demandait ensuite de l'en retirer. La ligne reste
// dans la liste (Q-26-2 : le statut se dit, il ne filtre pas) et se coche à la main.
const aCocher = computed(() => addable.value.filter((s) => !SORTIES.has(s.academic_status) && !s.left_for));
const toutEstCoche = computed(() => aCocher.value.length > 0 && aCocher.value.every((s) => picked.has(s.student)));
function toutCocher() {
  const cocher = !toutEstCoche.value;
  aCocher.value.forEach((s) => togglePick(s.student, cocher));
}
const createError = ref('');
function openCreate() { pending.value = ''; actError.value = ''; createError.value = ''; createOpen.value = true; lireModules(); }
// S1 — MANDAT-40, lot 43 : les modules que la filière porte, lus à l'ouverture du formulaire.
const modules = ref(null);
const modulesErreur = ref('');
async function lireModules() {
  const filiere = program.value;
  modules.value = null; modulesErreur.value = '';
  try {
    const lu = (await listGroupPlans({ program: filiere, academic_year: params.value.academic_year }))?.modules || [];
    if (program.value === filiere) modules.value = lu;
  } catch (e) { if (program.value === filiere) modulesErreur.value = 'Les modules ne se lisent pas : ' + (e.message || 'réessayez.'); }
}
/**
 * La vue-parente AJOUTE les clés de contexte (`program`, `academic_year`) aux
 * champs émis par le formulaire — le formulaire ne fabrique aucune clé de contexte.
 */
async function submitGroup(values) {
  createError.value = '';
  const envoi = { ...values, program: program.value, academic_year: params.value.academic_year };
  try {
    await jouer(async () => {
      await createGroup(envoi);
      createOpen.value = false;
    }, loadGroups);
  } catch (e) { createError.value = e.message || 'Création refusée.'; }
}

function populate() {
  if (!selectedStudents.value.length) { actError.value = ''; sansEffet.value = ''; pending.value = 'Cochez au moins un candidat à ajouter.'; return undefined; }
  return ajouter(selectedStudents.value);
}
const reintegrer = (s) => ajouter([s.student]);
// S1, lot 66 : après un ajout ou un retrait, les effectifs de la liste se relisent aussi — l'écran disait « 0 membre » sous
// deux membres, jusqu'au rechargement de la page.
const relireMembres = () => Promise.all([loadDetail(), loadGroups(), loadEligible()]);
async function ajouter(students) {
  actError.value = ''; pending.value = ''; sansEffet.value = '';
  const group = selectedId.value;
  try {
    await jouer(async () => {
      const rapport = await addStudentsToGroup({ group, students });
      if (selectedId.value === group) report.value = rapport;
      picked.clear();
    }, relireMembres);
  } catch (e) { actError.value = e.message || 'Peuplement refusé.'; }
}

async function deactivateMember(s) {
  actError.value = ''; pending.value = ''; sansEffet.value = '';
  const group = selectedId.value;
  try {
    await jouer(() => deactivateStudentsInGroup({ group, students: [s.student] }), async (out) => {
      if (selectedId.value === group) sansEffet.value = phraseRetraitMembres(out, () => s.student_name || s.student);
      await relireMembres();
    });
  } catch (e) { actError.value = e.message || 'Retrait refusé.'; }
}

// O-5 (MANDAT-12) : sans filière, aucun chargement — une demande sans `program` rend TOUS les groupes.
function loadGroups() { return program.value ? groupsRes.load({ academic_year: params.value.academic_year, program: program.value }) : undefined; }
/**
 * ⚠️ `include_inactive: 1` : un membre désactivé RESTE au groupe, avec son rang.
 * Le masquer ferait croire qu'il a été retiré, et l'écran dit précisément le
 * contraire — « retirer du groupe », pas « effacer ».
 */
function loadDetail() {
  return selectedId.value ? detailRes.load({ name: selectedId.value, include_inactive: 1 }) : undefined;
}

/**
 * ⚠️ Signature EXACTE de `student_group.get_students` : `academic_year` et
 * `group_based_on` sont obligatoires, dans cet ordre. Passer autre chose fait
 * lever le serveur — et c'est ce genre d'écart que l'invention de noms cachait.
 *
 * ⚠️ `academic_year` VIENT DU CONTEXTE, jamais du libellé.
 *
 * La première version passait `year.label` (« 2026-2027 ») là où le contexte
 * envoie `year.id` (« AY-2026 ») : deux valeurs sous le même nom de paramètre,
 * dans la même application. Et le défaut aurait été SILENCIEUX — cette fonction
 * rend `[]` quand rien ne correspond, donc le panneau aurait affiché
 * « Aucun étudiant éligible », un état vide parfaitement crédible, sur l'écran
 * qui écrit.
 *
 * ⚠️ MAIS ON NE PEUT PAS ÉPANDRE `params` NON PLUS.
 *
 * Le contexte porte `{ academic_year, term }` ; cette signature n'a pas de
 * paramètre `term` — son optionnel s'appelle `academic_term`. Épandre envoyait
 * donc une clé hors signature : soit elle est filtrée et le semestre est perdu
 * en silence, soit c'est une erreur au branchement. Le nom se mappe, il ne se
 * devine pas.
 *
 * ⚠️ ET LE SEMESTRE N'EST PAS TRANSMIS, avec son motif.
 *
 * `academic_term` filtrerait les INSCRIPTIONS AU PROGRAMME par semestre — or une
 * inscription au programme est annuelle, comme le groupe et comme la répartition
 * (lot 6). Passer un semestre à un objet annuel ne rendrait rien, et rendrait
 * `[]` : le même vide crédible que ci-dessus, par l'autre bout. Si un groupe peut
 * être semestriel, c'est une question ouverte au relevé — pas un paramètre qu'on
 * ajoute pour voir.
 */
/**
 * ⚠️ UN SEUL PARAMÈTRE : le groupe. `list_group_candidates(group)` tranche
 * l'éligibilité au serveur — « source unique, indépendante des System Defaults
 * vendor ». La première version passait l'année et le découpage pour dériver
 * l'éligibilité elle-même : elle aurait divergé de la règle serveur dès le
 * premier cas de tronc commun.
 */
function loadEligible() {
  return selectedId.value ? eligibleRes.load({ group: selectedId.value }) : undefined;
}

onMounted(async () => { await loadProgram(); loadGroups(); });

/**
 * ⚠️ Même exposition qu'à l'écran des inscriptions : sans remise à zéro, un
 * groupe sélectionné survivait au changement d'année. Si son nom existe encore
 * dans la nouvelle, l'observateur ne se déclenche pas — et membres, enseignants
 * et éligibles restent ceux de l'année précédente, sans que rien ne le dise.
 */
watch([params, program], () => { selectedId.value = null; editOpen.value = false; loadGroups(); });
watch(groups, (g) => { if (g.length && !selectedId.value) selectedId.value = g[0].name; });
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : la sélection d'étudiants à peupler appartient au groupe ouvert — elle ne
// survit plus au changement de groupe, ni donc de contexte (qui ferme le groupe). Le message d'un acte non plus.
watch(selectedId, () => {
  confirm.value = null; transferFor.value = null; assignOpen.value = false;
  picked.clear(); sansEffet.value = '';
  report.value = null;   // lot 25 : le rapport d'un groupe ne reste pas sous un autre
  loadDetail(); loadEligible();
}, { immediate: true });
</script>

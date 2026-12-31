<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">Groupes · <b class="font-semibold text-ln-gray-900">Inscriptions</b></p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Inscriptions administratives</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <router-link :to="{ name: 'groups' }" class="ln-btn-secondary">Groupes</router-link>
    </header>

    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <button v-for="t in tabs" :key="t.key" type="button"
              class="inline-flex h-[30px] items-center gap-1.5 rounded-sm-ln border px-3 text-caption font-medium"
              :class="t.key === tab ? 'border-ln-blue-900 bg-ln-blue-900 font-semibold text-white' : 'border-ln-gray-300 text-ln-gray-700'"
              @click="tab = t.key">{{ t.label }}<span v-if="t.count" class="tabular opacity-70">{{ t.count }}</span></button>
    </div>

    <!-- MANDAT-14 (G-M1, C4) : les inscriptions aux MHC, à statuer (étape 5). -->
    <MhcPanel v-if="tab === 'mhc'" />

    <!-- S1 — MANDAT-40, lot 3 (C-11, C-12) : le guichet d'un étudiant existant. -->
    <GuichetPanel v-else-if="tab === 'guichet'" />
    <!-- S1 — MANDAT-40, lot 4 (B-8) : les choix de parcours. -->
    <ChoixPanel v-else-if="tab === 'choix'" />
    <!-- S1 — MANDAT-40, lot 15 (T4-03) : retours de congé, passages délibérés, réorientés. -->
    <ReinscriptionPanel v-else-if="tab === 'reinscriptions'" />

    <!-- ══ Une inscription et son rapport ligne à ligne ══════════════════ -->
    <template v-else-if="tab === 'report'">
      <StateBanner variant="info" lead="Une inscription est une cascade, pas un acte.">
        Étudiant, inscription au programme, inscription pédagogique, compte utilisateur, rattachement
        aux groupes. Chaque étape réussit ou échoue seule — le <b class="font-semibold">succès partiel
        est courant ici</b>, pas exceptionnel. Le rapport dit ce qui est passé et ce qui ne l'est pas.
      </StateBanner>

      <!-- ⚠️ Les cinq états, ici comme partout. Sans cette branche, un vide, une
           erreur ou un refus laissaient la zone blanche — ET LE SIGNALEMENT DU
           BADGE AVEC, qui est la raison d'être de cet onglet. -->
      <BlockState v-if="reportShownState !== 'ready'"
                  :state="reportShownState === 'denied' ? 'loading' : reportShownState"
                  :title="reportShownState === 'error' ? 'Lecture impossible' : 'Aucune inscription à afficher'"
                  :message="reportShownState === 'error'
                    ? shownLog ? 'Ce journal d’inscription n’a pas pu être lu.' : 'La file des reprises n’a pas pu être lue. Réessayez.'
                    : 'Aucune inscription en échec : la file des reprises est vide. Cet onglet s’ouvre sur le dernier journal qu’elle désigne.'"
                  :rows="5" :skeleton-widths="[24, 240, 200]" :row-height="40"
                  @retry="shownLog ? loadReport() : loadReplays()">
        <template #action>
          <button type="button" class="ln-btn-secondary" @click="tab = 'replay'">Voir les reprises</button>
        </template>
      </BlockState>

      <BatchReport v-else-if="report" :title="'Inscription de ' + report.student_name"
                   :report="reportContract" :retryable="false"
                   ok-label="étapes passées" ko-label="non abouties"
                   :footnote="report.partial_message + ' La reprise se fait depuis l’onglet dédié.'" />

      <!-- ⚠️ T2 — L'INSCRIPTION NE CRÉE PAS LE BADGE D'ACCÈS.
           Sans cette phrase, le gestionnaire croit l'étudiant opérationnel : il
           est inscrit, il a un compte, et il reste à la porte. -->
      <div v-if="report && report.badge && !report.badge.created"
           class="mt-4 flex items-start gap-3 rounded-md-ln border border-[#F3D9A6] bg-ln-warning-bg p-4 text-body-sm leading-relaxed text-[var(--ln-warning-ink)]">
        <svg class="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-ln-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M7 10h4M7 14h7" /></svg>
        <p>
          <b class="font-semibold">L'inscription ne crée pas le badge d'accès.</b>
          Le dossier {{ report.student_name }} est inscrit et dispose de ses cours, mais la personne
          <b class="font-semibold">ne franchira aucun portique</b> tant que le badge n'a pas été émis
          par le service compétent. Ce n'est pas un défaut de cette cascade : le badge n'en fait pas
          partie. C'est écrit ici parce que rien d'autre ne le dirait, et qu'un étudiant qu'on croit
          opérationnel se présente au cours.
        </p>
      </div>

      <div v-if="report" class="mt-4 flex flex-wrap gap-2">
        <button type="button" class="ln-btn-secondary" @click="tab = 'replay'">Voir les reprises</button>
        <button type="button" class="ln-btn-secondary" @click="notBuilt('Émission du badge')">Signaler au service des badges</button>
      </div>

      <!-- Le refus disciplinaire : expliqué, pas affiché comme une erreur. -->
      <section v-if="refusedLog" class="mt-6">
        <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
          Une inscription refusée, et pourquoi
        </h4>
        <BatchReport v-if="refusedState === 'ready' && refused"
                     :title="'Inscription de ' + refused.student_name"
                     :report="refusedContract" :retryable="false"
                     ok-label="étapes passées" ko-label="non abouties"
                     :footnote="refused.partial_message" />
        <p v-else class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-caption text-ln-gray-500">
          Chargement du journal rejeté.
        </p>
        <p class="mt-3 max-w-3xl text-caption leading-relaxed text-ln-gray-500">
          Un étudiant sous <b class="font-semibold text-ln-gray-900">période disciplinaire active</b> ne
          reçoit aucune inscription. L'écran l'explique — l'acte, la catégorie, les dates — et ne
          présente pas un message d'erreur : il n'y a pas de défaut à corriger, il y a une règle qui
          s'applique. Le motif de la sanction, lui, reste dans son dossier.
        </p>
      </section>
    </template>

    <!-- ══ Les reprises ═══════════════════════════════════════════════════ -->
    <template v-else-if="tab === 'replay'">
      <StateBanner variant="warning" lead="La reprise réutilise ce qui existe déjà.">
        Rejouer une inscription partielle ne recrée ni l'étudiant, ni son inscription au programme :
        elle reprend la cascade là où elle s'est arrêtée. <b class="font-semibold">Aucune
        duplication</b> — c'est écrit dans la fonction serveur.
      </StateBanner>

      <!-- C-4 (MANDAT-10) : l'encart « cet écran n'est pas branché » est retiré — la reprise est branchée
           (`enrollment_mgmt.replay_enrollment`, GA/SM) et le bouton n'est rendu qu'à qui la porte. -->
      <!-- Revue adversariale (MANDAT-20) : en ERREUR, le bloc dit l'erreur et la phrase du serveur — pas la phrase de
           l'état vide. Avec un titre fixe, « Aucune inscription à reprendre » s'affichait sur fond rouge : une panne
           passait pour une file vide (même défaut que CohortResultsPanel avant le lot 7 bis). -->
      <DenseTable class="mt-4" :state="replayState === 'denied' ? 'loading' : replayState" :row-height="44"
                  :skeleton-widths="[150, 260, 140, 130]" max-height="none"
                  :state-title="replayBloc.title"
                  :state-message="replayBloc.message"
                  @retry="loadReplays">
        <template #head>
          <tr>
            <th :class="headTh" class="!text-left">Journal</th>
            <th :class="headTh" class="!text-left">Étudiant et cause</th>
            <th :class="headTh" class="!text-left">État du journal</th>
            <th :class="headTh" class="!text-left">Reprise</th>
          </tr>
        </template>
        <template #body>
          <tr v-for="r in replays" :key="r.id" class="hover:bg-ln-gray-50">
            <td :class="bodyTd" class="!text-left">
              <button type="button" class="font-mono text-[11.5px] text-ln-blue-600"
                      @click="pickedLog = r.id; tab = 'report'">{{ r.id }}</button>
            </td>
            <!-- C4 (PC1B) : la cause passe à la ligne — sur une ligne, elle poussait « État » hors du cadre. -->
            <td :class="bodyTd" class="!h-auto min-w-[320px] max-w-[560px] !whitespace-normal !py-2 !text-left leading-snug">
              <b class="font-semibold">{{ r.title }}</b>
              <span class="ml-1.5 text-caption text-ln-gray-500">{{ r.subtitle }}</span>
            </td>
            <td :class="bodyTd" class="!text-left"><StatusPill :status="r.status" :label="r.log_status" /></td>
            <td :class="bodyTd" class="!text-left">
              <!-- Règle 3 : la reprise est un acte du gestionnaire académique (garde serveur GA/SM) —
                   le bouton n'existe pas pour les autres lecteurs, il n'est pas grisé. -->
              <!-- C4 (PC1B) : les deux actes passent à la ligne plutôt que de pousser la colonne « État ». -->
              <span v-if="can('write:groups')" class="flex flex-wrap gap-1.5">
                <button type="button"
                        class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 px-2.5 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        :aria-label="'Rejouer l’inscription ' + r.id" :disabled="busy"
                        @click="runReplay(r.id)">Rejouer…</button>
                <!-- MANDAT-12 (M7) : un PARTIEL dont l'étudiant existe se complète par la seule partie
                     pédagogique (modules, groupes) — idempotente, sans recréer ni l'étudiant ni son inscription. -->
                <button v-if="r.log_status === 'En attente' && r.student" type="button"
                        class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 px-2.5 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        aria-label="Compléter les inscriptions pédagogiques" :disabled="busy"
                        @click="pedagogicalFor = r">Compléter…</button>
              </span>
              <span v-else class="text-caption text-ln-gray-500">Reprise par la scolarité</span>
            </td>
          </tr>
        </template>
        <template #legend>
          <span>Un journal <b class="font-semibold text-ln-gray-900">rejeté</b> a été arrêté avant toute
            écriture : rien n'est à défaire. Un journal <b class="font-semibold text-ln-gray-900">partiel</b>
            a créé l'étudiant — c'est celui-là que la reprise complète.</span>
          <!-- Revue adversariale (MANDAT-20) : la liste est demandée à LISTE_LIMITE lignes ; pleine, elle le dit —
               une troncature muette passe pour « tout est là ». -->
          <span v-if="replays.length >= LISTE_LIMITE" class="font-semibold text-ln-gray-900">{{ LISTE_LIMITE }} journaux
            affichés au plus : il peut y en avoir d'autres. Un journal repris quitte la file.</span>
        </template>
      </DenseTable>

      <!-- La confirmation, HORS du tableau (C4) : elle ne l'élargit pas. -->
      <div v-if="pedagogicalFor" class="mt-3 rounded-md-ln border border-ln-gray-300 bg-white p-4" role="alertdialog"
           aria-labelledby="pedagogique-titre">
        <p id="pedagogique-titre" class="text-body-sm font-semibold text-ln-gray-900">Compléter les inscriptions pédagogiques de {{ pedagogicalFor.student }} ?</p>
        <p class="mt-1 text-caption leading-relaxed text-ln-gray-500">
          Les inscriptions aux modules et aux groupes manquantes sont posées ; celles qui existent sont laissées telles
          quelles. L'étudiant et son inscription au programme ne sont pas recréés. Le compte et le badge ne relèvent pas
          de cet acte.
        </p>
        <div class="mt-3 flex gap-2">
          <button type="button" class="ln-btn-secondary" @click="pedagogicalFor = null">Annuler</button>
          <button type="button" class="ln-btn-primary" :disabled="busy" @click="runPedagogical(pedagogicalFor)">Compléter</button>
        </div>
      </div>

      <!-- MANDAT-20 (L4-G, E5 ; D7) : LES REFUS DU PONT DE L'ADMISSION — les envois refusés AVANT la cascade (S-16),
           rejoués une fois la cause corrigée au campus. La table n'existe que pour qui reprend (`write:groups` : GA,
           SM) ; sa lecture est gardée par ce même rôle au serveur, d'où un refus gardé LOCAL : il ne remplace pas la
           page des inscriptions pour un lecteur qui n'a pas l'acte. -->
      <section v-if="can('write:groups')" class="mt-6" data-guichet="refus-du-pont">
        <!-- Critique de design (10/12) : le titre porte le compte — sous l'état vide de la file des reprises, qui domine la
             page, une ligne à rejouer passait pour « rien à faire ». -->
        <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
          Refus du pont de l’admission<span v-if="refusals.length" class="tabular ml-2 rounded-full bg-ln-gray-100 px-2 py-0.5 text-ln-gray-700">{{ refusals.length }}</span>
        </h4>
        <!-- Critique de design (10/12) : une issue qui nomme un journal de la cascade l'OUVRE — le rapport ligne à ligne est
             l'onglet voisin, et le bandeau seul laissait le gestionnaire le chercher. Un journal du pont (refus avant la
             cascade) n'est pas un rapport : pas de lien. -->
        <StateBanner v-if="refusalIssue" :variant="refusalIssue.variant" :lead="refusalIssue.lead">
          {{ refusalIssue.text }}
          <button v-if="refusalIssue.cascade" type="button" class="ml-1 font-semibold underline underline-offset-2"
                  @click="pickedLog = refusalIssue.cascade; tab = 'report'">Voir le rapport de la cascade</button>
        </StateBanner>
        <!-- Revue adversariale (MANDAT-20) : en erreur, le titre et la phrase sont ceux de l'erreur (voir la table du haut). -->
        <DenseTable class="mt-2" :state="refusalsState === 'denied' ? 'loading' : refusalsState" :row-height="44"
                    :skeleton-widths="[150, 260, 140, 110]" max-height="none"
                    :state-title="refusalsBloc.title"
                    :state-message="refusalsBloc.message"
                    @retry="loadRefusals">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Journal</th>
              <th :class="headTh" class="!text-left">Dossier et cause</th>
              <th :class="headTh" class="!text-left">État du journal</th>
              <th :class="headTh" class="!text-left">Rejeu</th>
            </tr>
          </template>
          <template #body>
            <!-- Critique de design (10/12) : la ligne dont la confirmation est ouverte se distingue — la fenêtre est sous
                 le tableau, loin du bouton cliqué. -->
            <tr v-for="r in refusals" :key="r.id"
                :class="replayFor && replayFor.id === r.id ? 'bg-ln-blue-100/40' : 'hover:bg-ln-gray-50'">
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px]">{{ r.id }}</td>
              <td :class="bodyTd" class="!h-auto min-w-[320px] max-w-[560px] !whitespace-normal !py-2 !text-left leading-snug">
                <b class="font-semibold">{{ r.title }}</b>
                <span class="ml-1.5 text-caption text-ln-gray-500">{{ r.subtitle }}</span>
              </td>
              <td :class="bodyTd" class="!text-left"><StatusPill :status="r.status" :label="r.log_status" /></td>
              <td :class="bodyTd" class="!text-left">
                <!-- Le serveur décide (garde GA/SM de l'acte) ; ici, le bouton n'existe que dans une section que seul
                     le droit ouvre, et il se tait pendant l'appel. -->
                <button v-if="r.replayable" type="button"
                        class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 px-2.5 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                        :aria-label="'Rejouer l’envoi du dossier ' + r.title"
                        :disabled="replaying" @click="replayFor = r">Rejouer…</button>
                <span v-else class="text-caption text-ln-gray-500">Sans reprise</span>
              </td>
            </tr>
          </template>
          <template #legend>
            <span>Un refus du pont a été arrêté <b class="font-semibold text-ln-gray-900">avant la cascade</b> : rien
              n’est écrit au campus. Le rejeu retraite l’envoi reçu, tel quel — corriger la cause d’abord.</span>
            <span v-if="refusals.length >= LISTE_LIMITE" class="font-semibold text-ln-gray-900">{{ LISTE_LIMITE }} refus
              affichés au plus : il peut y en avoir d’autres. Un rejeu traité quitte le guichet.</span>
          </template>
        </DenseTable>

        <!-- La confirmation (Q8), HORS du tableau, avec son propre « Annuler ». -->
        <div v-if="replayFor" class="mt-3 rounded-md-ln border border-ln-gray-300 bg-white p-4" role="alertdialog"
             aria-labelledby="rejeu-pont-titre">
          <p id="rejeu-pont-titre" class="text-body-sm font-semibold text-ln-gray-900">Rejouer l’envoi du dossier {{ replayFor.title }} ?</p>
          <p class="mt-1 text-caption leading-relaxed text-ln-gray-500">
            Le contenu reçu de l’admission est retraité tel quel, sous le client du pont qui l’avait envoyé. Si la
            cause (code catalogue du programme, niveau, année, personne) n’est pas corrigée au campus, le même refus
            revient. Rien n’est dupliqué : un dossier déjà inscrit est lu, pas réinscrit.
          </p>
          <div class="mt-3 flex gap-2">
            <button type="button" class="ln-btn-secondary" @click="replayFor = null">Annuler</button>
            <button type="button" class="ln-btn-primary" :disabled="replaying" @click="runAdmissionReplay(replayFor)">Rejouer</button>
          </div>
        </div>
      </section>
    </template>

    <!-- ══ Les orphelins ══════════════════════════════════════════════════ -->
    <template v-else>
      <!-- S1 — MANDAT-40, lot 3 : le serveur ne connaît que les retraits à reporter dans Moodle ; l'écran ne promet plus
           les étudiants sans groupe ni les groupes sans enseignant, que rien ne lit. -->
      <StateBanner variant="info" lead="Un retrait ne passe pas tout seul dans Moodle.">
        Un étudiant retiré d'un module garde son accès au cours Moodle tant que personne ne l'y retire. Cette liste dit
        ce qui reste à faire là-bas.
      </StateBanner>

      <BlockState v-if="orphansState !== 'ready'" :state="orphansState === 'denied' ? 'loading' : orphansState"
                  :title="orphansState === 'error' ? 'La liste ne se lit pas' : 'Aucun orphelin'"
                  :message="orphansState === 'error' ? orphansRes.error.value?.message : 'Aucun retrait de module n’attend d’être reporté dans Moodle.'"
                  :rows="4" :skeleton-widths="[210, 260, 140]" :row-height="42"
                  @retry="loadOrphans">
        <template #action>
          <router-link :to="{ name: 'groups' }" class="ln-btn-secondary">Retour aux groupes</router-link>
        </template>
      </BlockState>

      <section v-for="fam in orphanFamilies" v-else :key="fam.key"
               class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200 last:mb-0">
        <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
          <span class="text-[14px] font-semibold text-ln-gray-900">{{ fam.title }}</span>
          <span class="min-w-0 flex-1 text-caption leading-snug text-ln-gray-500">{{ fam.description }}</span>
          <span class="tabular flex-shrink-0 rounded-full bg-ln-gray-100 px-2.5 py-0.5 text-caption font-bold text-ln-gray-700">
            {{ (fam.items || []).length }}
          </span>
        </header>
        <p v-if="!(fam.items || []).length" class="px-4 py-4 text-caption text-ln-gray-500">
          Aucun cas de cette nature.
        </p>
        <div v-for="o in fam.items" :key="o.id"
             class="flex min-h-[42px] flex-wrap items-center gap-3 border-b border-ln-gray-100 px-4 py-2 text-body-sm last:border-0">
          <span class="font-semibold text-ln-gray-900">{{ o.subject }}</span>
          <span class="min-w-0 flex-1 text-caption text-ln-gray-500">{{ o.detail }}</span>
          <span class="flex flex-shrink-0 items-center gap-3">
            <StatusPill :status="o.status" :label="o.status_label" />
          </span>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
/**
 * Grappe 4 · Inscriptions administratives — trois onglets : le rapport d'une
 * inscription, les reprises, les orphelins.
 *
 * ⚠️ T2 — L'INSCRIPTION NE CRÉE PAS LE BADGE D'ACCÈS. C'est la contrainte
 * centrale de cet écran : sans la dire, le gestionnaire croit l'étudiant
 * opérationnel, et l'étudiant se présente au portique. Elle est portée par un
 * encart ambre attaché au rapport, pas par une note de bas de page.
 *
 * ⚠️ Un étudiant sous période disciplinaire active NE REÇOIT AUCUNE INSCRIPTION.
 * L'écran EXPLIQUE le refus — acte, catégorie, dates — au lieu d'afficher une
 * erreur : il n'y a pas de défaut à corriger, il y a une règle qui s'applique.
 * Le motif de la sanction reste dans son dossier.
 *
 * ⚠️ La reprise EST branchée (`enrollment_mgmt.replay_enrollment`, garde GA/SM) et
 * son bouton n'est rendu qu'à qui la porte (règle 3). La lecture du journal est
 * pure (`get_enrollment_log`, paramètre `integration_log`) ; après une reprise,
 * l'écran RELIT le journal — qui fait foi — au lieu d'afficher le résultat brut
 * de la cascade (FORMES, MANDAT-10 C-2/C-3/C-4).
 */
import { computed, onMounted, ref, watch } from 'vue';
import { DenseTable, StatusPill, StateBanner, BatchReport, headTh, bodyTd } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  getEnrollmentLog, listAdmissionRefusals, listIncompleteEnrollments, listMoodleOrphans, replayAdmissionInscription,
  replayEnrollment, runPedagogicalEnrollment,
} from '../api/groups.js';
import MhcPanel from './groupes/MhcPanel.vue';
import GuichetPanel from './inscriptions/GuichetPanel.vue';
import ChoixPanel from './inscriptions/ChoixPanel.vue';
import ReinscriptionPanel from './inscriptions/ReinscriptionPanel.vue';

const { can } = useSession();
const { params } = useAcademicContext();
const pending = ref('');
// `?onglet=mhc` ouvre l'onglet des MHC (lien depuis la file de travail, preuves du lot 6).
const tab = ref(new URLSearchParams(location.search).get('onglet') || 'report');

/**
 * ⚠️ L'écran LIT un journal ; il ne rejoue pas la cascade.
 *
 * La première version affichait le rapport en appelant
 * `create_student_from_applicant` — l'acte qui CRÉE l'étudiant, son inscription,
 * son compte, ses rattachements — au chargement de la page, avec des identifiants
 * de candidat de mon invention. Ouvrir cet écran aurait tenté de créer deux
 * étudiants au branchement.
 *
 * Un écran qui montre le résultat d'un acte doit lire cet acte. La règle valait
 * pour les noms de points d'entrée ; elle vaut pour les verbes.
 */
const reportRes = useResource(getEnrollmentLog, { isEmpty: (d) => !d });
const replayRes = useResource(listIncompleteEnrollments);
const orphansRes = useResource(listMoodleOrphans, { isEmpty: (d) => !d?.families?.some((f) => f.items?.length) });

const reportState = reportRes.state;

const replayState = replayRes.state;
const orphansState = orphansRes.state;

const report = computed(() => reportRes.data.value || null);
const replays = computed(() => replayRes.data.value?.items || []);

/** Le journal montré : celui qu'on sélectionne, sinon le premier de la file. */
const pickedLog = ref(null);
const shownLog = computed(() => pickedLog.value || replays.value[0]?.id || null);

/**
 * Le refus montré à côté du rapport ordinaire — et JAMAIS le même journal.
 *
 * Sans cette exclusion, cliquer la ligne du journal rejeté le montrait deux fois
 * sur le même écran, l'un sous l'autre, et le paragraphe explicatif décrivait
 * aussi celui du haut : la distinction que cet écran revendique — « montré à côté
 * du rapport, pas à sa place » — s'effondrait.
 *
 * Quand le rapport montré EST le refus, la section du bas disparaît : elle n'a
 * plus rien à mettre en regard, et le rapport du haut porte déjà son motif.
 */
const refusedLog = computed(() => {
  const rejected = replays.value.find((r) => r.log_status === 'Rejeté');
  if (!rejected || rejected.id === shownLog.value) return null;
  return rejected.id;
});

/**
 * ⚠️ L'ÉTAT AFFICHÉ N'EST PAS L'ÉTAT DE LA RESSOURCE.
 *
 * `loadReport()` sort par avance quand aucun journal n'est désigné — et l'état
 * d'une ressource jamais chargée reste « chargement », son initial. Rendre
 * `reportState` tel quel laissait donc l'onglet en SQUELETTE PERPÉTUEL sur
 * `?simulate=empty` : la file vide, donc aucun sujet, donc aucun appel, donc
 * aucun changement d'état. Et le signalement du badge — la raison d'être de cet
 * onglet — n'apparaissait jamais.
 *
 * « Pas encore de sujet » n'est pas « en cours de chargement ». L'état affiché se
 * dérive donc : sans sujet, il suit la FILE, qui est ce qui nomme les sujets.
 *
 * ⚠️ Règle générale : un `load()` à sortie anticipée ne doit jamais voir son état
 * rendu sans garde. Les autres écrans y échappent parce que leurs zones sont
 * gardées par `v-if` sur le sujet ; cet onglet ne l'était pas.
 */
const reportShownState = computed(() => {
  if (shownLog.value) return reportState.value;
  return ['loading', 'error'].includes(replayState.value) ? replayState.value : 'empty';
});
const orphanFamilies = computed(() => orphansRes.data.value?.families || []);

/**
 * Le CONTRAT DE RAPPORT (D-06) attendu par le composant :
 *   { total, ok, ko, lines: [{ id, label, detail, status, reason, retry_action }] }
 *
 * ⚠️ Les comptes sont DÉRIVÉS des lignes, jamais écrits — c'est la règle 4, et
 * c'est ce que le composant affiche en tête.
 *
 * ⚠️ Une étape en échec porte `reason`, pas `detail` : le composant lit l'un ou
 * l'autre selon le statut. Passer le motif dans `detail` le ferait disparaître.
 *
 * ⚠️ Aucune ligne ne porte `retry_action` : la reprise n'est pas exposée (voir
 * l'onglet des reprises). Un bouton qui ne peut rien faire ne se rend pas.
 */
function toContract(lines) {
  const rows = (lines || []).map((l, i) => ({
    id: 'L' + (i + 1),
    label: l.step || l.label,
    status: l.status,
    detail: l.status === 'ko' ? '' : l.detail,
    reason: l.status === 'ko' ? l.detail : '',
  }));
  return {
    total: rows.length,
    ok: rows.filter((r) => r.status !== 'ko').length,
    ko: rows.filter((r) => r.status === 'ko').length,
    lines: rows,
  };
}
const reportContract = computed(() => toContract(report.value?.lines));

/**
 * Le cas du refus disciplinaire est montré à côté du rapport, pas à sa place :
 * les deux se lisent, et un gestionnaire doit reconnaître la différence entre
 * « la cascade s'est arrêtée » et « la règle l'a interdit ».
 *
 * ⚠️ Il est CHARGÉ, pas recopié. La première version en portait une seconde
 * copie dans la vue, avec une formulation différente de celle de la fixture :
 * deux listes du même fait divergeraient, comme trois fois avant elles.
 */
const refusedRes = useResource(getEnrollmentLog, { isEmpty: (d) => !d });
const refusedState = refusedRes.state;
const refused = computed(() => refusedRes.data.value || null);
const refusedContract = computed(() => toContract(refused.value?.lines));

const tabs = computed(() => [
  // S1 — MANDAT-40 : l'onglet n'existe que pour qui inscrit (la scolarité ; l'EM pour les MHC).
  ...(can('write:groups') || can('decide:mhc') ? [{ key: 'guichet', label: 'Guichet' }, { key: 'choix', label: 'Choix de parcours' }] : []),
  ...(can('write:groups') ? [{ key: 'reinscriptions', label: 'Réinscriptions' }] : []),
  { key: 'report', label: 'Rapport d’inscription' },
  // Revue adversariale (MANDAT-20) : le badge compte TOUT ce que l'onglet porte — les reprises et les refus du pont.
  // Un badge « 0 » devant trois refus à rejouer disait au gestionnaire qu'il n'avait rien à faire.
  { key: 'replay', label: 'À reprendre', count: replays.value.length + refusals.value.length },
  { key: 'orphans', label: 'Orphelins',
    count: orphanFamilies.value.reduce((n, f) => n + (f.items?.length || 0), 0) },
  // MANDAT-14 (G-M1) : l'onglet n'existe que pour qui lit les MHC (`read:mhc` : EM, GA, DE).
  ...(can('read:mhc') ? [{ key: 'mhc', label: 'Inscriptions aux MHC' }] : []),
]);

const subtitle = computed(() => {
  if (tab.value === 'guichet') return 'Inscrire un étudiant existant à une filière, à un module, à une MHC ; le retirer d’un module';
  if (tab.value === 'choix') return 'Les options retenues par chaque étudiant, et celles qui restent à poser';
  if (tab.value === 'reinscriptions') return 'Retours de congé, passages délibérés et réorientés attendus en ' + (params.value.academic_year || 'cette année');
  if (tab.value === 'mhc') return 'Étape 5 — statuer sur les inscriptions aux MHC du semestre';
  if (tab.value === 'replay') return 'Journaux échoués ou partiels — la reprise ne duplique rien';
  if (tab.value === 'orphans') return 'Retraits de module à reporter dans Moodle';
  return report.value ? 'Journal ' + report.value.log_name + ' · cascade en ' + (report.value.lines || []).length + ' étapes'
    : reportShownState.value === 'loading' ? 'Chargement du rapport' : 'La cascade d’une inscription, étape par étape';
});

function notBuilt(what) { pending.value = what + " — cet acte n'est pas encore branché au serveur. Rien n'a été enregistré."; }

/** Nommer le manque, jamais simuler l'acte. */
/**
 * LA REPRISE EST BRANCHÉE — l'appelant existait, et c'est lui qui porte la garde.
 *
 * ⚠️ ACTE D'ÉCRITURE : il rejoue la cascade. Il ne part donc QUE d'un clic, jamais
 * d'un cycle de vie — c'est le défaut le plus grave de cette grappe, et le
 * contrôle d'audit le surveille désormais.
 *
 * ⚠️ L'étudiant déjà créé pour ce candidat est RÉUTILISÉ — aucune duplication.
 * C'est la docstring serveur qui le dit ; l'écran le répète à l'utilisateur, parce
 * que « rejouer » inquiète à juste titre quand on ne sait pas ce qui sera recréé.
 */
async function runReplay(logName) {
  pending.value = '';
  try {
    // MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : « Rejouer » n'avait aucun drapeau — un double clic rejouait la
    // cascade deux fois. Il tient désormais `busy` jusqu'à la fin des deux relectures.
    await jouer(async () => {
      await replayEnrollment({ integration_log: logName });
      // L'acte rend le RÉSULTAT de la cascade ; c'est le JOURNAL qui fait foi : l'écran le relit (C-3),
      // et la file se recharge — un journal repris avec succès la quitte.
      pickedLog.value = logName;
      tab.value = 'report';
    }, () => Promise.all([loadReport(), loadReplays()]));
  } catch (err) {
    // MANDAT-33 (T9) : « Rien n'a été modifié » seulement quand le serveur a REFUSÉ (4xx) ; une panne, un 5xx ou
    // une coupure ne disent pas ce qui a été fait — l'écran renvoie au journal.
    const refus = Number(err?.status) >= 400 && Number(err?.status) < 500;
    pending.value = 'Reprise de ' + logName + ' — ' + (err.message || 'l’acte a échoué')
      + (refus ? ' Rien n’a été modifié.' : ' L’issue n’est pas connue : relisez le journal avant de rejouer.');
  }
}

/* MANDAT-12 (M7) — compléter la partie pédagogique d'une inscription partielle (`run_pedagogical_enrollment`). */
const pedagogicalFor = ref(null);
const busy = ref(false);
const { jouer } = useActe(busy);
async function runPedagogical(r) {
  pending.value = '';
  try {
    await jouer(async () => {
      await runPedagogicalEnrollment({ student: r.student });
      pedagogicalFor.value = null;
    }, loadReplays);
  } catch (e) { pending.value = e.message || 'Complétion refusée.'; }
}

/*
 * MANDAT-20 (L4-G, E5 ; D7) — le guichet des refus du pont (S-16) et son rejeu.
 *
 * ⚠️ CHARGEMENT RÉACTIF AU DROIT, pas au montage : la session s'ouvre dans l'`onMounted` de la coquille, APRÈS celui
 * de la vue (`App.vue`), donc `can('write:groups')` y est encore faux. Un `if (can(…))` dans `onMounted` ne
 * chargerait jamais et laisserait un squelette perpétuel à qui ouvre la page par son URL. L'observateur suit le
 * droit ; `localDenial` garde le refus du serveur (la lecture est au rôle qui reprend) dans ce panneau, sans
 * remplacer la page.
 */
const refusalsRes = useResource(listAdmissionRefusals, { localDenial: true });
const refusalsState = refusalsRes.state;
const refusals = computed(() => refusalsRes.data.value?.items || []);
/**
 * Revue adversariale (MANDAT-20) : les deux listes de l'onglet sont demandées à LISTE_LIMITE lignes (le serveur plafonne à
 * 200). Une liste PLEINE le dit dans sa légende — sans ce mot, une troncature passait pour « tout est là ».
 */
const LISTE_LIMITE = 50;
function loadRefusals() { return refusalsRes.load({ limit: LISTE_LIMITE }); }
watch(() => can('write:groups'), (ok) => ok && loadRefusals(), { immediate: true });

/**
 * Revue adversariale (MANDAT-20) — le titre et la phrase d'un bloc d'état suivent l'ÉTAT : en erreur, l'erreur et la
 * phrase du serveur ; sinon la phrase de la liste vide. Un titre fixe mettait « Aucun refus du pont » sur fond rouge.
 */
function etatBloc(state, res, vide, titreErreur) {
  if (state.value !== 'error') return vide;
  return { title: titreErreur, message: res.error.value?.message || 'La lecture a échoué.' };
}
const replayBloc = computed(() => etatBloc(replayState, replayRes, {
  title: 'Aucune inscription à reprendre',
  message: 'Aucune inscription en échec ni partielle n’attend de reprise. Ce n’est pas un écran vide : c’est une liste vide.',
}, 'Les inscriptions à reprendre ne se lisent pas'));
const refusalsBloc = computed(() => etatBloc(refusalsState, refusalsRes, {
  title: 'Aucun refus du pont',
  message: 'Aucun envoi de l’admission n’attend d’être rejoué. Ce n’est pas un écran vide : c’est une liste vide.',
}, 'Les refus du pont ne se lisent pas'));

const replayFor = ref(null);
const replaying = ref(false);
/**
 * Le bandeau de l'issue, `{ variant, lead, text }`, choisi par l'ISSUE que l'adaptateur a lue (`outcome`).
 * Revue adversariale (MANDAT-20) : un journal ou un dossier absent de la réponse ne s'écrit pas « null » — la phrase
 * se passe du journal, et le dossier retombe sur celui de la ligne rejouée (`r.title`).
 */
const refusalIssue = ref(null);
const ISSUE = {
  traite: { variant: 'success', lead: 'Rejeu traité.',
    text: (i, r) => 'Le dossier ' + (i.dossier || r.title) + ' est inscrit' + (i.student ? ' (' + i.student + ')' : '')
      + (i.log ? ' ; journal de la cascade ' + i.log + '.' : '.') },
  partiel: { variant: 'warning', lead: 'Rejeu partiel.',
    text: (i) => 'L’étudiant est créé et inscrit ; une étape se complète depuis la file « À reprendre »'
      + (i.log ? ' (journal ' + i.log + ').' : '.') },
  rejete: { variant: 'error', lead: 'Rejeu refusé.',
    text: (i) => (i.source === 'cascade'
      ? 'Le pont a accepté l’envoi, la cascade a échoué' + (i.message ? ' (' + i.message + ')' : '')
        + (i.log ? ' : journal de la cascade ' + i.log + ',' : ' :') + ' à reprendre depuis la file « À reprendre ».'
      : (i.message || 'Refusé par le pont.') + (i.log ? ' Journal ' + i.log + '.' : '')) },
  en_reprise: { variant: 'info', lead: 'Reprise en cours.',
    text: (i, r) => 'La cascade du dossier ' + (i.dossier || r.title) + ' n’a pas conclu : '
      + (i.log ? 'le journal ' + i.log + ' attend sa fin.' : 'son journal attend sa fin.') },
  absent: { variant: 'info', lead: 'Déjà inscrit.',
    text: (i, r) => 'Le dossier ' + (i.dossier || r.title) + ' est déjà inscrit et aucun journal de cascade ne le porte : rien n’a été rejoué.' },
  inconnu: { variant: 'warning', lead: 'Résultat inconnu : la liste a été relue.',
    text: () => 'Le serveur a répondu dans une forme que l’écran ne lit pas.' },
};

/**
 * ⚠️ ACTE D'ÉCRITURE, sur un clic confirmé seulement. « Rien n'a été rejoué » ne se dit que pour un 4xx (la garde,
 * ou un refus avant toute écriture) ; un échec réseau ou un 5xx peut suivre un commit du serveur : l'issue est alors
 * inconnue, et la liste relue le dit. Les deux listes sont relues dans tous les cas : un rejeu traité quitte le
 * guichet, une cascade partielle entre dans la file des reprises.
 */
async function runAdmissionReplay(r) {
  pending.value = '';
  refusalIssue.value = null;
  replaying.value = true;
  try {
    const issue = await replayAdmissionInscription({ integration_log: r.id });
    const rule = ISSUE[issue.outcome] || ISSUE.inconnu;
    // `cascade` : le journal de la cascade à ouvrir dans le rapport — jamais un journal du pont (source « pont »).
    refusalIssue.value = { variant: rule.variant, lead: rule.lead, text: rule.text(issue, r),
      cascade: issue.source === 'cascade' ? issue.log : null };
  } catch (err) {
    const refused = !!err && err.status >= 400 && err.status < 500;
    refusalIssue.value = refused
      ? { variant: 'error', lead: 'Rien n’a été rejoué.', text: r.id + ' — ' + (err.message || 'refusé par le serveur') }
      : { variant: 'warning', lead: 'Résultat inconnu : la liste a été relue.',
        text: r.id + ' — ' + ((err && err.message) || 'le serveur n’a pas répondu') };
  } finally {
    replayFor.value = null;
    // Relecture G4 des lots B et C (constat 5) : le drapeau tient jusqu'à la fin des deux relectures — avant, il
    // retombait pendant qu'elles couraient, et « Rejouer… » se rouvrait sur un refus déjà traité. Une relecture en
    // échec se dit par sa liste ; elle ne masque pas l'issue du rejeu.
    const refus = loadRefusals();
    const rejeux = loadReplays();
    await Promise.allSettled([refus, rejeux]);
    replaying.value = false;
  }
}

/**
 * Le journal affiché est celui que la file des reprises désigne — le premier par
 * défaut, un autre sur sélection. Aucun identifiant n'est inventé par l'écran :
 * ils viennent d'une lecture de liste.
 */
function loadReport() { return shownLog.value ? reportRes.load({ integration_log: shownLog.value }) : undefined; }

/**
 * Le cas de refus est un journal comme un autre, lu par son nom. Il n'est PLUS
 * derrière un drapeau de mise au point : `__fail` partait dans le corps de la
 * requête au branchement, et ne correspondait à rien côté serveur.
 */
function loadRefused() { if (refusedLog.value) refusedRes.load({ integration_log: refusedLog.value }); }
/**
 * C-2 (MANDAT-10) : la file n'est pas contextuelle — `list_incomplete_enrollments(limit)` ne connaît
 * que `limit`. Un journal en échec attend quelle que soit l'année ouverte à l'écran.
 */
function loadReplays() { return replayRes.load({ limit: LISTE_LIMITE }); }
function loadOrphans() { orphansRes.load(params.value); }

// La file d'abord : c'est elle qui nomme les journaux. Les deux lectures suivent.
onMounted(() => { loadReplays(); loadOrphans(); });
// S1 — MANDAT-40, lot 3 : un retrait fait au guichet allonge cette liste ; l'onglet se relit donc à chaque ouverture.
watch(tab, (t) => { if (t === 'orphans') loadOrphans(); });

/**
 * ⚠️ LA SÉLECTION NE SURVIT PAS AU CHANGEMENT DE CONTEXTE.
 *
 * Sans cette remise à zéro, un journal choisi à la main restait affiché après un
 * changement d'année : `shownLog` gardait l'ancien identifiant, donc le
 * `computed` ne changeait pas de valeur, donc l'observateur ne se déclenchait
 * pas. Le rapport du haut, son sous-titre et l'encart du badge décrivaient un
 * journal de l'année précédente pendant que la file listait ceux de la nouvelle.
 *
 * Et au premier rechargement sur cet identifiant, la lecture aurait levé
 * « introuvable » : la classe « tout sujet liable doit être servable », par la
 * porte du contexte.
 */
watch(params, () => { pickedLog.value = null; loadReplays(); loadOrphans(); });
watch(shownLog, loadReport, { immediate: true });
watch(refusedLog, loadRefused, { immediate: true });
</script>

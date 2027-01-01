<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Planning · <b class="font-semibold text-ln-gray-900">Épreuves</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">
          {{ exam ? exam.course + ' — ' + exam.exam_type : 'Épreuves' }}
        </h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProgramPicker />
        <!-- MANDAT-16 (G-E7, l'étape 9 « à l'écran ») : la création d'une épreuve, au RF, à l'EM et au PM
             (`exam_mgmt.create_exam_schedule(values)`, garde de rôle et portée du RF au contrôleur ; le
             formulaire lit `planning_mgmt.list_exam_options`, même garde — VERDICT-MANDAT-16-PC2A). -->
        <button v-if="can('write:exams')" type="button" class="ln-btn-primary"
                @click="openCreate">Nouvelle épreuve…</button>
        <button v-if="exam && can('write:exams')" type="button" class="ln-btn-secondary" :disabled="busy"
                @click="populateOpen = true">Peupler depuis un groupe…</button>
        <!-- S1 — MANDAT-39, lot 7 : inscrire un à un, et changer le calendrier de l'épreuve. -->
        <button v-if="exam && can('write:exams')" type="button" class="ln-btn-secondary" :disabled="busy"
                @click="ouvrirInscription">Inscrire des étudiants…</button>
        <button v-if="exam && can('write:exams')" type="button" class="ln-btn-secondary" :disabled="busy"
                @click="ouvrirCalendrier">Modifier…</button>
        <!-- S1 — MANDAT-40, lot 68 : l'écran demandait « Lier une séance d'abord » sans offrir le geste. -->
        <!-- S2 — MANDAT-41, lot 42 : annulée au planning, l'épreuve se reprogramme en changeant de séance ; le bouton disparaissait. -->
        <button v-if="exam && can('write:exams') && (!published || annulee)" type="button" class="ln-btn-secondary" :disabled="busy"
                @click="ouvrirLien">{{ exam.source_course_schedule ? 'Changer de séance…' : 'Lier une séance…' }}</button>
        <!-- ⚠️ Le bouton dit PUBLIER, jamais « convoquer » — mais la phrase qui
             l'accompagne dit que publier convoque. L'acte a un nom, ses effets en
             ont un autre, et l'écran porte les deux. -->
        <button v-if="exam && can('publish:planning') && exam.source_course_schedule && exam.custom_planning_status === 'Brouillon'"
                type="button" class="ln-btn-primary" :disabled="busy" @click="publier">
          Publier l'épreuve
        </button>
      </div>
    </header>

    <StateBanner v-if="created" variant="success" lead="Épreuve créée." :text="created" />
    <StateBanner v-if="fait" variant="success" :lead="fait.lead" :text="fait.text" />
    <InscrireEtudiants v-if="exam && inscription" :epreuve="exam.name" :titre="exam.course + ' — ' + exam.exam_type + ', ' + horaire(exam)"
                       :filiere="exam.program || ''" :error="formError" :busy="busy" @cancel="inscription = false" @submit="inscrire" />
    <CharpenteForm v-if="exam && calendrier" name="calendrier-epreuve" title="Modifier l’épreuve" :subtitle="avertissementSeance(exam)"
                   :fields="calendrier" modification confirm-label="Enregistrer" refusal-lead="Modification refusée."
                   :error="formError" :busy="busy" @cancel="calendrier = null" @saisie="formError = ''" @submit="modifierCalendrier" />
    <ConfirmerDeplacement v-if="exam && deplacement" :vu="deplacement.vu" :titre="exam.course + ' — ' + exam.exam_type"
                          :error="formError" :busy="busy" @cancel="renoncer" @submit="deplacer" />
    <CharpenteForm v-if="exam && lien" name="lier-seance" title="Lier l’épreuve à sa séance du planning"
                   subtitle="La séance porte la convocation : publiée au planning, elle paraît dans l’emploi du temps des étudiants de son groupe. L’épreuve prend sa date, ses heures et sa salle."
                   :fields="lien" confirm-label="Lier" refusal-lead="Séance non liée."
                   :error="formError" :busy="busy" @cancel="lien = null" @saisie="formError = ''" @submit="lier" />
    <!-- Audit de conception (lot 7) : une fenêtre en ligne (`role="dialog"`, non modale) — l'observateur des fenêtres
         lui donne le focus, Échap la ferme par « Annuler » ; le bouton grisé dit ce qui manque. -->
    <section v-if="creating" class="mb-5 rounded-md-ln border border-ln-blue-200 bg-white p-4" role="dialog" aria-label="Nouvelle épreuve">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-[15px] font-semibold text-ln-gray-900">Nouvelle épreuve</h2>
          <p class="mt-1 text-caption text-ln-gray-600">L’épreuve naît non publiée : on y inscrit ensuite les candidats, puis on la publie — publier convoque.</p>
        </div>
        <!-- Écart déclaré à la maquette : la filière se dit (portée du RF) ou se choisit (EM, PM) — la lecture
             des modules en dépend, et le contexte de l'écran ne porte pas de filière. -->
        <ProgramPicker />
      </div>
      <p v-if="optionsError" role="alert" class="mt-3 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">{{ optionsError }}</p>
      <!-- Revue adversariale du lot 7 : une portée lue et vide (un RF sans filière liée) n'invite pas à choisir. -->
      <p v-else-if="!scope.program.value && scope.loaded.value && !scope.options.value.length" class="mt-3 text-caption text-ln-gray-600">Aucune filière dans votre périmètre : une épreuve ne peut pas être créée d’ici.</p>
      <p v-else-if="!scope.program.value" class="mt-3 text-caption text-ln-gray-600">Choisissez une filière : les modules, les salles et les enseignants se lisent par filière.</p>
      <p v-else-if="optionsLoading" class="mt-3 text-caption text-ln-gray-500">Chargement des modules, des salles et des enseignants…</p>
      <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label class="text-caption text-ln-gray-600">Module
          <select v-model="form.course" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm">
            <option value="" disabled>Choisir un module</option>
            <option v-for="c in options.courses" :key="c.course" :value="c.course">{{ (c.module_code || c.course) + ' — ' + c.course_name }}</option>
          </select></label>
        <label class="text-caption text-ln-gray-600">Type d’épreuve
          <select v-model="form.exam_type" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm">
            <option v-for="t in EXAM_TYPES" :key="t.v" :value="t.v">{{ t.l }}</option>
          </select></label>
        <label class="text-caption text-ln-gray-600">Modalité
          <select v-model="form.exam_modality" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm">
            <option v-for="m in MODALITIES" :key="m" :value="m">{{ m }}</option>
          </select></label>
        <label class="text-caption text-ln-gray-600">Date
          <input v-model="form.schedule_date" type="date" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm" /></label>
        <label class="text-caption text-ln-gray-600">De
          <input v-model="form.from_time" type="time" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm" /></label>
        <label class="text-caption text-ln-gray-600">À
          <input v-model="form.to_time" type="time" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm" /></label>
        <label class="text-caption text-ln-gray-600">Salle (facultative)
          <select v-model="form.room" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm">
            <option value="">Sans salle</option>
            <option v-for="r in options.rooms" :key="r.room" :value="r.room">{{ r.room_name || r.room }}</option>
          </select></label>
        <label class="text-caption text-ln-gray-600">Surveillant (enseignant, facultatif)
          <select v-model="form.examiner" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1.5 text-body-sm">
            <option value="">Sans surveillant</option>
            <option v-for="i in options.instructors" :key="i.instructor" :value="i.instructor">{{ i.instructor_name || i.instructor }}</option>
          </select></label>
      </div>
      <p v-if="createError" role="alert" class="mt-3 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">{{ createError }}</p>
      <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
        <p v-if="createMissing" class="mr-auto text-caption text-ln-gray-600">{{ createMissing }}</p>
        <!-- Revue de 6dafa85 : pendant l'appel, ni le clic ni Échap ne ferment (un refus serait rendu dans un
             formulaire fermé, puis effacé). L'observateur des fenêtres ignore un bouton désactivé. -->
        <button type="button" class="ln-btn-secondary" :disabled="createBusy" @click="creating = false">Annuler</button>
        <button type="button" class="ln-btn-primary" :disabled="!canCreate || createBusy" @click="createExam">Créer l’épreuve</button>
      </div>
    </section>

    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" />
    <!-- Relecture G4 (A2) : une région d'annonce toujours montée — le bandeau inséré seul se taisait. (D6) : la
         phrase du serveur dit déjà « rien n’a changé » ; l'en-tête ne le répète pas. -->
    <div role="status" aria-live="polite">
      <StateBanner v-if="sansEffet" variant="info" lead="Sans effet." :text="sansEffet" />
    </div>

    <!-- LA PHRASE CENTRALE DE CET ÉCRAN -->
    <StateBanner variant="info" lead="Inscrire n'est pas convoquer.">
      Composer la liste des candidats ne prévient personne. C'est la
      <b class="font-semibold">publication</b> de l'épreuve qui vaut convocation : elle fait apparaître
      la séance dans l'emploi du temps des étudiants inscrits. Tant que l'épreuve est en brouillon, on
      peut ajouter, retirer et recomposer sans qu'aucun étudiant ne le sache.
    </StateBanner>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[368px_1fr]">
      <WorkQueue title="Épreuves de la filière" :items="queueItems" :selected-id="selectedId"
                 :total="queueItems.length"
                 :state="listState === 'denied' ? 'loading' : listState"
                 :state-title="listState === 'error' ? 'Lecture impossible' : 'Aucune épreuve programmée'"
                 :state-message="listState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucune épreuve n’est inscrite au registre pour cette filière et ce semestre.'"
                 @select="selectedId = $event" @retry="reload" />

      <section v-if="exam">
        <div class="mb-4 overflow-hidden rounded-md-ln border border-ln-gray-200">
          <header class="border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
            <h3 class="text-[14px] font-semibold text-ln-gray-900">L'épreuve</h3>
          </header>
          <dl class="px-4 py-3">
            <div v-for="row in examRows" :key="row.k"
                 class="flex items-baseline gap-3 border-b border-ln-gray-100 py-2 last:border-b-0">
              <dt class="w-[152px] flex-shrink-0 text-caption text-ln-gray-500">{{ row.k }}</dt>
              <dd class="text-body-sm text-ln-gray-900">
                <StatusPill v-if="row.pill" :status="row.pill" :label="row.v" />
                <template v-else>{{ row.v }}</template>
              </dd>
            </div>
          </dl>
          <!-- S2 — MANDAT-41, lot 3 (DEC-393) : une liaison d'avant la règle se remet au pas ici, dans le sens voulu. -->
          <div v-if="ecart" class="border-t border-ln-gray-200 bg-ln-warning-bg px-4 py-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]" data-epreuve="ecart">
            <b class="font-semibold">L’épreuve et sa séance ne disent pas la même chose.</b> {{ ecart }}
            <span v-if="can('write:exams')" class="mt-2 flex flex-wrap gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="accorder(exam)">Mettre la séance à la date de l’épreuve</button>
              <button type="button" class="ln-btn-secondary" :disabled="busy" @click="accorder(exam.linked_schedule)">Garder la date de la séance</button>
            </span>
          </div>
          <!-- Deux états, deux phrases — et elles ne se ressemblent pas. -->
          <!-- S1 — MANDAT-39 : une séance publiée puis changée n'est pas un brouillon : elle reste au portail, dans son état neuf (`planning_hooks`). -->
          <!-- S2 — MANDAT-41, lot 42 : annulée au planning, l'épreuve se disait encore « publiée ». -->
          <div v-if="annulee" class="border-t border-ln-gray-200 bg-ln-warning-bg px-4 py-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]" data-epreuve="annulee">
            <b class="font-semibold">Épreuve annulée : elle n’aura pas lieu à cette date.</b>
            <span v-if="exam.linked_schedule?.cancellation" class="block">Annulée le {{ jour(exam.linked_schedule.cancellation.at) }} par {{ exam.linked_schedule.cancellation.by_label }} : « {{ exam.linked_schedule.cancellation.reason }} »</span>
            <span class="mt-1 block">Pour la reprogrammer : sa nouvelle séance se crée au planning, avec le type de l’épreuve ; « Changer de séance… » l’y rattache, avec ses candidats.</span>
          </div>
          <p v-else-if="exam.custom_planning_status === 'Modifié'"
             class="border-t border-ln-gray-200 bg-ln-warning-bg px-4 py-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <b class="font-semibold">Séance modifiée depuis sa publication.</b>{{ ' ' }}
            <!-- S2 — MANDAT-41, lot 3 : un déplacement prévient les inscrits ; un autre changement (l'enseignant) se lit au planning. -->
            Les étudiants de son groupe la lisent dans leur emploi du temps, telle qu’elle est maintenant. Un déplacement les prévient ; un autre changement, non.
            <span v-if="exam.linked_schedule?.last_move" class="mt-1 block" data-epreuve="dernier-deplacement">{{ exam.linked_schedule.last_move.text }} Par {{ exam.linked_schedule.last_move.by_label }}, le {{ jour(exam.linked_schedule.last_move.at) }}.</span>
          </p>
          <p v-else-if="published"
             class="border-t border-ln-gray-200 bg-ln-success-bg px-4 py-3 text-caption leading-relaxed text-[#0B5341]">
            <!-- S1 — MANDAT-39, lot 7 : ce que fait le serveur. La publication prévient les étudiants du GROUPE de la
                 séance (`planning_hooks`) ; la liste des candidats, elle, ne prévient personne (DC-P3-1). -->
            <b class="font-semibold">Séance publiée — les étudiants de son groupe ont été prévenus.</b>
            Ajouter un candidat maintenant ne le prévient pas, en retirer un ne le décommande pas :
            dites-le-lui.
          </p>
          <!-- VIGILANCE F3-FORMES : deux FAITS distincts, deux affichages —
               une épreuve SANS séance liée n'est pas « non publiée » : son
               canal de convocation n'existe pas encore. -->
          <p v-else-if="exam.has_linked_schedule === false"
             class="border-t border-ln-gray-200 bg-ln-warning-bg px-4 py-3 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <b class="font-semibold">Aucune séance liée — le statut de publication n'existe pas.</b>
            La convocation passe par la publication d'une séance de planning ;
            cette épreuve n'en a pas encore. « Lier une séance… » la rattache à la sienne ;
            le Gestionnaire académique publie ensuite cette séance au planning.
          </p>
          <p v-else
             class="border-t border-ln-gray-200 bg-ln-gray-50 px-4 py-3 text-caption leading-relaxed text-ln-gray-600">
            <b class="font-semibold text-ln-gray-900">En brouillon — personne n'est convoqué.</b>
            La liste se compose librement. Le préavis de sept jours s'appliquera
            <b class="font-semibold text-ln-gray-900">à la publication</b>, et il vaut pour les quatre
            types d'épreuve — écrit, pratique, mixte, autre : le type est une information au registre,
            pas un régime.
          </p>
        </div>

        <h4 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">
          Candidats inscrits · {{ exam.student_count }}
        </h4>
        <DenseTable :state="candidatesState" :row-height="40"
                    :expected-count="exam.student_count" expected-label="candidats"
                    :skeleton-widths="[220, 160, 'auto']" max-height="320px"
                    :state-title="candidatesState === 'error' ? 'Lecture impossible' : 'Aucun candidat inscrit'"
                    :state-message="candidatesState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'La liste est vide. Elle se compose à la main, ou depuis un groupe d’étudiants.'"
                    @retry="reload">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh" class="!text-left">Matricule</th>
              <th :class="headTh" class="!text-left"></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="s in candidates" :key="s.student" class="hover:bg-ln-gray-50">
              <td :class="bodyTd" class="!text-left">{{ s.student_name }}</td>
              <td :class="bodyTd" class="!text-left font-mono text-[11.5px] text-ln-gray-500">{{ s.student }}</td>
              <td :class="bodyTd" class="!text-left">
                <button v-if="can('write:exams')" type="button" :disabled="busy"
                        class="text-caption font-semibold text-ln-blue-600 disabled:cursor-not-allowed disabled:text-ln-gray-400"
                        @click="removeCandidate(s)">Retirer</button>
              </td>
            </tr>
          </template>
          <template #legend>
            <span v-if="annulee">L'épreuve est annulée. Sa liste est gardée pour la séance qui la remplacera.</span>
            <span v-else-if="published">
              L'épreuve est publiée : retirer un candidat <b class="font-semibold text-ln-gray-900">ne le
              décommande pas</b> de lui-même. Prévenez-le.
            </span>
            <span v-else>
              L'épreuve est en brouillon : composer la liste n'a aucun effet visible pour les étudiants.
            </span>
          </template>
        </DenseTable>
      </section>

      <!-- MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : une épreuve choisie dont la lecture n'est pas arrivée ne montre
           pas l'épreuve d'avant (ni ses actes) : elle dit qu'elle se lit, ou pourquoi elle ne se lit pas. -->
      <section v-else-if="selectedId" class="rounded-md-ln border border-ln-gray-200 px-6 py-8"
               :data-etat="examLue ? 'erreur' : 'chargement'" role="status" aria-live="polite">
        <template v-if="examLue">
          <p class="text-body-sm text-ln-gray-700">{{ examLue }}</p>
          <button type="button" class="ln-btn-secondary mt-3" @click="loadExam">Réessayer</button>
        </template>
        <template v-else>
          <span class="ln-skeleton block h-2.5 w-1/3 rounded-full"></span>
          <span class="ln-skeleton mt-4 block h-2.5 w-2/3 rounded-full"></span>
          <span class="sr-only">Lecture de l’épreuve</span>
        </template>
      </section>

      <section v-else class="rounded-md-ln border border-dashed border-ln-gray-300 px-6 py-8 text-center">
        <h4 class="text-h3 text-ln-gray-900">Choisissez une épreuve</h4>
        <p class="mx-auto mt-1.5 max-w-md text-body-sm leading-relaxed text-ln-gray-500">
          Chaque épreuve porte sa liste de candidats et son état de publication. Les deux sont
          indépendants : on compose avant, on convoque en publiant.
        </p>
      </section>
    </div>

    <!-- Le peuplement : les déjà-inscrits sont MONTRÉS, non masqués -->
    <div v-if="populateOpen" class="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6">
      <section class="w-full max-w-2xl overflow-hidden rounded-lg-ln border border-ln-gray-300 bg-white shadow-elevated"
               role="dialog" aria-modal="true" aria-label="Peupler depuis un groupe">
        <header class="border-b border-ln-gray-200 px-5 py-4">
          <h3 class="text-h3 text-ln-gray-900">Peupler depuis un groupe</h3>
          <p class="mt-1 text-body-sm leading-relaxed text-ln-gray-500">
            Les étudiants du groupe sont ajoutés à la liste des candidats.
            <template v-if="annulee">L'épreuve est annulée — personne ne sera prévenu.</template>
            <template v-else-if="published">
              <b class="font-semibold text-[var(--ln-warning-ink)]">La séance est publiée : un étudiant ajouté maintenant n'est pas prévenu.</b>
            </template>
            <template v-else>L'épreuve est en brouillon — personne ne sera prévenu.</template>
          </p>
        </header>

        <div v-if="report" class="px-5 py-4">
          <BatchReport title="Peuplement de la liste" :report="report"
                       ok-label="ajoutés" ko-label="non ajoutés" :retryable="false"
                       footnote="Un étudiant déjà inscrit compte comme un succès : la liste est dans l'état voulu, et c'est ce qui importe." />
        </div>

        <div v-else class="px-5 py-4">
          <!-- M0 (arbitrage C1) : le groupe se CHOISIT — aucune valeur par défaut,
               aucun identifiant en dur ; bouton inerte tant que rien n'est choisi. -->
          <label class="mb-3 block text-body-sm text-ln-gray-700">
            Groupe source (filière {{ exam?.program || '—' }})
            <select v-model="selectedGroup"
                    class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-3 py-2 text-body-sm">
              <option value="" disabled>— choisir un groupe —</option>
              <option v-for="g in groupOptions" :key="g" :value="g">{{ g }}</option>
            </select>
          </label>
          <p v-if="!selectedGroup" class="text-body-sm leading-relaxed text-ln-gray-500">
            Aucun groupe choisi — rien ne sera envoyé tant que vous n'avez pas désigné
            le groupe dont les étudiants rejoindront la liste.
          </p>
          <template v-else>
          <!-- ⚠️ Les déjà-inscrits sont marqués, non retirés : masquer les
               doublons laisse croire que tout le monde sera ajouté, et le rapport
               ligne à ligne surprend ensuite. -->
          <p class="mb-3 text-body-sm text-ln-gray-700">
            {{ plural(groupCandidates.length, 'étudiant') }} dans le groupe, dont
            <b class="font-semibold">{{ alreadyCount }} déjà inscrit{{ alreadyCount > 1 ? 's' : '' }}</b>.
          </p>
          <div class="max-h-[280px] overflow-auto rounded-md-ln border border-ln-gray-200">
            <p v-for="s in groupCandidates" :key="s.student"
               class="flex items-center gap-3 border-b border-ln-gray-100 px-3 py-2 text-body-sm last:border-b-0">
              <span class="text-ln-gray-900">{{ s.student_name }}</span>
              <span class="font-mono text-[11px] text-ln-gray-500">{{ s.student }}</span>
              <StatusPill v-if="s.already_registered" class="ml-auto" status="valide" label="Déjà inscrit" />
              <StatusPill v-else class="ml-auto" status="propose" label="Sera ajouté" />
            </p>
          </div>
          </template>
        </div>

        <StateBanner v-if="populateError" class="mx-5 mb-3" variant="error" lead="Ajout refusé." :text="populateError" />
        <footer class="flex items-center gap-3 border-t border-ln-gray-200 bg-ln-gray-50 px-5 py-3">
          <span class="text-caption text-ln-gray-500">
            {{ report ? 'La liste des candidats est à jour.' : 'Un étudiant déjà inscrit ne sera pas dupliqué.' }}
          </span>
          <span class="ml-auto flex gap-2">
            <!-- S2 — MANDAT-41, lot 25 : tant que le serveur n'a pas répondu, la fenêtre reste ; fermée trop tôt, elle montrait le rapport à l'épreuve suivante. -->
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="closePopulate">Fermer</button>
            <button v-if="!report" type="button" class="ln-btn-primary"
                    :disabled="!sourceGroup || busy" @click="runPopulate">Ajouter</button>
          </span>
        </footer>
      </section>
    </div>
  </div>
</template>

<script setup>
/**
 * Grappe 6 · composer une liste d'épreuve, sans convoquer.
 *
 * ⚠️ « INSCRIRE N'EST PAS CONVOQUER » est la phrase centrale de cet écran, et
 * c'est aussi ce qui le rend contre-intuitif : le geste qui remplit la liste ne
 * prévient personne, et le geste qui prévient est un autre bouton, ailleurs.
 *
 * L'écran le porte à trois endroits, parce qu'une seule mention se lit une fois et
 * s'oublie :
 *
 *   — le bandeau, qui l'énonce ;
 *   — l'encart sous l'épreuve, qui change de phrase selon l'état de publication —
 *     « personne n'est convoqué » en brouillon, « les candidats ont été convoqués »
 *     après ;
 *   — la légende de la liste, qui dit ce qu'un retrait fait ET ne fait pas.
 *
 * ⚠️ Le bouton s'appelle « Publier l'épreuve », jamais « Convoquer » : l'acte a un
 * nom, ses effets en ont un autre. Nommer le bouton par son effet promettrait que
 * la convocation est l'acte, et un écran qui promet ce qu'il ne fait pas est le
 * défaut que la grappe 3 a nommé.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  WorkQueue, DenseTable, StatusPill, StateBanner, BatchReport, headTh, bodyTd,
} from '../components/index.js';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { useResource, memeContexte } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import {
  listExamSchedules, getExamSchedule, populateExamStudentsFromGroup, removeExamStudents,
  checkExamMove, listExamOptions, createExamSchedule, phraseRetraitCandidats, addExamStudents, updateExamSchedule, listSchedules, publishSchedules,
} from '../api/planning.js';
import { getGroup, listGroups } from '../api/groups.js';
import { useProgramScope } from '../composables/useProgramScope.js';
import ProgramPicker from './planning/ProgramPicker.vue';
// S1 — MANDAT-39, lot 7
import CharpenteForm from './structure/CharpenteForm.vue';
import InscrireEtudiants from './notes/InscrireEtudiants.vue';
import ConfirmerDeplacement from './notes/ConfirmerDeplacement.vue';
import { modifications } from './administration/modifications.js';
import {
  avertissementSeance, calendrierEnPlace, champsCalendrier, deplace, ecartSeance, epreuveComplete, horaire, jour, nomSalle, nomSurveillant,
  phraseDeplacement, phraseInscription,
} from './notes/epreuve.js';

const { can } = useSession();
const { params, term } = useAcademicContext();

const listRes = useResource(listExamSchedules, { isEmpty: (d) => !d?.length });
const examRes = useResource(getExamSchedule, { isEmpty: (d) => !d });
const listState = listRes.state;

const selectedId = ref(null);
const populateOpen = ref(false);
const report = ref(null);

const exams = computed(() => listRes.data.value || []);
// MANDAT-33 (D-FRONT-CONTEXTE-RELECTURE-01) : l'épreuve montrée est la donnée lue POUR l'épreuve choisie, rien d'autre.
// Avant, l'en-tête et « Peupler… » suivaient la dernière donnée lue (jamais vidée), les actes `selectedId` : pendant la
// lecture d'une autre épreuve, « Peupler » ajoutait des candidats à la nouvelle sous l'en-tête et la phrase de
// l'ancienne (« personne ne sera prévenu », alors que, publiée, chaque ajout convoque).
// S1 — MANDAT-39 : une relecture en échec garde la donnée d'avant ; `examLue` dit l'échec, l'ancienne épreuve ne se montre pas.
const exam = computed(() => (examRes.state.value !== 'error' && memeContexte(examRes.dataParams.value, { name: selectedId.value })
  ? epreuveComplete(examRes.data.value, exams.value.find((e) => e.name === selectedId.value)) : null));
const examLue = computed(() => {
  if (examRes.state.value === 'error') return 'L’épreuve n’a pas pu être lue : ' + (examRes.error.value?.message || 'réessayez.');
  if (examRes.state.value === 'empty') return 'Cette épreuve n’est plus au registre.';
  return '';
});
const candidates = computed(() => exam.value?.students || []);
// S2 — MANDAT-41, lot 3 : une séance « Modifiée » est toujours au portail ; l'écran la disait « non publiée ».
const auPortail = (statut) => statut === 'Publié' || statut === 'Modifié';
const published = computed(() => auPortail(exam.value?.custom_planning_status));
const annulee = computed(() => exam.value?.custom_status === 'Annulé');   // S2 — MANDAT-41, lot 42

const candidatesState = computed(() => {
  if (!exam.value) return 'loading';
  if (examRes.state.value === 'denied') return 'loading';
  if (examRes.state.value !== 'ready') return examRes.state.value;
  return candidates.value.length ? 'ready' : 'empty';
});

const queueItems = computed(() => exams.value.map((e) => ({
  id: e.name,
  title: e.course + ' · ' + e.exam_type,
  subtitle: horaire(e) + ' · ' + nomSalle(e.room, choixDe(e)),
  status: e.custom_status === 'Annulé' ? 'annulee' : auPortail(e.custom_planning_status) ? 'valide' : 'brouillon',
  statusLabel: e.custom_status === 'Annulé' ? 'annulée' : auPortail(e.custom_planning_status)
    ? plural(e.student_count, 'inscrit') + ', publiée'
    : (e.student_count ? plural(e.student_count, 'inscrit') + ', non publiée' : 'liste vide'),
})));

const examRows = computed(() => {
  const e = exam.value;
  if (!e) return [];
  return [
    { k: 'Module', v: e.course + ' — ' + e.course_name },
    { k: 'Type d’épreuve', v: e.exam_type },
    { k: 'Modalité', v: e.exam_modality || '—' },
    { k: 'Date et horaire', v: horaire(e) },
    { k: 'Salle', v: nomSalle(e.room, choixDe(e)) },
    { k: 'Surveillant', v: nomSurveillant(e.examiner, choixDe(e)) },
    // Deux champs distincts, comme au planning : le cycle et la publication. S1 — MANDAT-39 : le serveur ne rend le
    // cycle nulle part, et la publication n'existe que pour une épreuve liée à une séance ; absents, ils se taisent.
    ...(e.custom_status ? [{ k: 'Séance', v: e.custom_status,
      pill: { Annulé: 'annulee', Réalisé: 'valide', Confirmé: 'valide', Planifié: 'propose' }[e.custom_status] || 'propose' }] : []),
    { k: 'Publication', v: e.custom_planning_status || (e.has_linked_schedule === false ? 'Aucune séance liée' : '—'),
      pill: auPortail(e.custom_planning_status) ? 'valide' : 'brouillon' },
    { k: 'Candidats', v: plural(e.student_count, 'inscrit') },
  ];
});

const subtitle = computed(() => {
  // Recette du lot 6 : un registre vide ou illisible ne se dit pas « Chargement » (un sous-titre par état).
  if (listState.value === 'empty') return 'Aucune épreuve au registre';
  if (listState.value === 'error') return 'Lecture impossible';
  if (listState.value !== 'ready') return listState.value === 'loading' ? 'Chargement des épreuves' : '';
  const e = exam.value;
  if (!e) return plural(exams.value.length, 'épreuve') + ' au registre';
  return [e.course_name, horaire(e), e.room && nomSalle(e.room, choixDe(e)),
    plural(e.student_count, 'candidat') + ' inscrit' + (e.student_count > 1 ? 's' : ''),
    annulee.value ? 'annulée' : published.value ? 'séance publiée' : 'non publiée',
  ].filter(Boolean).join(' · ');
});

/**
 * Les candidats qu'un groupe apporterait.
 *
 * ⚠️ LU DU VRAI POINT D'ENTRÉE — `groups.get_group(name)` rend le groupe avec ses
 * membres. Ma première version écrivait les huit étudiants à la main DANS LA VUE,
 * alors que la même liste vit déjà côté données : deux listes du même ensemble,
 * qui auraient divergé dès le premier changement de groupe. C'est la règle 6, et
 * je l'ai enfreinte dans l'écran où je l'énonce.
 *
 * ⚠️ `already_registered` est calculé contre la liste COURANTE des candidats, pas
 * déclaré : les déjà-inscrits sont marqués et non masqués, sinon le rapport ligne
 * à ligne surprend.
 */
const groupRes = useResource(getGroup, { isEmpty: (d) => !d });
const groupCandidates = computed(() => {
  const ids = new Set(candidates.value.map((s) => s.student));
  return (groupRes.data.value?.students || [])
    .map((s) => ({ ...s, already_registered: ids.has(s.student) ? 1 : 0 }));
});
const alreadyCount = computed(() => groupCandidates.value.filter((s) => s.already_registered).length);
// M0 (arbitrage C1) — SÉLECTION À L'ÉCRAN : `Exam Schedule` ne porte aucun groupe
// (ni table ni lecture — V-LEARN-M0-01 : un champ présent au simulacre et absent du
// schéma n'existe pas). Le groupe se CHOISIT parmi ceux de la filière de l'épreuve,
// sans valeur par défaut ; la garde serveur (cohérence programme↔groupe) tranche.
const groupOptions = ref([]);
const selectedGroup = ref('');
const sourceGroup = computed(() => selectedGroup.value || null);
async function loadGroupOptions() {
  groupOptions.value = [];
  selectedGroup.value = '';
  // Relecture G4 (constat 5) : jamais sans filière — sans elle, la liste partait sans borne.
  const program = exam.value?.program;
  if (!program) return;
  try {
    const rows = await listGroups({ program });
    if (exam.value?.program !== program) return;   // une autre épreuve a été ouverte pendant la lecture
    groupOptions.value = (rows?.items || rows || []).map((g) => g.name || g.id);
  } catch (e) { populateError.value = e.message || 'Les groupes n’ont pas pu être lus.'; }
}

/**
 * C-7 (MANDAT-10) : l'appel n'était pas rattrapé — un refus serveur (groupe d'une autre filière, épreuve
 * close…) laissait le dialogue muet. La phrase serveur est désormais affichée dans le dialogue.
 */
const populateError = ref('');
/**
 * Relecture G4 (constat 5) : par `jouer` — le drapeau de l'écran tient jusqu'à la relecture de l'épreuve ; l'épreuve
 * visée est l'épreuve MONTRÉE (`exam`, gardée par `memeContexte`), plus la sélection vivante.
 */
async function runPopulate() {
  const examen = exam.value?.name;
  const groupe = sourceGroup.value;
  if (!groupe || !examen) return; // défense en profondeur — le bouton est déjà inerte
  populateError.value = '';
  try {
    await jouer(async () => {
      const noms = new Map(groupCandidates.value.map((s) => [s.student, s.student_name]));   // le rapport ne rend que l'identifiant
      const out = await populateExamStudentsFromGroup({ exam_schedule: examen, student_group: groupe });
      report.value = out && { ...out, lines: (out.lines || []).map((l) => ({ ...l, label: noms.get(l.id) || l.label })) };
    }, relireTout);
  } catch (e) { populateError.value = e.message || 'Le peuplement a été refusé. Rien n’a été modifié.'; }
}
function closePopulate() {
  populateOpen.value = false;
  populateError.value = '';
  report.value = null;
  // Le peuplement a modifié la liste : la recharger, sinon le tableau des
  // candidats resterait sur son compte d'avant l'ajout (règle 6 — un seul état). La file aussi : elle disait « liste vide ».
  relireTout();
}

function plural(n, w) { const v = Number(n) || 0; return v + ' ' + w + (v > 1 ? 's' : ''); }
/* ── Acte BRANCHÉ (M3 g6) — retrait d'un candidat. Retirer ne décommande pas
 * un convoqué : la convocation naît de la publication, l'écran le dit déjà. ── */
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01, D-FRONT-SUCCES-MUET-01) : « Retirer » est grisé pendant l'envoi et la
// relecture (son `busy` n'était lié à rien) ; un second retrait rend `not_listed`, que l'écran dit désormais.
const { jouer } = useActe(busy);
const sansEffet = ref('');
async function removeCandidate(row) {
  actError.value = ''; sansEffet.value = '';
  const examSchedule = exam.value?.name;
  if (!examSchedule) return;
  try {
    await jouer(() => removeExamStudents({ exam_schedule: examSchedule, students: JSON.stringify([row.student]) }),
      async (out) => {
        // Relecture G4 (constat 8) : la phrase ne se dit que sous l'épreuve de l'acte.
        if (exam.value?.name === examSchedule) sansEffet.value = phraseRetraitCandidats(out, () => row.student_name || row.student);
        await relireTout();
      });
  } catch (e) { actError.value = e.message || 'Retrait refusé.'; }
}

/* ── S1 — MANDAT-39, lot 7 : inscrire des étudiants, modifier le calendrier ──
 * Les deux actes visent l'épreuve MONTRÉE (`exam`). Après l'acte, l'épreuve et la liste sont relues, et la phrase de
 * succès dit ce que la relecture montre. Les noms des salles et des enseignants viennent de `list_exam_options`, à la
 * garde de l'acte : qui ne peut pas écrire voit les identifiants. */
const choix = ref({});               // { filière: { courses, rooms, instructors } }
const choixDe = (e) => choix.value[e?.program];
const inscription = ref(false);
const calendrier = ref(null);
const deplacement = ref(null);       // { values, vu, saisie } : ce qui attend une confirmation (DEC-393)
const ecart = computed(() => ecartSeance(exam.value));
const formError = ref('');
const fait = ref(null);

async function lireChoix(program) {
  if (!choix.value[program]) {
    const lus = await listExamOptions({ program });
    choix.value = { ...choix.value, [program]: lus };   // après l'attente : une autre filière a pu être lue entre-temps
  }
  return choix.value[program];
}
function annonces() { fait.value = null; formError.value = ''; actError.value = ''; sansEffet.value = ''; created.value = ''; }
function fermerActes() { inscription.value = false; calendrier.value = null; deplacement.value = null; lien.value = null; fait.value = null; formError.value = ''; }
function ouvrirInscription() { annonces(); inscription.value = true; }
async function ouvrirCalendrier() {
  annonces();
  const e = exam.value;
  try {
    await jouer(async () => {
      const lus = await lireChoix(e.program);
      if (exam.value?.name === e.name) calendrier.value = champsCalendrier(exam.value, lus, EXAM_TYPES, MODALITIES);
    });
  } catch (err) { actError.value = err.message || 'Les salles et les enseignants n’ont pas pu être lus.'; }
}
/* ── S1 — MANDAT-40, lot 68 : lier l'épreuve à sa séance, puis publier cette séance ──
 * `update_exam_schedule` acceptait le lien ; aucun écran ne l'envoyait. L'unicité (une séance, une épreuve) est jugée
 * par le serveur. Les séances se lisent dans le semestre montré : sans cela, celles de l'an passé étaient proposées.
 * S2 — MANDAT-41, lot 3 (DEC-393) : l'épreuve liée prend la date, les heures et la salle de sa séance. */
const lien = ref(null);
const lireSeance = (s, e) => [horaire(s), s.room_name || nomSalle(s.room, choixDe(e)), s.student_group, s.custom_planning_status].filter((x) => x && x !== '—').join(' · ');
async function ouvrirLien() {
  annonces();
  const e = exam.value;
  try {
    await jouer(async () => {
      const prises = new Set(exams.value.filter((x) => x.name !== e.name).map((x) => x.source_course_schedule));
      const seances = (await listSchedules({ program: e.program, course: e.course, date_from: term.value?.start, date_to: term.value?.end, limit: 500 }))
        .filter((s) => s.is_exam && s.custom_status !== 'Annulé' && !prises.has(s.name));
      if (exam.value?.name !== e.name) return;
      if (!seances.length) {
        actError.value = 'Aucune séance d’épreuve du module « ' + (e.course_name || e.course) + ' » n’est libre au planning ce semestre. Elle s’y crée d’abord, avec le type de l’épreuve.';
        return;
      }
      lien.value = [{ key: 'source_course_schedule', label: 'Séance du planning', type: 'select', required: true, initial: annulee.value ? '' : e.source_course_schedule || '',
        options: seances.map((s) => ({ value: s.name, label: lireSeance(s, e) })) }];
    });
  } catch (err) { actError.value = err.message || 'Les séances n’ont pas pu être lues.'; }
}
async function lier({ source_course_schedule }) {
  const e = exam.value;
  if (!e || !source_course_schedule) return;
  const seance = lien.value[0].options.find((o) => o.value === source_course_schedule);
  formError.value = '';
  try {
    await jouer(async () => {
      await updateExamSchedule({ name: e.name, values: { source_course_schedule } });
      lien.value = null;
    }, async () => {
      await relireTout();
      if (selectedId.value !== e.name) return;
      const prise = seance && !seance.label.startsWith(horaire(e)) ? ' L’épreuve en prend la date, les heures et la salle (elle était inscrite au ' + horaire(e) + ').' : '';
      fait.value = { lead: 'Séance liée.', text: (seance?.label || '') + '.' + prise };
    });
  } catch (err) { formError.value = err.message || 'Rien n’a été enregistré.'; }
}
async function publier() {
  annonces();
  const e = exam.value;
  try {
    await jouer(async () => {
      const [ligne] = (await publishSchedules({ schedules: [e.source_course_schedule] }))?.lines || [];
      if (ligne?.status !== 'ok') throw new Error(ligne?.reason || 'La séance n’a pas été publiée.');
      fait.value = { lead: 'Séance publiée.', text: 'Les étudiants de son groupe la voient dans leur emploi du temps.' };
    }, relireTout);
  } catch (err) { actError.value = err.message || 'Publication refusée.'; }
}
const relireTout = () => Promise.all([loadExam(), reload()]);

async function inscrire(etudiants) {
  const examen = exam.value?.name;
  if (!examen) return;
  formError.value = '';
  const noms = new Map(etudiants.map((s) => [s.student, s.student_name]));
  try {
    await jouer(async () => {
      const out = await addExamStudents({ exam_schedule: examen, students: JSON.stringify([...noms.keys()]) });
      inscription.value = false;
      return out;
    }, async (out) => {
      await relireTout();
      if (selectedId.value !== examen) return;
      const { fait: ajoutes, reste } = phraseInscription(out, (s) => noms.get(s) || s);
      if (ajoutes) fait.value = { lead: 'Inscription faite.', text: ajoutes + (published.value && !annulee.value ? ' Prévenez-les : la séance est déjà publiée.' : '') };
      sansEffet.value = reste;
    });
  } catch (e) { formError.value = e.message || 'Rien n’a été enregistré.'; }
}
async function modifierCalendrier(saisie) {
  const e = exam.value;
  if (!e) return;
  formError.value = '';
  const values = modifications(calendrier.value.filter((c) => !c.fixed), calendrierEnPlace(e), saisie);
  if (!values) { formError.value = 'Rien n’a changé.'; return; }
  await enregistrer(e, values, saisie);
}
/** Un déplacement que des personnes ont à apprendre se confirme d'abord ; le reste s'enregistre. Un conflit revient du serveur. */
async function enregistrer(e, values, saisie = null, confirmation = {}) {
  let schedule = null;
  try {
    await jouer(async () => {
      if (e.has_linked_schedule && deplace(values) && !deplacement.value) {
        const vu = await checkExamMove({ name: e.name, values });
        if (vu.moved && vu.published && !vu.conflicts.length) { calendrier.value = null; deplacement.value = { values, vu, saisie }; return false; }
      }
      schedule = (await updateExamSchedule({ name: e.name, values, ...confirmation }))?.schedule;
      calendrier.value = null; deplacement.value = null;
      return true;
    }, async (enregistre) => {
      if (!enregistre) return;
      await relireTout();
      const lue = exam.value;
      if (selectedId.value !== e.name) return;
      fait.value = { lead: schedule?.moved ? 'Épreuve déplacée.' : 'Épreuve modifiée.',
        text: (!lue ? 'Elle n’a pas pu être relue.' : horaire(lue) + (lue.room ? ', ' + nomSalle(lue.room, choixDe(lue)) : ', sans salle') + '.') + phraseDeplacement(schedule) };
    });
  } catch (err) {
    formError.value = err.message || 'Rien n’a été enregistré.';
    if (!calendrier.value && !deplacement.value) actError.value = formError.value;
  }
}
function deplacer(assume) { formError.value = ''; return enregistrer(exam.value, deplacement.value.values, null, assume ? { confirm_short_notice: 1 } : {}); }
/** Renoncer rend le formulaire, avec ce qui y avait été saisi. */
function renoncer() {
  const { saisie } = deplacement.value;
  deplacement.value = null; formError.value = '';
  if (saisie) calendrier.value = champsCalendrier(exam.value, choixDe(exam.value) || {}, EXAM_TYPES, MODALITIES).map((c) => (c.fixed ? c : { ...c, initial: saisie[c.key] ?? c.initial }));
}
/** L'épreuve et sa séance, remises au même endroit : celui de l'une ou celui de l'autre. */
function accorder(lieu) {
  annonces();
  return enregistrer(exam.value, { schedule_date: String(lieu.schedule_date).slice(0, 10), from_time: lieu.from_time, to_time: lieu.to_time, ...(lieu.room ? { room: lieu.room } : {}) });
}
// Les noms affichés : lus une fois par filière, sans bruit s'ils ne se lisent pas (l'identifiant reste).
watch(() => can('write:exams') && exam.value?.program, (p) => { if (p) lireChoix(p).catch(() => {}); });

/* ── MANDAT-16 (G-E7) — la création d'une épreuve, portée de la maquette validée et branchée.
 * Les choix viennent de `list_exam_options` (modules de la filière, salles, enseignants actifs) ; les
 * vocabulaires du type et de la modalité sont ceux de la maquette, pris dans les options du doctype
 * `Exam Schedule` (le serveur refuse toute autre valeur). L'année et le semestre partent du contexte :
 * l'épreuve créée apparaît dans la liste qu'il filtre. ── */
const EXAM_TYPES = [
  { v: 'EXM', l: 'EXM — examen' }, { v: 'DS', l: 'DS' }, { v: 'CC', l: 'CC' },
  { v: 'ORAL', l: 'ORAL' }, { v: 'Soutenance', l: 'Soutenance' },
];
const MODALITIES = ['Écrit', 'Pratique', 'Mixte'];
const scope = useProgramScope();
const creating = ref(false);
const created = ref('');
const createError = ref('');
const createBusy = ref(false);
const optionsError = ref('');
const options = ref({ courses: [], rooms: [], instructors: [] });
const emptyForm = () => ({ course: '', exam_type: 'EXM', exam_modality: 'Écrit', schedule_date: '',
  from_time: '', to_time: '', room: '', examiner: '' });
const form = ref(emptyForm());
// Revue adversariale (lot 7) : le module doit être l'un de ceux AFFICHÉS — après un changement de filière, un module
// de l'ancienne restait choisi (le sélecteur paraissait vide) et l'épreuve se créait sur lui.
const moduleAffiche = computed(() => options.value.courses.some((c) => c.course === form.value.course));
const canCreate = computed(() => {
  const f = form.value;
  return !!(moduleAffiche.value && !optionsLoading.value && f.exam_type && f.schedule_date && f.from_time && f.to_time
    && f.to_time > f.from_time);
});
// Audit de conception (lot 7) : le bouton grisé dit ce qui manque (patron de la saisie des reliquats).
const createMissing = computed(() => {
  const f = form.value;
  if (optionsLoading.value) return 'Les modules de la filière se chargent.';
  const manque = [!moduleAffiche.value && 'le module', !f.schedule_date && 'la date', !f.from_time && 'l’heure de début',
    !f.to_time && 'l’heure de fin'].filter(Boolean);
  if (manque.length) return 'À choisir : ' + manque.join(', ') + '.';
  if (f.to_time <= f.from_time) return 'L’heure de fin vient après l’heure de début.';
  return '';
});
const optionsLoading = ref(false);
let seqOptions = 0;

async function loadExamOptions() {
  // Revue adversariale (lot 7) : les choix d'une filière quittée ne survivent pas — ni dans le formulaire, ni par une
  // réponse arrivée après celle de la filière suivante (garde de séquence).
  const n = ++seqOptions;
  optionsError.value = '';
  options.value = { courses: [], rooms: [], instructors: [] };
  form.value = { ...form.value, course: '', room: '', examiner: '' };
  if (!scope.program.value) { optionsLoading.value = false; return; }
  optionsLoading.value = true;
  try {
    const o = await listExamOptions({ program: scope.program.value });
    if (n === seqOptions) options.value = o;
  } catch (e) {
    if (n === seqOptions) optionsError.value = e.message || 'Les choix du formulaire n’ont pas pu être lus.';
  } finally { if (n === seqOptions) optionsLoading.value = false; }
}
async function openCreate() {
  created.value = ''; createError.value = '';
  form.value = emptyForm();
  creating.value = true;
  try {
    await scope.load();
  } catch (e) {
    // Revue adversariale (lot 7) : la liste des filières en échec se dit, elle ne laisse plus un formulaire muet.
    optionsError.value = e.message || 'Les filières n’ont pas pu être lues.';
    return;
  }
  await loadExamOptions();
}
async function createExam() {
  if (!canCreate.value) return;
  createError.value = '';
  const f = form.value;
  try {
    createBusy.value = true;
    const out = await createExamSchedule({ values: {
      course: f.course, exam_type: f.exam_type, exam_modality: f.exam_modality,
      schedule_date: f.schedule_date, from_time: f.from_time, to_time: f.to_time,
      room: f.room || null, examiner: f.examiner || null,
      academic_year: params.value.academic_year || null, academic_term: params.value.term || null,
    } });
    const c = options.value.courses.find((x) => x.course === f.course) || {};
    const r = options.value.rooms.find((x) => x.room === f.room) || {};
    const t = EXAM_TYPES.find((x) => x.v === f.exam_type) || {};
    created.value = [(c.module_code || f.course) + ' — ' + (t.l || f.exam_type) + ' du ' + dateFr(f.schedule_date)
      + ', ' + f.from_time + ' – ' + f.to_time + (r.room_name ? ', ' + r.room_name : ''),
    'à peupler, puis à publier (' + out.name + ').'].join(' : ');
    creating.value = false;
    // Q-40-11 : un module partagé est porté par une autre filière, et l'épreuve est rangée sous elle : l'écran le dit
    // et y va, sinon l'épreuve créée ne serait pas dans la liste montrée.
    if (out.program && out.program !== scope.program.value) {
      const porteuse = scope.options.value.find((p) => p.name === out.program);
      created.value += ' Ce module est porté par la filière « ' + ((porteuse && porteuse.program_name) || out.program) + ' » : '
        + (porteuse ? 'l’épreuve y est rangée, la liste la montre.' : 'l’épreuve y est rangée, hors de la liste montrée ici.');
      if (porteuse) { scope.pick(out.program); await nextTick(); }
    }
    selectedId.value = out.name;
    // Relecture G4 (constat 5) : le drapeau de la création tient jusqu'à la relecture de la liste — avant, il
    // retombait pendant qu'elle courait.
    await reload();
  } catch (e) { createError.value = e.message || 'La création a été refusée. Rien n’a été enregistré.'; }
  finally { createBusy.value = false; }
}
function dateFr(iso) {
  return iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}
watch(() => scope.program.value, () => { if (creating.value) loadExamOptions(); });

// D-GESTION-FILIERE-NON-FILTREE-01 : la liste est celle de la filière choisie, comme son titre le dit.
function reload() {
  const filiere = scope.program.value;
  // Une portée lue et vide (aucune filière) se lit sans filière : le serveur rend une liste vide, et l'écran le dit.
  if (!params.value.academic_year || (!filiere && !scope.loaded.value)) return undefined;
  return listRes.load({ ...params.value, ...(filiere ? { program: filiere } : {}) });
}
function loadExam() { return selectedId.value ? examRes.load({ name: selectedId.value }) : undefined; }

onMounted(async () => { await scope.load().catch(() => {}); reload(); });
// Revue adversariale (lot 7) : une épreuve d'un autre semestre ne reste pas affichée sous le contexte nouveau.
// Relecture G4 (constat 5) : le peuplement ouvert visait l'épreuve d'avant — il se ferme avec elle.
watch([params, scope.program], () => { selectedId.value = null; populateOpen.value = false; fermerActes(); reload(); });
// S2 — MANDAT-41, lot 3 : le planning renvoie à l'épreuve d'une séance (`?epreuve=`) ; elle s'ouvre, une fois.
let demandee = String(useRoute()?.query?.epreuve || '');
// Demandée, elle s'ouvre même si la liste du semestre affiché ne la porte pas.
watch(exams, (e) => { if (!selectedId.value && (demandee || e.length)) { selectedId.value = demandee || e[0].name; demandee = ''; } });
watch(selectedId, () => {
  sansEffet.value = '';
  fermerActes();
  if (populateOpen.value) { populateOpen.value = false; populateError.value = ''; report.value = null; }
  loadExam();
});
// Le groupe source n'est lu qu'à l'ouverture du peuplement : inutile avant.
watch(populateOpen, (open) => { if (open) { report.value = null; loadGroupOptions(); } });
watch(selectedGroup, (g) => { if (g) groupRes.load({ name: g }); });
</script>

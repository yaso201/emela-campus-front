<template>
  <div>
    <header class="mb-4 flex flex-wrap items-start justify-between gap-5">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Notes · <b class="font-semibold text-ln-gray-900">Délibération</b>
        </p>
        <!-- P20 (PC1B) : sans jury choisi, la page a SON titre. S2 — MANDAT-41, lot 22 : avec un jury, le titre dit SON semestre ; il annonçait
             un « jury de fin d'année » au jury du semestre 1. -->
        <h1 v-if="!subject" class="text-h1 tracking-tight text-ln-gray-900">Avant le jury</h1>
        <h1 v-else class="text-h1 tracking-tight text-ln-gray-900">Jury{{ semestreDuJury }} — {{ dash.program_label || dash.program || '…' }}</h1>
        <p v-if="!subject" class="mt-1 text-body-sm text-ln-gray-500">
          Les résultats de semestre de la cohorte, leur calcul, et le jury à ouvrir
        </p>
        <p v-else class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <div v-if="subject" class="flex flex-wrap items-center gap-2">
        <!-- ⚠️ La synthèse est le DÉFAUT, pas une option. Le lot 2 l'a tranché
             comme une mesure : quatorze colonnes ne tiennent pas dans 1280 px
             avec le bloc de décision épinglé. -->
        <span class="inline-flex h-[30px] overflow-hidden rounded-sm-ln border border-ln-gray-300 text-caption">
          <button v-for="t in TABS" :key="t.key" type="button"
                  class="px-3 font-medium"
                  :class="t.key === tab ? 'bg-ln-blue-900 font-semibold text-white' : 'text-ln-gray-700'"
                  @click="tab = t.key">{{ t.label }}</button>
        </span>
        <!-- S1, MANDAT-40, lot 50 : « Exporter » ne faisait rien. Le procès-verbal est le fichier que la clôture fige. S2 — MANDAT-41, lot 5 :
             le procès-verbal officiel, dès qu'il est établi. -->
        <a v-if="dash.minutes" :href="lienProcesVerbal(dash.minutes.name)" target="_blank" rel="noopener" class="ln-btn-secondary">Procès-verbal</a>
        <a v-else-if="dash.pv_attachment" :href="dash.pv_attachment" target="_blank" rel="noopener" class="ln-btn-secondary">Procès-verbal</a>
        <!-- S2 — MANDAT-41, lot 5 (DEC-392) : la clôture revient à la présidence de CE jury. Le serveur le dit (`can_close`). -->
        <button v-if="dash.can_close && toutLu" ref="boutonClore" type="button" class="ln-btn-primary" :disabled="busy" @click="closeOpen = true">
          Clore la délibération…
        </button>
      </div>
    </header>

    <!-- F3-PROV : LE SUJET VOYAGE DANS L'ADRESSE (?deliberation=…) — plus
         d'identifiant codé en dur. Et SANS sujet, l'écran LE DIT : il ne
         montre aucune délibération arbitraire (un lien qui ressemble à un
         succès est pire qu'un lien mort — la leçon du bilan de charge). -->
    <template v-if="!subject">
      <!-- MANDAT-14 (G-M2, C5) : avant le jury, les résultats de semestre de la cohorte et leur calcul. -->
      <CohortResultsPanel />
      <div v-if="can('deliberate')" class="mb-4">
        <!-- S2 — MANDAT-41, lot 19 : sans semestre, le jury se composait en entier, puis le serveur le refusait. -->
        <button type="button" class="ln-btn-primary" :disabled="!params.term" @click="openOpenPanel">Ouvrir une délibération…</button>
        <span v-if="!params.term" class="ml-3 text-caption text-ln-gray-600">Un jury porte sur un semestre : choisissez-le en haut de la page.</span>
      </div>
      <StateBanner variant="info" lead="Aucune délibération sélectionnée.">
        Choisissez un jury ci-dessous pour lire ses résultats et ses décisions.
      </StateBanner>
      <section class="overflow-hidden rounded-md-ln border border-ln-gray-200" aria-label="Choisir une délibération">
        <BlockState v-if="listState !== 'ready'" :state="listState" :title="listState === 'error' ? 'Lecture impossible' : 'Aucune délibération'"
                    :message="listState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Aucun jury n’existe pour ce contexte. Les délibérations se créent à l’instruction, par le responsable de la scolarité.'"
                    :rows="4" :row-height="40" @retry="loadList" />
        <table v-else class="w-full text-body-sm">
          <thead>
            <tr class="border-b border-ln-gray-200 bg-ln-gray-50 text-left text-caption text-ln-gray-500">
              <th class="px-4 py-2 font-medium">Jury</th>
              <th class="px-4 py-2 font-medium">Filière</th>
              <th class="px-4 py-2 font-medium">Semestre</th>
              <th class="px-4 py-2 font-medium">Statut</th>
              <th class="px-4 py-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in deliberations" :key="d.name"
                class="cursor-pointer border-b border-ln-gray-100 last:border-0 hover:bg-ln-gray-50"
                @click="openDeliberation(d.name)">
              <td class="px-4 py-2.5 font-mono text-[12px] text-ln-blue-700">{{ d.name }}</td>
              <!-- Q18 : la filière par son libellé ; P16 : la date au format français. -->
              <td class="px-4 py-2.5">{{ d.program_label || d.program }}</td>
              <td class="px-4 py-2.5">{{ d.academic_term }}</td>
              <td class="px-4 py-2.5">{{ d.status }}</td>
              <td class="px-4 py-2.5">{{ jourFr(d.deliberation_date) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="listTruncated" class="border-t border-ln-gray-200 bg-ln-gray-50 px-4 py-2 text-caption text-ln-gray-500">
          Liste tronquée aux 200 plus récentes — affinez par l'année ou le statut.
        </p>
      </section>
    </template>

    <template v-else>
    <BlockState v-if="juryState !== 'ready'" class="mb-4" :state="juryState === 'error' ? 'error' : 'loading'" title="Jury illisible"
                message="Qui siège et qui préside n’a pas pu être lu : aucun acte n’est proposé. Réessayez." :rows="3" :row-height="36" @retry="reloadAll" />
    <JuryDeLaDeliberation v-if="dash.jury" :key="dash.name" :dash="dash" :relire="reloadAll" :perime="juryState !== 'ready'" />
    <StateBanner variant="info" lead="Colonne « Conseil pédagogique ».">
      Elle porte ce que janvier a produit pour chaque étudiant : les préconisations rendues, le constat
      du contrat de remédiation, et l'absence non justifiée à la convocation. Elle est
      <b class="font-semibold">lue en permanence</b>, non transmise — une préconisation rendue après la
      séance y figure aussi. Et elle ne décide rien : elle éclaire la décision du jury.
    </StateBanner>

    <StateBanner v-if="bloquees.length && can('deliberate')" variant="warning"
                 :lead="bloquees.length > 1 ? bloquees.length + ' décisions empêchent la clôture.' : 'Une décision empêche la clôture.'">
      {{ bloquees.map((r) => r.decision_blocked).join(' ') }} Retirez-{{ bloquees.length > 1 ? 'les' : 'la' }}, dans la colonne « Décision ».
    </StateBanner>
    <!-- S2 — MANDAT-41, lot 26 : avant que le jury se prononce, ce qui manque à chacun et qui n'est pas au tableau. -->
    <StateBanner v-if="manques" variant="warning" :lead="manques.lead" :text="manques.text" />
    <StateBanner v-if="absents" variant="warning" :lead="absents.lead" :text="absents.text" />
    <BlockState v-if="tableState !== 'ready'" :state="tableState === 'denied' ? 'loading' : tableState"
                :title="tableState === 'error' ? 'Lecture impossible' : 'Aucun étudiant à délibérer'"
                :message="tableState === 'error' ? 'La liste n’a pas pu être lue. Réessayez.' : 'Ce jury n’a pas encore d’étudiant instruit. La liste se construit à l’instruction, par le responsable de la scolarité.'"
                :rows="8" :row-height="44" class="mb-4" @retry="reload" />

    <template v-else>
      <!-- ⚠️ Un seul bloc défilant, et DEUX blocs épinglés : l'identité à gauche,
           conseil · proposition · décision à droite. Ce qui éclaire la décision ne
           quitte jamais le champ en même temps qu'elle. -->
      <div class="overflow-auto rounded-md-ln border border-ln-gray-200" style="max-height:560px">
        <table class="w-full border-collapse text-body-sm">
          <thead>
            <tr>
              <th :class="[stickyStu, headCell, headTop, headPin]" class="!text-left" :rowspan="tab === 'synth' ? 2 : 1">Étudiant</th>
              <template v-if="tab === 'synth'">
                <th :class="[headCell, headTop, headBg]" colspan="2" class="border-l border-ln-gray-200">{{ semestres.length > 1 ? termLabel(semestres[0]) : 'Semestre précédent' }}</th>
                <th :class="[headCell, headTop, headBg]" colspan="2" class="border-l border-ln-gray-200">{{ termLabel(semestres.at(-1)) || 'Semestre du jury' }}</th>
                <th :class="[headCell, headTop, headBg]" rowspan="2" class="border-l border-ln-gray-200">Année</th>
              </template>
              <template v-else>
                <th v-for="u in shownUes" :key="u" :class="[headCell, headTop, headBg]" class="!min-w-[62px] !max-w-[62px]">{{ u }}</th>
                <th :class="[headCell, headTop, headBg]" class="border-l border-ln-gray-200">Moy.</th>
                <th :class="[headCell, headTop, headBg]">Crédits</th>
              </template>
              <th :class="[stickyCps, headCell, headTop, headPin]" class="!text-left" :rowspan="tab === 'synth' ? 2 : 1">Conseil pédagogique</th>
              <th :class="[stickyProp, headCell, headTop, headPin]" class="!text-left" :rowspan="tab === 'synth' ? 2 : 1">Proposition</th>
              <th :class="[stickyDec, headCell, headTop, headPin]" class="!text-left" :rowspan="tab === 'synth' ? 2 : 1">Décision</th>
            </tr>
            <!-- ⚠️ SECONDE LIGNE D'EN-TÊTE, sur la synthèse seule. Sans elle, le
                 jury voyait sous « Semestre 1 » deux colonnes SANS NOM : l'une
                 portant « 10.85 / 33-36 », l'autre « UE 3.1 UE 3.2 ». Seule la
                 légende sous le tableau les nommait. Sur le tableau le plus dense
                 du système, une colonne de codes d'unité sans intitulé se lit mal
                 — et c'est justement l'information que « le jury voit lesquelles,
                 pas combien » doit rendre lisible.

                 Les cellules à `rowspan=2` restent collées en haut ; celles-ci se
                 collent SOUS elles, d'où le décalage explicite. -->
            <tr v-if="tab === 'synth'">
              <template v-for="n in 2" :key="'sub' + n">
                <th :class="[headCell, headSub, headBg]" class="!min-w-[92px] !max-w-[92px] !whitespace-normal !leading-tight border-l border-ln-gray-200">Moyenne · crédits</th>
                <th :class="[headCell, headSub, headBg]" class="!min-w-[104px] !max-w-[104px] !whitespace-normal !leading-tight">Unités non acquises</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <!-- `group` : c'est ce qui fait franchir le survol jusque dans les
                 colonnes épinglées, qui peignent leur propre fond et n'héritent
                 donc pas de celui de la ligne. -->
            <tr v-for="r in rows" :key="r.student" class="group"
                :class="r.student === selectedId ? 'bg-ln-blue-50' : 'hover:bg-ln-gray-50'">
              <td :class="[stickyStu, bodyCell, bodyPin(r)]" class="!text-left">
                <span class="block font-semibold text-ln-gray-900">{{ r.student_name }}</span>
                <span class="block font-mono text-[11px] text-ln-gray-500">{{ r.student }}</span>
                <!-- S2 — MANDAT-41, lot 22 : le compteur et le drapeau que DEC-292 (C4) présente au jury ; le serveur les rendait, l'écran les taisait. -->
                <span v-if="direLesAbsences(r)" class="block whitespace-normal text-[11px] leading-snug" :class="r.attendance_exceeded ? 'font-semibold text-ln-error' : 'text-ln-gray-500'">{{ direLesAbsences(r) }}</span>
                <span v-if="direLesManques(r)" class="block whitespace-normal text-[11px] leading-snug text-[var(--ln-warning-ink)]">{{ direLesManques(r) }}</span>
              </td>

              <template v-if="tab === 'synth'">
                <!-- ⚠️ `<template v-for>`, PAS un `<td>` enveloppant. Une cellule
                     de tableau n'est admise que comme enfant de `<tr>` : la
                     première version enveloppait les deux cellules d'un semestre
                     dans un `<td class="contents">`, ce que le compilateur Vue
                     accepte et que le DOM rend littéralement — un `<td>` dans un
                     `<td>`.

                     La conséquence n'était pas cosmétique : l'alignement des trois
                     colonnes épinglées dépendait alors de `display:contents`
                     honoré sur une imbrication invalide. Non honoré, le corps
                     comptait sept fentes contre neuf à l'en-tête, et
                     `conseil · proposition · décision` se décalait de deux
                     colonnes — c'est-à-dire que la garantie sur laquelle cet écran
                     est construit tombait. Plus un modèle d'accessibilité rompu :
                     une cellule contenant des cellules, sans position.

                     `<template>` ne génère aucun élément. Le patron était déjà
                     employé deux lignes plus haut ; il n'avait pas été appliqué
                     ici. -->
                <template v-for="sem in [r.previous_semester_result, r.semester_result]" :key="sem.name">
                  <td :class="bodyCell" class="!min-w-[92px] !max-w-[92px] border-l border-ln-gray-200 font-semibold">
                    {{ fmt(sem.semester_average) }}
                    <span class="block text-[11px] font-medium text-ln-gray-500">
                      {{ credits(sem.total_ects_earned) }} / {{ credits(sem.total_ects_possible) }}
                    </span>
                  </td>
                  <!-- ⚠️ Les unités non acquises sont NOMMÉES, pas comptées : le
                       jury voit lesquelles. Un clic ouvre le panneau latéral. -->
                  <td :class="bodyCell" class="!min-w-[104px] !max-w-[104px] !whitespace-normal !leading-tight">
                    <template v-if="sem.unacquired.length">
                      <!-- MANDAT-33 (lot E, G4 constat 2) : le tableau reste à l'écran pendant la relecture d'une décision ;
                           l'unité tout juste décidée, encore rouge, ne rouvre pas son panneau sur la copie d'avant. -->
                      <button v-for="u in sem.unacquired" :key="u" type="button" :disabled="busy"
                              class="mr-1 font-semibold text-ln-error underline decoration-dotted disabled:cursor-not-allowed disabled:text-ln-gray-400"
                              @click="openUe(r, u)">{{ u }}</button>
                    </template>
                    <span v-else class="text-ln-gray-400">—</span>
                  </td>
                </template>
                <td :class="bodyCell" class="!min-w-[92px] !max-w-[92px] border-l border-ln-gray-200 font-semibold">
                  {{ fmt(r.annual_average) }}
                  <span class="block text-[11px] font-medium text-ln-gray-500">indicative</span>
                </td>
              </template>

              <template v-else>
                <td v-for="u in shownUes" :key="u" :class="[bodyCell, ueTone(r, u)]"
                    class="!min-w-[62px] !max-w-[62px] font-semibold">
                  {{ ueValue(r, u) }}
                </td>
                <td :class="bodyCell" class="border-l border-ln-gray-200 font-semibold">{{ fmt(termAvg(r)) }}</td>
                <td :class="bodyCell">{{ termCredits(r) }}</td>
              </template>

              <!-- ⚠️ Trois informations lisibles d'un coup d'œil, et un lien pour
                   le reste. Le tableau est déjà le plus dense du système. -->
              <td :class="[stickyCps, bodyCell, bodyPin(r)]" class="!text-left !whitespace-normal !leading-snug">
                <template v-if="hasCouncil(r)">
                  <StatusPill v-for="(p, i) in r.cps_history.preconisations" :key="'p' + i"
                              class="mr-1 mb-0.5" :status="cpsTone(p)" :label="cpsLabel(p)" />
                  <!-- ⚠️ `renvoyee` est la clé du ton ROUGE au vocabulaire de
                       StatusPill. J'avais écrit `refuse`, qui n'existe pas : le
                       repli rend une pastille GRISE. Le signal le plus grave de
                       cette colonne — l'absence non justifiée à la convocation,
                       « le seul effet automatique de la séance » — s'affichait donc
                       à côté du gris « Aucune préconisation », indistinguable d'un
                       brouillon. Le libellé est surchargé, donc « Renvoyée » ne
                       s'affiche jamais. -->
                  <StatusPill v-for="(a, i) in r.cps_history.unjustified_cps_absences" :key="'a' + i"
                              class="mr-1 mb-0.5" status="renvoyee" label="Absent non justifié" />
                  <button type="button" class="text-[11.5px] font-semibold text-ln-blue-600 underline"
                          @click="openCouncil(r)">détail</button>
                </template>
                <span v-else class="text-ln-gray-400">Aucune préconisation</span>
              </td>

              <td :class="[stickyProp, bodyCell, bodyPin(r)]" class="!text-left">
                <span v-if="r.decision" class="whitespace-normal leading-tight text-ln-gray-900">{{ enMots(DECISIONS, r.decision) }}</span>
                <span v-else class="text-ln-gray-400">{{ clos || r.departed ? 'sans décision' : 'à instruire' }}</span>
              </td>

              <td :class="[stickyDec, bodyCell, bodyPin(r)]" class="!text-left">
                <span v-if="r.new_academic_status" class="inline-flex items-center gap-1.5 text-caption font-semibold text-ln-success">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4.5 4.5L19 7" /></svg>
                  {{ enMots(STATUTS, r.new_academic_status) }}
                </span>
                <!-- S2 — MANDAT-41, lot 13 : un étudiant parti n'attend plus rien, mais son relevé dépend du jury ; une décision instruite se retire
                     avant la clôture. -->
                <span v-else-if="!r.decision && r.departed" class="text-caption text-ln-gray-500">{{ r.academic_status_label }}
                  <button v-if="can('deliberate') && enCours" type="button" :disabled="busy" @click="openDecision(r, false)"
                          class="mt-0.5 block font-semibold text-ln-blue-600 underline disabled:text-ln-gray-400">Se prononcer…</button></span>
                <span v-else-if="!r.decision && can('deliberate') && enCours" class="flex gap-1.5">
                  <!-- « Suivre » pré-remplit depuis la PROPOSITION serveur si elle existe ;
                       sans proposition, les deux boutons ouvrent le même formulaire vide
                       (jamais un défaut inventé). -->
                  <button type="button" class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                          :disabled="busy" @click="openDecision(r, true)">Suivre</button>
                  <button type="button" class="inline-flex h-[26px] items-center rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                          :disabled="busy" @click="openDecision(r, false)">Autre…</button>
                </span>
                <button v-if="r.decision && can('deliberate') && enCours" type="button" :disabled="busy" @click="ouvrirRetrait(r)"
                        class="mt-0.5 block text-caption font-semibold underline disabled:text-ln-gray-400" :class="r.decision_blocked ? 'text-ln-error' : 'text-ln-blue-600'">Retirer</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1.5 text-caption text-ln-gray-500">
        <span><b class="font-semibold text-ln-gray-900">Synthèse</b> — les deux semestres côte à côte ; l'onglet d'un semestre ouvre le détail, unité par unité.</span>
        <span><b class="font-semibold text-ln-gray-900">Unités non acquises</b> — cliquez sur un code pour lire la moyenne et les crédits de l'unité.</span>
        <span><b class="font-semibold text-ln-gray-900">Moyenne annuelle</b> — indicative : elle ne décide de rien.</span>
      </div>

      <!-- S2 — MANDAT-41, lot 5 : ce bandeau disait encore que la lecture des étudiants sans décision « n'existe pas côté serveur » : elle existe. -->
      <p v-if="missingRoster" class="mt-4 flex items-start gap-3 rounded-md-ln border border-dashed border-ln-warning bg-ln-warning-bg p-4 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
        <svg class="mt-0.5 h-4 w-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.5 20h19z" /><path d="M12 10v4.5M12 17.4v.2" /></svg>
        <span><b class="font-semibold">{{ sansDecision }} {{ sansDecision >= 2 ? 'étudiants' : 'étudiant' }} sur {{ total }}
          {{ clos ? (sansDecision >= 2 ? 'n’ont pas eu' : 'n’a pas eu') + ' de décision.' : (sansDecision >= 2 ? 'attendent' : 'attend') + ' encore une décision.' }}</b>
          {{ clos ? (dash.minutes ? 'Le procès-verbal ' + (sansDecision >= 2 ? 'les' : 'le') + ' nomme.' : '') : 'La clôture reste possible : le procès-verbal nomme alors chaque étudiant sans décision.' }}</span>
      </p>
    </template>

    <!-- Le panneau latéral : préconisations, ou détail d'une unité -->
    <aside v-if="panel" class="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-auto border-l border-ln-gray-300 bg-white shadow-elevated">
      <header class="flex items-start gap-3 border-b border-ln-gray-200 px-5 py-4">
        <div>
          <p class="text-caption text-ln-gray-500">{{ panel.kind === 'ue' ? 'Unité' : 'Conseil pédagogique' }}</p>
          <h3 class="mt-0.5 text-h3 text-ln-gray-900">{{ panel.title }}</h3>
          <p class="mt-0.5 text-caption text-ln-gray-500">{{ panel.student_name }}</p>
        </div>
        <!-- D-FRONT-LARGEURS-ETROITES-01 : une cible de 24 px au moins. -->
        <button type="button" class="ml-auto inline-flex h-6 w-6 items-center justify-center text-ln-gray-500" aria-label="Fermer" @click="panel = null">✕</button>
      </header>

      <div v-if="panel.kind === 'ue'" class="px-5 py-4">
        <dl class="flex flex-col gap-2.5">
          <div v-for="row in panel.rows" :key="row.k" class="flex items-baseline gap-3 border-b border-ln-gray-100 pb-2 last:border-b-0">
            <dt class="w-[132px] flex-shrink-0 text-caption text-ln-gray-500">{{ row.k }}</dt>
            <dd class="text-body-sm text-ln-gray-900">{{ row.v }}</dd>
          </div>
        </dl>
        <p v-if="panel.floorNote" class="mt-4 rounded-sm-ln bg-ln-error-bg p-3 text-caption leading-snug text-[#7A2020]">
          {{ panel.floorNote }}
        </p>
        <!-- Décision de jury SUR L'UNITÉ (M3 g6) — distincte de la décision sur
             l'étudiant. Deux natures serveur : rattrapage confirmé / validée par
             le jury. Le fondement est obligatoire → bouton inerte sans lui. -->
        <div v-if="can('deliberate') && enCours && panel.ueResultId" class="mt-4 rounded-md-ln border border-ln-gray-200 p-3.5">
          <p class="text-body-sm font-semibold text-ln-gray-900">Décision de jury sur l'unité</p>
          <div class="mt-2 flex flex-col gap-2">
            <label v-for="k in UE_KINDS" :key="k.value"
                   class="flex min-h-[36px] cursor-pointer items-center gap-3 rounded-sm-ln border px-3 text-body-sm"
                   :class="k.value === ueKind ? 'border-ln-blue-800 bg-ln-blue-50 font-semibold text-ln-blue-900' : 'border-ln-gray-300 text-ln-gray-700'">
              <input v-model="ueKind" type="radio" :value="k.value" name="ue-kind" class="h-4 w-4 accent-ln-blue-800" />
              {{ k.label }}
            </label>
          </div>
          <!-- Le fondement est un VOCABULAIRE serveur (Select ue_result.jury_validation_basis),
               pas du texte libre — et il ne concerne QUE la validation par le jury. Un rattrapage
               confirmé n'a pas de fondement : la loi (Art. 29.2) le pose, pas l'indulgence. -->
          <div v-if="ueKind === 'jury_validated'" class="mt-3">
            <label class="text-caption font-semibold text-ln-gray-700">Fondement (Art. 33.2 / 30.1)</label>
            <select v-model="ueBasis"
                    class="mt-1 w-full rounded-sm-ln border border-ln-gray-300 bg-white p-2.5 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600">
              <option value="" disabled>— choisir le fondement —</option>
              <option v-for="b in UE_BASES" :key="b" :value="b">{{ b }}</option>
            </select>
          </div>
          <div class="mt-3 flex justify-end">
            <button type="button" class="ln-btn-primary"
                    :disabled="!ueKind || (ueKind === 'jury_validated' && !ueBasis) || busy"
                    @click="submitUeDecision">Appliquer au procès-verbal</button>
          </div>
        </div>
      </div>

      <div v-else class="px-5 py-4">
        <p class="mb-3 text-caption leading-relaxed text-ln-gray-600">
          Ces informations sont <b class="font-semibold text-ln-gray-900">présentées au jury</b>, elles ne
          sont pas des décisions. Le conseil pédagogique ne prononce rien.
        </p>
        <article v-for="(p, i) in panel.preconisations" :key="i"
                 class="mb-3 rounded-md-ln border border-ln-gray-200 p-3.5 last:mb-0">
          <p class="flex flex-wrap items-center gap-2">
            <b class="text-body-sm font-semibold text-ln-gray-900">{{ p.kind }}</b>
            <StatusPill :status="cpsTone(p)" :label="p.status" />
            <span class="text-caption text-ln-gray-500">{{ termLabel(p.academic_term) }}</span>
          </p>
          <p class="mt-1.5 text-caption leading-relaxed text-ln-gray-700">{{ p.details }}</p>
          <p v-if="p.finding" class="mt-2 border-t border-ln-gray-100 pt-2 text-caption leading-relaxed text-ln-gray-700">
            <b class="font-semibold text-ln-gray-900">Constat :</b> {{ p.finding }}
            <span v-if="p.closed_on" class="text-ln-gray-500">— posé le {{ enClair(p.closed_on) }}</span>
          </p>
          <p v-else-if="p.kind.includes('Contrat')" class="mt-2 border-t border-ln-gray-100 pt-2 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <b class="font-semibold">Aucun constat n'a été posé.</b> Le contrat a été rendu ; son constat
            manque. Le jury le lit <b class="font-semibold">tel quel</b> — ce n'est pas un blocage, et le
            propriétaire du contrat peut encore le poser.
          </p>
        </article>
        <article v-for="(a, i) in panel.absences" :key="'a' + i"
                 class="rounded-md-ln border border-ln-error bg-ln-error-bg p-3.5">
          <b class="text-body-sm font-semibold text-[#7A2020]">Absence non justifiée à la convocation</b>
          <p class="mt-1.5 text-caption leading-relaxed text-[#7A2020]">
            Séance du {{ enClair(a.session_date) }} ({{ termLabel(a.academic_term) }}). C'est le
            <b class="font-semibold">seul effet automatique</b> de la séance du conseil : l'absence est
            portée au jury, sans qu'aucune décision n'en découle.
          </p>
        </article>
      </div>
    </aside>

    <ClotureDeliberation v-if="closeOpen && dash.name === subject" :key="dash.name" :dash="dash" :rows="rows" @fermer="fermerLaCloture" @clos="apresCloture" />

    <StateBanner v-if="actError" variant="error" lead="L'acte a échoué." :text="actError" class="mt-4" />

    <DecisionForm v-if="decisionRow" :row="decisionRow" :initial="decisionInitial"
                  :error="decisionError" :busy="busy"
                  @cancel="decisionRow = null" @submit="submitDecision" />
    <RetirerDecision v-if="retrait" :row="retrait" :error="retraitError" :busy="busy" @cancel="retrait = null" @submit="retirer" />
    </template>

    <DeliberationOpenPanel v-if="openPanelShown" :options="openOptions"
                           :year-label="params.academic_year || ''" :term-label="termLabel(params.term)"
                           :error="openError" :busy="busy"
                           @cancel="openPanelShown = false" @program="loadOpenLevels" @submit="submitOpen" />
  </div>
</template>

<script setup>
/**
 * Grappe 6 · l'écran le plus difficile du système.
 *
 * ═══ CE QUI LE REND DIFFICILE, ET COMMENT IL S'EN SORT ═══
 *
 * 1. QUATORZE UNITÉS NE TIENNENT PAS. Le lot 2 l'a tranché comme une MESURE, pas
 *    un arbitrage : avec le bloc de décision épinglé, quatorze colonnes forcent un
 *    défilement horizontal sur quatre-vingt-seize lignes. La SYNTHÈSE est donc le
 *    défaut — deux blocs de semestre, moyenne, crédits, et les unités non acquises
 *    NOMMÉES — et le détail s'ouvre par onglet.
 *
 * 2. CE QUI ÉCLAIRE LA DÉCISION NE DOIT PAS QUITTER LE CHAMP EN MÊME TEMPS QU'ELLE.
 *    Deux blocs épinglés : l'identité à gauche, `conseil · proposition · décision`
 *    à droite. Les unités défilent entre les deux.
 *
 * 3. LA COLONNE DU CONSEIL EST L'AJOUT QUI DONNE SON SENS AU DISPOSITIF. Sans
 *    elle, le conseil pédagogique de janvier ne sert à rien. Elle porte trois
 *    choses lisibles d'un coup d'œil — types, constat, absence à la convocation —
 *    et un lien vers le panneau latéral pour le reste.
 *
 * 4. ELLE NE DÉCIDE RIEN. La docstring serveur le dit dans les mêmes termes que la
 *    maquette : « des INFORMATIONS présentées au jury, jamais des décisions ».
 *
 * ⚠️ ET LE POINT D'ENTRÉE NE REND QUE LES DÉCISIONS DÉJÀ INSTRUITES. L'écran le
 * dit en clair plutôt que de le masquer : sans la lecture qui manque, il liste ce
 * qui est fait au lieu de ce qui reste à décider.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { StatusPill, StateBanner } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useRoute, useRouter } from 'vue-router';
import { useSession } from '../composables/useSession.js';
import { useAcademicContext } from '../composables/useAcademicContext.js';
import { memeContexte, useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { enClair } from './structure/dates.js';
import {
  getDeliberationDashboard, createDeliberation, startDeliberation,
  addDecision, applyJuryUeDecision, withdrawDecision,
} from '../api/grades.js';
import { listDeliberationRoster, listDeliberations } from '../api/deliberation.js';
import { listStructureOptions, getStructureTree } from '../api/structure.js';
import DecisionForm from './notes/DecisionForm.vue';
import RetirerDecision from './notes/RetirerDecision.vue';
import DeliberationOpenPanel from './notes/DeliberationOpenPanel.vue';
import CohortResultsPanel from './notes/CohortResultsPanel.vue';
import JuryDeLaDeliberation from './notes/JuryDeLaDeliberation.vue';
import ClotureDeliberation from './notes/ClotureDeliberation.vue';
import { lienProcesVerbal } from '../api/jury.js';
import { credits } from './notes/credits.js';
import { bilanDesAbsents, bilanDesManques, direLesManques } from './notes/notesManquantes.js';
import { DECISIONS, STATUTS, direLesAbsences, enMots } from './notes/decisions.js';
// P16 : « 28 juin 2027 », « 1er juillet 2027 » ; jamais « 2027-06-28 ».
const jourFr = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');

const { can } = useSession();
const { params, terms } = useAcademicContext();
// F3-PROV : le sujet vient de l'ADRESSE — jamais deviné, jamais codé en dur.
const route = useRoute();
const router = useRouter();
const subject = computed(() => route.query.deliberation || null);
const listRes = useResource(listDeliberations, { isEmpty: (d) => !d?.items?.length });
const listState = listRes.state;
const deliberations = computed(() => listRes.data.value?.items || []);
const listTruncated = computed(() => !!listRes.data.value?.truncated);
function loadList() { listRes.load({ academic_year: params.value?.academic_year }); }
function openDeliberation(name) {
  router.push({ path: route.path, query: { ...route.query, deliberation: name } });
}

const dashRes = useResource(getDeliberationDashboard, { isEmpty: (d) => !d });
/**
 * ⚠️ DEUX LECTURES, ET C'EST UN DÉFAUT ASSUMÉ. Le tableau devrait venir d'un seul
 * point d'entrée ; celui qui existe ne rend que les décisions instruites. La
 * seconde lecture est marquée 🔴 et l'écran annonce le manque. Elle disparaîtra
 * quand `get_deliberation_dashboard` rendra tous les étudiants du jury — et
 * l'écran ne changera pas, parce que les deux rendent la MÊME forme de ligne.
 */
const rosterRes = useResource(listDeliberationRoster, { isEmpty: (d) => !d?.items?.length });
const tableState = rosterRes.state;

const tab = ref('synth');
const selectedId = ref(null);
const panel = ref(null);
const closeOpen = ref(false);  // M3 g6 close wiring v2

// S1, MANDAT-40, lot 47 : les semestres sont ceux du jury. L'écran cherchait « T-1 » et « T-2 », les noms du simulacre : devant le
// vrai serveur, les onglets « S1 » et « S2 » n'avaient aucune unité.
const semestres = computed(() => [...new Set(['previous_semester_result', 'semester_result']
  .map((k) => rows.value.map((r) => r[k]?.academic_term).find(Boolean)).filter(Boolean))]);
const TABS = computed(() => [{ key: 'synth', label: 'Synthèse annuelle' },
  ...semestres.value.map((t) => ({ key: t, label: termLabel(t).replace(/^Semestre /, 'S') }))]);

// S2 — MANDAT-41, lot 5 : une donnée gardée d'un autre jury n'est jamais celle de l'adresse. Sans cela, le titre, le jury et « Clore… »
// restaient ceux du jury précédent pendant la lecture, ou après un échec.
const dash = computed(() => (memeContexte(dashRes.dataParams.value, { name: subject.value }) && dashRes.data.value) || {});
const rosterDuJury = computed(() => (memeContexte(rosterRes.dataParams.value, { deliberation: subject.value }) && rosterRes.data.value) || {});
const juryState = computed(() => (['error', 'denied'].includes(dashRes.state.value) ? 'error' : dash.value.name ? 'ready' : 'loading'));
/** Un acte sans retour demande les deux lectures : le jury, et ses étudiants. */
const toutLu = computed(() => juryState.value === 'ready' && ['ready', 'empty'].includes(tableState.value));
// Lot 50 : le serveur refuse tout acte sur un jury clos ; l'écran le dit, et ne les propose plus.
const clos = computed(() => dash.value.status === 'Clôturée');
const enCours = computed(() => !!dash.value.name && !clos.value);
const rows = computed(() => rosterDuJury.value.items || []);
const total = computed(() => rosterDuJury.value.count || 0);
const instructed = computed(() => rows.value.filter((r) => r.decision).length);
// S2 — MANDAT-41, lot 13 : un étudiant parti n'attend plus de décision ; le jury clos, lui, dit tous ceux qui n'en ont pas eu.
const sansDecision = computed(() => (clos.value ? total.value - instructed.value : rows.value.filter((r) => !r.decision && !r.departed).length));
const missingRoster = computed(() => sansDecision.value > 0);
const manques = computed(() => bilanDesManques(rows.value));
const absents = computed(() => bilanDesAbsents(rosterDuJury.value.hors_du_tableau,
  ['Son résultat de semestre n’est pas calculé : le jury ne peut pas se prononcer sur ce dossier.',
    'Leurs résultats de semestre ne sont pas calculés : le jury ne peut pas se prononcer sur ces dossiers.']));
const bloquees = computed(() => rows.value.filter((r) => r.decision_blocked));

const subtitle = computed(() => {
  if (tableState.value === 'empty') return 'Aucun étudiant à ce jury.';
  if (tableState.value === 'error') return 'Lecture impossible : le tableau du jury ne se lit pas.';
  if (tableState.value !== 'ready') return 'Chargement du jury';
  const jury = (dash.value.jury?.members || []).length;
  return [clos.value ? 'Délibération close' : null, plural(total.value, 'étudiant'),
    plural(instructed.value, 'décision') + ' instruite' + (instructed.value > 1 ? 's' : ''),
    jury ? 'jury de ' + plural(jury, 'membre') : null,
    semestres.value.length > 1 ? 'deux semestres' : null].filter(Boolean).join(' · ');
});

/** Les unités du semestre affiché, dérivées des lignes — jamais écrites. */
const shownUes = computed(() => {
  if (tab.value === 'synth') return [];
  const codes = new Set();
  for (const r of rows.value) {
    for (const u of r.ue_results) if (u.academic_term === tab.value) codes.add(u.course_ue);
  }
  return [...codes].sort();
});

/* ─── Le bloc épinglé ───────────────────────────────────────────────── */
/**
 * ⚠️ UNE SEULE SOURCE DE FOND ET D'EMPILEMENT PAR CELLULE.
 *
 * Les quatre helpers de position portaient chacun `bg-white` et `z-[2]`. Sur une
 * cellule d'en-tête, cela entrait en collision avec le `bg-ln-gray-50 z-[3]` de
 * `headCell` — deux utilitaires de même spécificité sur la même propriété, dont
 * l'arbitrage revient à l'ordre d'émission de Tailwind et non à l'ordre du
 * tableau. Deux conséquences, aucune choisie :
 *
 *   — si `bg-white` gagnait, la ligne d'en-tête était BICOLORE : quatre cellules
 *     blanches contre trois en gris, sur l'onglet qui s'ouvre par défaut ;
 *   — si `z-[2]` gagnait, les cellules d'en-tête épinglées égalaient celles du
 *     corps, et à égalité le plus tard dans le DOM peint au-dessus — donc les
 *     lignes RECOUVRAIENT l'en-tête au défilement.
 *
 * Sur une cellule de corps, le `bg-white` inconditionnel écrasait le fond de la
 * ligne : le survol et la sélection étaient INVISIBLES sur les trois colonnes que
 * cet écran existe pour garder sous les yeux.
 *
 * Les helpers ne portent donc plus que la GÉOMÉTRIE. Le fond et l'empilement
 * viennent du contexte, et la maquette du lot 8 les fixe (`gestion/lot8.css`) :
 * en-tête épinglé `--g-50` à `z-index: 4`, corps épinglé blanc, et deux règles
 * dédiées pour `tr:hover` et `tr.sel`.
 */
const headCell = 'h-[30px] whitespace-nowrap border-b border-ln-gray-300 px-3 text-center text-[10.5px] font-semibold uppercase tracking-wide text-ln-gray-500';
/* Géométrie de collage seule. */
const headTop = 'sticky top-0';
const headSub = 'sticky top-[30px]';
/**
 * Fond et empilement d'une cellule d'en-tête : UNE seule des deux classes par
 * cellule, jamais les deux.
 *
 * ⚠️ Ma première correction posait encore `z-[3]` sur `headTop` ET `z-[4]` sur
 * `headPin` — deux utilitaires d'empilement sur la même cellule, c'est-à-dire
 * exactement le défaut que je venais de retirer des helpers de position. Séparer
 * la géométrie du fond ne suffit pas : il faut qu'une seule classe décide de
 * chaque propriété.
 */
const headBg = 'z-[3] bg-ln-gray-50';
/** Épinglée ET en en-tête : au-dessus de tout, comme la maquette l'exige. */
const headPin = 'z-[4] bg-ln-gray-50';
const bodyCell = 'h-11 whitespace-nowrap border-b border-ln-gray-100 px-3 text-center align-middle';

/* Géométrie seule : ni fond, ni empilement. */
const stickyStu = 'sticky left-0 !min-w-[172px] !max-w-[172px] shadow-[1px_0_0_var(--ln-gray-200)]';
const stickyCps = 'sticky right-[312px] !min-w-[190px] !max-w-[190px] shadow-[-1px_0_0_var(--ln-gray-200)]';
const stickyProp = 'sticky right-[172px] !min-w-[140px] !max-w-[140px]';
const stickyDec = 'sticky right-0 !min-w-[172px] !max-w-[172px]';

/**
 * Le fond d'une cellule de corps épinglée — UNE seule classe, jamais superposée.
 *
 * `group-hover` demande `group` sur le `<tr>` : c'est ce qui fait franchir le
 * survol de la ligne jusque dans les colonnes épinglées, qui ne l'héritent pas
 * puisqu'elles peignent leur propre fond.
 */
function bodyPin(r) {
  return r.student === selectedId.value
    ? 'z-[2] bg-ln-blue-50'
    : 'z-[2] bg-white group-hover:bg-ln-gray-50';
}

const virgule = (v, n) => v.toFixed(n).replace('.', ',');
function fmt(v) { return v === null || v === undefined ? '—' : virgule(v, 2); }
function plural(n, w) { const v = Number(n) || 0; return v + ' ' + w + (v > 1 ? 's' : ''); }

/** « du semestre 1 » ; un semestre nommé autrement se dit « , Stage LIS ». */
const semestreDuJury = computed(() => { const t = termLabel(dash.value.academic_term); return !t ? '' : /^Semestre /.test(t) ? ' du ' + t.replace('Semestre', 'semestre') : ', ' + t; });

/** « 2026-2027 (S1) » se lit « Semestre 1 » ; un semestre nommé autrement garde le nom que lui donne le contexte. */
function termLabel(t) {
  const label = (terms.value || []).find((x) => x.id === t)?.label || t || '';
  return label.replace(/^(?:.*\()?S(\d+)\)?$/, 'Semestre $1');
}

function ueOf(r, code) {
  return r.ue_results.find((u) => u.course_ue === code && u.academic_term === tab.value) || null;
}
function ueValue(r, code) {
  const u = ueOf(r, code);
  return u && u.ue_average !== null ? virgule(u.ue_average, 2) : '—';
}
/** Trois tons : acquise, non acquise, et non acquise par une note éliminatoire. Le détail dit si elle est compensée entre ses modules. */
function ueTone(r, code) {
  const u = ueOf(r, code);
  if (!u || u.ue_average === null) return 'text-ln-gray-400';
  if (u.has_floor_violation) return 'bg-ln-error-bg text-ln-error';
  if (u.is_validated) return 'text-ln-success';
  return 'text-ln-error';
}
function termAvg(r) {
  const sem = [r.previous_semester_result, r.semester_result].find((s) => s?.academic_term === tab.value);
  return sem ? sem.semester_average : null;
}
function termCredits(r) {
  const sem = [r.previous_semester_result, r.semester_result].find((s) => s?.academic_term === tab.value);
  return sem ? credits(sem.total_ects_earned) + ' / ' + credits(sem.total_ects_possible) : '—';
}

function hasCouncil(r) {
  const h = r.cps_history || {};
  return (h.preconisations || []).length || (h.unjustified_cps_absences || []).length;
}
/** Une préconisation SANS constat n'est pas en échec : elle est non constatée. */
function cpsTone(p) {
  if (p.finding) return 'valide';
  if (p.kind.includes('Contrat')) return 'suspendue';
  // `renvoyee` porte le ton rouge ; `refuse` n'est pas au vocabulaire.
  if (p.kind.includes('solennel') || p.kind.includes('Signalement')) return 'renvoyee';
  return 'brouillon';
}
function cpsLabel(p) {
  if (p.kind.includes('Contrat')) return p.finding ? 'Contrat · constaté' : 'Contrat · non constaté';
  return p.kind;
}

function openCouncil(r) {
  selectedId.value = r.student;
  panel.value = {
    kind: 'council', title: 'Préconisations de l’année', student_name: r.student_name,
    preconisations: r.cps_history.preconisations,
    absences: r.cps_history.unjustified_cps_absences,
  };
}

/**
 * Le panneau d'une unité. Il porte la RAISON du non-acquis, pas seulement la
 * note : c'est ce qui permet d'expliquer qu'un étudiant à onze de moyenne ne
 * valide pas son semestre.
 */
function openUe(r, code) {
  selectedId.value = r.student;
  const u = r.ue_results.find((x) => x.course_ue === code);
  if (!u) return;
  const rowsOut = [
    { k: 'Semestre', v: termLabel(u.academic_term) },
    { k: 'Moyenne', v: u.ue_average === null ? 'aucune note' : virgule(u.ue_average, 2) + ' / 20' },
    { k: 'Crédits', v: credits(u.ects_earned) + ' acquis sur ' + credits(u.ects_possible) },
    // S2 — MANDAT-41, lot 22 : une unité ne se compense que par SES modules (Art. 23.1), jamais par le semestre (Art. 24.1).
    { k: 'État', v: u.is_validated ? 'Acquise' + (u.is_compensated ? ', par compensation entre ses modules (Art. 23.1)' : '') : 'Non acquise' },
    { k: 'Décision du jury', v: u.is_jury_validated ? 'Validée par le jury' : 'aucune' },
  ];
  panel.value = {
    kind: 'ue', title: code + (u.ue_label ? ' — ' + u.ue_label : ''),
    student_name: r.student_name, rows: rowsOut,
    // M3 g6 : l'identifiant du UE Result serveur — nécessaire à la décision de jury.
    ueResultId: u.name || null,
    floorNote: u.has_floor_violation
      ? 'Un module de cette unité est sous 6 / 20 : c’est une note éliminatoire. L’unité ne se valide pas par la moyenne de ses modules, '
        + 'même à 12 ou plus (Art. 23.2). Le rattrapage ou le jury en décident.'
      : null,
  };
}

/* ── Actes BRANCHÉS (M3 g6) ─────────────────────────────────────────────── */
const actError = ref('');
const busy = ref(false);
// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin de la relecture du tableau et du
// procès-verbal ; « Clore… », « Suivre » et « Autre… » en dépendent.
const { jouer } = useActe(busy);

// Instruction d'une décision (DecisionForm)
const decisionRow = ref(null);
const decisionInitial = ref(null);
const decisionError = ref('');
function openDecision(r, follow) {
  actError.value = ''; decisionError.value = '';
  decisionRow.value = r;
  // « Suivre » = la PROPOSITION serveur si elle existe (r.decision = proposition
  // instruite ? non — r.decision absent ici) ; proposition = r.proposed_decision
  // si le serveur la rend, sinon formulaire vierge (jamais un défaut inventé).
  decisionInitial.value = follow && r.proposed_decision
    ? { decision: r.proposed_decision, new_academic_status: r.proposed_status || '' }
    : null;
}
async function submitDecision(payload) {
  decisionError.value = '';
  const r = decisionRow.value;
  const deliberation = subject.value;
  try {
    await jouer(async () => {
      await addDecision({
        deliberation,
        student: r.student,
        semester_result: r.semester_result?.name || r.semester_result_name,
        ...payload,
      });
      decisionRow.value = null;
    }, reloadAll);
  } catch (e) { decisionError.value = e.message || 'Instruction refusée.'; }
}

// Retrait d'une décision instruite (RetirerDecision)
const retrait = ref(null);
const retraitError = ref('');
function ouvrirRetrait(r) { actError.value = ''; retraitError.value = ''; retrait.value = r; }
async function retirer(reason) {
  retraitError.value = '';
  const envoi = { deliberation: subject.value, student: retrait.value.student, reason };
  try {
    await jouer(async () => { await withdrawDecision(envoi); retrait.value = null; }, reloadAll);
  } catch (e) { retraitError.value = e.message || 'Retrait refusé.'; }
}

// Décision de jury sur l'unité (panneau UE)
const UE_KINDS = [
  { value: 'jury_validated', label: 'Validée par le jury' },
  { value: 'retake_confirmed', label: 'Rattrapage confirmé' },
];
/** Fondement = Select serveur (ue_result.jury_validation_basis) — jamais du texte libre. */
const UE_BASES = ['Indulgence (Art. 33.2)', 'Travail compensatoire (Art. 30.1/33.3)'];
const ueKind = ref('');
const ueBasis = ref('');
async function submitUeDecision() {
  actError.value = '';
  const envoi = {
    deliberation: subject.value, ue_result: panel.value.ueResultId,
    kind: ueKind.value, basis: ueBasis.value.trim(),
  };
  try {
    await jouer(async () => {
      await applyJuryUeDecision(envoi);
      panel.value = null; ueKind.value = ''; ueBasis.value = '';
    }, reloadAll);
  } catch (e) { actError.value = e.message || 'Décision refusée.'; }
}

// Clôture (`ClotureDeliberation`) : l'écran se relit avant de fermer la fenêtre, le jury clos se voit.
async function apresCloture() { await reloadAll(); fermerLaCloture(); }
const boutonClore = ref(null);
async function fermerLaCloture() { closeOpen.value = false; await nextTick(); boutonClore.value?.focus?.(); }

// Ouverture (create → start). S2 — MANDAT-41, lot 5 : le jury part entier ; une création reprise après un refus n'en laisse pas un second.
let cree = null;
const openPanelShown = ref(false);
const openError = ref('');
const openPrograms = ref([]);
const openLevels = ref([]);
const openOptions = computed(() => ({ programs: openPrograms.value, levels: openLevels.value }));
async function openOpenPanel() {
  openError.value = ''; openPanelShown.value = true;
  try { const s = await listStructureOptions(); openPrograms.value = (s?.programs || []).map((p) => p.name || p); }
  catch { openPrograms.value = []; }
}
async function loadOpenLevels(program) {
  try { const t = await getStructureTree({ program, academic_year: params.value.academic_year }); openLevels.value = t?.levels || []; }
  catch { openLevels.value = []; }
}
async function submitOpen({ program, academic_level, deliberation_date, president, members }) {
  openError.value = '';
  try {
    await jouer(async () => {
      const envoi = { program, academic_level, academic_year: params.value.academic_year, academic_term: params.value.term,
        deliberation_date, president, jury_members: JSON.stringify(members) };
      const clef = JSON.stringify(envoi);
      if (cree?.clef !== clef) cree = { clef, name: (await createDeliberation(envoi)).name };
      await startDeliberation({ name: cree.name });
      const { name } = cree;
      cree = null;
      openPanelShown.value = false;
      openDeliberation(name);
    });
  } catch (e) { openError.value = e.message || 'Ouverture refusée.'; }
}

/** Rend vrai si le jury a bien été relu : un succès ne se dit pas sur l'écran d'avant. */
async function reloadAll() {
  if (!subject.value) return undefined;
  await Promise.all([
    dashRes.load({ name: subject.value }),
    rosterRes.load({ ...params.value, deliberation: subject.value }),
  ]);
  return juryState.value === 'ready';
}

function reload() {
  // F3-PROV : sans sujet, RIEN ne charge — l'écran le dit et offre la liste.
  if (!subject.value) { loadList(); return; }
  dashRes.load({ name: subject.value });
  rosterRes.load({ ...params.value, deliberation: subject.value });
}

onMounted(reload);
watch(params, reload);
// Une fenêtre ouverte appartient à son jury : elle ne passe pas au suivant avec sa saisie.
watch(subject, () => { closeOpen.value = false; decisionRow.value = null; retrait.value = null; panel.value = null; actError.value = ''; reload(); });
</script>

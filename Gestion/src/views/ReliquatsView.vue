<template>
  <div>
    <header class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="mb-2 text-caption text-ln-gray-500">
          Notes · <b class="font-semibold text-ln-gray-900">Reliquats d’UE</b>
        </p>
        <h1 class="text-h1 tracking-tight text-ln-gray-900">Reliquats d’UE</h1>
        <p class="mt-1 text-body-sm text-ln-gray-500">{{ subtitle }}</p>
      </div>
      <button v-if="can('prescribe:debts')" type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrirPrescription">
        Enregistrer d’après un jury…
      </button>
    </header>

    <StateBanner v-if="done" variant="success" lead="Acte enregistré." :text="done" />
    <StateBanner v-if="introuvable" variant="warning" lead="Ce reliquat ne s’ouvre pas." :text="introuvable" />
    <!-- Audit de conception (lot 7) : l'erreur d'un acte se dit À CÔTÉ de son formulaire (role="alert") ; le bandeau
         du haut ne sert plus que lorsqu'aucun formulaire n'est ouvert. -->
    <StateBanner v-if="actError && !mode && !prescribing" variant="warning" lead="Acte refusé." :text="actError" />

    <!-- G-E2 · LA PRESCRIPTION (GA) — après le jury, d'après sa décision (DEC-370 (1)). Une fenêtre en ligne
         (`role="dialog"`, non modale) : l'observateur des fenêtres lui donne le focus et Échap la ferme. -->
    <section v-if="prescribing" class="mb-5 rounded-md-ln border border-ln-blue-200 bg-white" role="dialog" aria-label="Enregistrer les reliquats d'un jury">
      <header class="border-b border-ln-gray-200 bg-ln-blue-50 px-4 py-3">
        <!-- Revue de 6dafa85 : le focus d'ouverture va au titre, pas à « Fermer sans enregistrer » (seul bouton actif
             pendant le chargement des jurys — un Entrée fermait la fenêtre). -->
        <h2 tabindex="-1" autofocus class="text-[15px] font-semibold text-ln-gray-900 outline-none">Enregistrer les reliquats d’après un jury</h2>
        <p class="mt-0.5 text-caption leading-relaxed text-ln-gray-600">
          La scolarité enregistre ce que le jury a décidé : pour chaque passage avec reliquats ou passage conditionnel,
          les UE en dette, la voie et l’échéance. Rien ici ne rejuge : la décision est celle du procès-verbal.
        </p>
      </header>
      <div class="px-4 py-4">
        <p v-if="delibState === 'loading'" class="mb-4 text-caption text-ln-gray-500">Chargement des délibérations closes…</p>
        <p v-else-if="delibState === 'error'" role="alert" class="mb-4 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">
          Les délibérations closes ne se lisent pas : {{ lectureErreur }} Rien n’a été enregistré ; fermez puis rouvrez pour réessayer.
        </p>
        <p v-else-if="!delibs.length" class="mb-4 text-body-sm text-ln-gray-700">
          Aucun jury clos n’a prononcé de passage avec reliquats ni de passage conditionnel : les reliquats
          s’enregistrent d’après un jury clos.
        </p>
        <label v-else class="mb-4 block text-caption text-ln-gray-600">Délibération close
          <select v-model="delibChoisie" :disabled="busy" @change="chargerCandidats()"
                  class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-3 py-2 text-body-sm text-ln-gray-900">
            <option v-for="d in delibs" :key="d.name" :value="d.name">{{ libelleDelib(d) }}</option>
          </select>
        </label>
        <p v-if="candState === 'loading'" class="mb-4 text-caption text-ln-gray-500">Chargement des décisions du jury…</p>
        <p v-else-if="candState === 'error'" role="alert" class="mb-4 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">
          Les décisions de ce jury ne se lisent pas : {{ lectureErreur }} Choisissez de nouveau la délibération pour réessayer.
        </p>
        <template v-else-if="candState === 'ready'">
          <p v-if="sansAnneeSuivante" class="mb-4 rounded-md-ln bg-ln-warning-bg px-3 py-2 text-caption leading-relaxed text-[var(--ln-warning-ink)]">
            <b class="font-semibold">L’année suivante manque.</b> {{ candidats.deadline_source }}
            <router-link :to="{ name: 'calendar' }" class="font-semibold underline">Ouvrir le calendrier académique</router-link>
          </p>
          <p v-else class="mb-4 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-3 py-2 text-caption leading-relaxed text-ln-gray-700">
            <b class="font-semibold text-ln-gray-900">Échéance par défaut.</b> {{ candidats.deadline_source }}
            Une date plus proche fixée par le jury se saisit ici ; une fois enregistrée, l’échéance ne bouge plus.
          </p>
          <!-- S2 — MANDAT-41, lot 45 : un autre jury a décidé depuis (recours, Art. 53) ; la dette de l'ancienne décision ne s'enregistre pas. -->
          <p v-for="x in candidats.replaced || []" :key="x.student" class="mb-4 text-body-sm text-ln-gray-700">
            <b class="font-semibold text-ln-gray-900">{{ x.student_name }}</b> : rien à enregistrer, un autre jury a décidé depuis ({{ dejaJuge(x) }}).
          </p>
          <p v-if="!(candidats.items || []).length && !(candidats.replaced || []).length" class="mb-4 text-body-sm text-ln-gray-700">
            Ce jury n’a prononcé ni passage avec reliquats ni passage conditionnel.
          </p>
          <article v-for="c in candidats.items || []" :key="c.student"
                   class="mb-4 rounded-md-ln border border-ln-gray-200 last:mb-0">
            <header class="flex flex-wrap items-baseline justify-between gap-2 border-b border-ln-gray-200 px-4 py-3">
              <p class="text-body-sm font-semibold text-ln-gray-900">{{ c.student_name }}
                <span class="ml-1 font-mono text-caption font-normal text-ln-gray-500">{{ c.student }}</span></p>
              <p class="text-caption text-ln-gray-600">{{ c.jury_decision_label }} · moyenne annuelle {{ note(c.annual_average) }}</p>
            </header>
            <div class="px-4 py-3">
              <p v-if="c.decision_reason" class="mb-2 text-caption text-ln-gray-600">Motif du jury : {{ c.decision_reason }}</p>
              <ul v-if="c.thresholds.length" class="mb-3 flex flex-wrap gap-2" aria-label="Seuils de l'article 33.3">
                <li v-for="t in c.thresholds" :key="t.label"
                    class="rounded-sm-ln px-2 py-0.5 text-caption"
                    :class="t.ok ? 'bg-ln-success-bg text-ln-success' : 'bg-ln-warning-bg text-ln-warning'">
                  {{ t.ok ? '✓' : '!' }} {{ t.label }} — {{ t.value }}
                </li>
              </ul>
              <p v-if="c.thresholds.length" class="mb-3 text-micro text-ln-gray-500">
                Les seuils de l’Art. 33.3 sont rappelés, pas imposés : le jury est souverain (Art. 31.2).
              </p>
              <table class="w-full text-body-sm">
                <thead><tr class="text-left text-caption text-ln-gray-500">
                  <th class="py-1 pr-3 font-normal">UE en dette</th><th class="py-1 pr-3 font-normal">Note réelle</th>
                  <th class="py-1 pr-3 font-normal">Crédits</th><th class="py-1 pr-3 font-normal">Voie</th>
                  <th class="py-1 font-normal">Échéance</th></tr></thead>
                <tbody>
                  <tr v-for="d in c.debts" :key="d.ue_result" class="border-t border-ln-gray-100 align-top">
                    <td class="py-2 pr-3">
                      <label class="flex items-start gap-2">
                        <input v-if="d.prescribed" type="checkbox" disabled class="mt-1" />
                        <input v-else v-model="saisiePrescription[d.ue_result].on" type="checkbox" :disabled="busy" class="mt-1" />
                        <span><b class="font-semibold text-ln-gray-900">{{ d.ue_label }}</b>
                          <span class="block font-mono text-caption text-ln-gray-500">{{ d.course_ue }}</span>
                          <span v-if="d.prescribed" class="block text-caption text-ln-gray-600">déjà enregistrée : {{ d.prescribed }}</span>
                        </span>
                      </label>
                    </td>
                    <td class="py-2 pr-3">{{ note(d.ue_average) }}</td>
                    <td class="py-2 pr-3">{{ credits(d.ects_credits) }}</td>
                    <td class="py-2 pr-3">
                      <select v-if="d.prescribed" disabled class="rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm">
                        <option>{{ d.route }}</option>
                      </select>
                      <template v-else>
                        <select v-model="saisiePrescription[d.ue_result].route" :disabled="busy"
                                :aria-label="'Voie — ' + d.ue_label + ', ' + c.student_name"
                                class="rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm">
                          <option v-for="v in VOIES" :key="v">{{ v }}</option>
                        </select>
                        <textarea v-if="saisiePrescription[d.ue_result].route === 'Condition'" v-model="saisiePrescription[d.ue_result].condition_text"
                                  rows="2" :disabled="busy" :aria-label="'Condition fixée par le jury — ' + d.ue_label + ', ' + c.student_name"
                                  class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1 text-caption"
                                  placeholder="La condition fixée par le jury (un module, un projet, un niveau d’anglais…)"></textarea>
                      </template>
                    </td>
                    <td class="py-2">
                      <input v-if="d.prescribed" type="date" disabled :value="d.deadline"
                             class="rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm" />
                      <input v-else type="date" :disabled="busy" :value="echeanceDe(d)"
                             :aria-label="'Échéance — ' + d.ue_label + ', ' + c.student_name"
                             @input="saisiePrescription[d.ue_result].deadline = $event.target.value"
                             class="rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        </template>
        <p v-if="erreurPrescription" role="alert" class="mt-4 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ erreurPrescription }}</p>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
          <p v-if="prescriptionIncomplete" class="mr-auto text-caption text-ln-gray-600">{{ prescriptionIncomplete }}</p>
          <button type="button" class="ln-btn-secondary" data-dialog-cancel :disabled="busy" @click="fermerPrescription">Fermer sans enregistrer</button>
          <button type="button" class="ln-btn-primary" :disabled="busy || !!prescriptionIncomplete" @click="prescrire">
            Enregistrer les reliquats cochés
          </button>
        </div>
      </div>
    </section>

    <!-- Audit de conception (lot 7, haut) : le titre et la phrase suivent l'état — une lecture en panne ne se dit pas
         « Aucun reliquat » (la direction croirait n'avoir rien à valider ni à prononcer). -->
    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'loading' : state"
                :title="state === 'error' ? 'Les reliquats ne se lisent pas' : 'Aucun reliquat'"
                :message="state === 'error' ? 'La lecture a échoué ; rien n’a été modifié. Les échéances courent toujours : réessayez dans un instant.'
                  : 'Un passage avec reliquats ou un passage conditionnel s’enregistre ici, après le jury, d’après son procès-verbal.'"
                :rows="4" :row-height="56" :skeleton-widths="[180, 240, 120]" @retry="reload" />

    <div v-else class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[392px_1fr]">
      <WorkQueue title="Reliquats" :items="queueItems" :selected-id="selectedId" :total="data.count" state="ready" @select="select" />

      <div>
        <ObjectPanel v-if="r" :title="r.ue_label + ' — ' + r.student_name" :subtitle="r.name + ' · ' + r.course_ue + ' · ' + r.academic_year"
                     state="ready" :warning="r.deadline_passed ? { lead: 'Échéance passée sans validation.', text: 'Le ' + fr(r.deadline, true) + ' est passé. La conséquence ne tombe pas seule : elle se prononce par un acte de la direction.' } : null">
          <template #header-right><StatusPill :status="pastille(r)" :label="r.status_label" /></template>

          <StateBanner v-if="r.replaced_by" class="mb-5" variant="warning" lead="Décision remplacée." :text="direRemplacee(r)" />

          <dl class="mb-5 grid grid-cols-1 gap-x-8 gap-y-3 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-3 sm:grid-cols-2">
            <div><dt class="text-caption text-ln-gray-500">Décision du jury</dt>
              <dd class="text-body-sm font-semibold text-ln-gray-900">{{ r.jury_decision_label }}</dd>
              <dd class="text-caption text-ln-gray-600">{{ r.deliberation_label }}</dd></div>
            <div><dt class="text-caption text-ln-gray-500">UE en dette ({{ r.academic_year }})</dt>
              <dd class="text-body-sm font-semibold text-ln-gray-900">{{ r.ue_label }} — note réelle {{ note(r.ue_average) }}</dd>
              <dd class="text-caption text-ln-gray-600">{{ credits(r.ects_credits) }} crédits · {{ r.program_label }}</dd></div>
            <div><dt class="text-caption text-ln-gray-500">Voie</dt>
              <dd class="text-body-sm font-semibold text-ln-gray-900">{{ r.route }}</dd>
              <dd v-if="r.condition_text" class="text-caption text-ln-gray-600">{{ r.condition_text }}</dd>
              <dd v-if="r.exam_hint" class="text-caption text-ln-gray-600">{{ r.exam_hint }}</dd></div>
            <div><dt class="text-caption text-ln-gray-500">Échéance</dt>
              <dd class="text-body-sm font-semibold" :class="r.deadline_passed ? 'text-ln-warning' : 'text-ln-gray-900'">{{ fr(r.deadline, true) }}</dd>
              <dd class="text-caption text-ln-gray-600">Statut de l’étudiant : {{ r.student_status_label }}</dd></div>
          </dl>

          <h3 class="mb-2 text-[14px] font-semibold text-ln-gray-900">Le parcours du reliquat</h3>
          <ol class="mb-5 border-l-2 border-ln-gray-200 pl-4 text-body-sm text-ln-gray-700">
            <li class="mb-2">Enregistré le {{ fr(r.prescribed_on) }} par <b class="font-semibold">{{ r.prescribed_by_name }}</b> (scolarité), d’après le jury.</li>
            <li v-if="r.entered_on" class="mb-2">Résultat saisi le {{ fr(r.entered_on) }} par <b class="font-semibold">{{ r.entered_by_name }}</b> (responsable de la scolarité).</li>
            <li v-if="r.validated_on" class="mb-2">Validé le {{ fr(r.validated_on) }} par <b class="font-semibold">{{ r.validated_by_name }}</b> (direction).</li>
            <li v-if="r.consequence_on" class="mb-2">Conséquence prononcée le {{ fr(r.consequence_on) }} par <b class="font-semibold">{{ r.consequence_by_name }}</b> : {{ r.consequence_label }}.</li>
            <li v-if="!r.entered_on && r.status === 'Prescrit'" class="text-ln-gray-500">En attente du résultat.</li>
          </ol>

          <div v-if="r.outcome" class="mb-5 rounded-md-ln border border-ln-gray-200 px-4 py-3">
            <h3 class="text-[14px] font-semibold text-ln-gray-900">Résultat saisi : {{ r.outcome === 'Validée' ? 'validé' : 'non validé' }}<template v-if="r.result_grade !== null && r.result_grade !== undefined"> — {{ note(r.result_grade) }}</template></h3>
            <p class="mt-1 text-body-sm text-ln-gray-700">{{ r.result_reason }}</p>
            <p v-if="r.evidence" class="mt-1 text-caption text-ln-gray-600">Pièce :
              <a :href="r.evidence" target="_blank" rel="noopener" class="font-semibold">{{ r.evidence_label || r.evidence }}</a></p>
          </div>

          <p v-for="b in r.blocked_acts" :key="b.act" class="mb-3 rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 px-4 py-2 text-caption text-ln-gray-700">{{ b.reason }}</p>

          <template #actions>
            <ActionBar :actions="actions" attribution="Chaque acte est <b>tracé</b> : date, personne, motif." :hint="hint" @act="act" />
          </template>
        </ObjectPanel>
        <ObjectPanel v-else title="" state="empty" state-title="Aucun reliquat sélectionné"
                     state-message="Choisissez un reliquat dans la file pour voir où il en est." />

        <!-- G-E3 · LA SAISIE DU RÉSULTAT (EM) — elle n'écrit rien sur le résultat de l'UE : elle attend la validation. -->
        <section v-if="mode === 'saisir' && r" class="mt-5 rounded-md-ln border border-ln-blue-200 bg-white p-4" role="dialog" aria-label="Saisir le résultat">
          <h3 class="text-[15px] font-semibold text-ln-gray-900">Saisir le résultat — {{ r.student_name }}, {{ r.ue_label }}</h3>
          <p class="mt-1 text-caption text-ln-gray-600">La saisie n’écrit rien sur le résultat de l’UE : elle attend la validation d’une autre personne de la direction.</p>
          <fieldset class="mt-3"><legend class="text-caption text-ln-gray-600">Issue</legend>
            <label class="mr-4 text-body-sm"><input v-model="saisie.outcome" type="radio" name="issue" value="Validée" :disabled="busy" /> L’UE est validée</label>
            <label class="text-body-sm"><input v-model="saisie.outcome" type="radio" name="issue" value="Non validée" :disabled="busy" /> Non validée (le reliquat reste ouvert jusqu’à l’échéance)</label>
          </fieldset>
          <div v-if="r.route === 'Session supplémentaire'" class="mt-3">
            <p class="text-caption text-ln-gray-600">Les notes de l’épreuve normale, module par module (la meilleure des deux est retenue, Art. 29.1) :</p>
            <table class="mt-1 text-body-sm"><tbody>
              <tr v-for="m in r.modules_of_ue || []" :key="m.course"><td class="py-1 pr-4">{{ m.course_label }}</td>
                <td class="py-1 pr-4 text-caption text-ln-gray-500">première note {{ note(m.original_grade) }}</td>
                <td class="py-1"><input v-model="saisie.modules[m.course]" type="number" step="any" min="0" max="20" :disabled="busy"
                                        :aria-label="'Note de ' + m.course_label"
                                        class="w-24 rounded-md-ln border border-ln-gray-300 px-2 py-1" /></td></tr>
            </tbody></table>
          </div>
          <label v-else class="mt-3 block text-caption text-ln-gray-600">Note du travail ou de la condition (sur 20)
            <input v-model="saisie.result_grade" type="number" step="any" min="0" max="20" :disabled="busy"
                   class="mt-1 block w-28 rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm" /></label>
          <label class="mt-3 block text-caption text-ln-gray-600">Pièce justificative (obligatoire) — le procès-verbal de l’épreuve, l’attestation du travail
            <input type="file" :disabled="busy" class="mt-1 block text-body-sm" @change="saisie.file = $event.target.files[0] || null" /></label>
          <label class="mt-3 block text-caption text-ln-gray-600">Motif (obligatoire)
            <textarea v-model="saisie.reason" rows="2" :disabled="busy" class="mt-1 block w-full rounded-md-ln border border-ln-gray-300 px-2 py-1 text-body-sm" placeholder="Ce qui a été fait, évalué par qui, et quand."></textarea></label>
          <p v-if="actError" role="alert" class="mt-3 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
          <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
            <p v-if="saisieIncomplete" class="mr-auto text-caption text-ln-gray-600">{{ saisieIncomplete }}</p>
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="mode = ''">Revenir</button>
            <button type="button" class="ln-btn-primary" :disabled="busy || !!saisieIncomplete" @click="enregistrerSaisie">Enregistrer la saisie</button>
          </div>
        </section>

        <!-- G-E4 · LA VALIDATION (DE, Direction) — la confirmation dit ce qui sera écrit, calculé à blanc par le serveur. -->
        <section v-if="mode === 'valider' && r" class="mt-5 rounded-md-ln border border-ln-blue-200 bg-ln-blue-50 p-4" role="alertdialog" aria-label="Confirmer la validation">
          <p v-if="r.effect && r.effect.is_validated" class="text-body-sm text-ln-gray-900">
            Valider le résultat saisi par <b class="font-semibold">{{ r.entered_by_name }}</b> : l’UE <b class="font-semibold">{{ r.ue_label }}</b>
            de {{ r.academic_year }} passera <b class="font-semibold">validée {{ PAR_VOIE[r.route] }}</b> — grade {{ r.effect.ects_grade }},
            {{ credits(r.effect.ects_earned) }} crédits acquis, {{ r.route === 'Session supplémentaire'
              ? 'moyenne de l’UE ' + note(r.effect.kept_average) + ' (la meilleure des deux notes de chaque module, Art. 29.1)'
              : 'la note réelle ' + note(r.effect.kept_average) + ' conservée (Art. 25.3)' }}.
            Le relevé de {{ r.academic_year }} le dira, avec la date et ce reliquat. Le jury n’est pas rouvert.
          </p>
          <p v-else class="text-body-sm text-ln-gray-900">
            Valider la saisie de <b class="font-semibold">{{ r.entered_by_name }}</b> : l’UE <b class="font-semibold">{{ r.ue_label }}</b>
            de {{ r.academic_year }} n’est <b class="font-semibold">pas validée</b> ; rien n’est écrit sur son résultat.
          </p>
          <p v-if="r.effect" class="mt-2 text-body-sm text-ln-gray-900"><b class="font-semibold">Statut de l’étudiant.</b> {{ r.effect.status_change }}</p>
          <p v-if="actError" role="alert" class="mt-3 rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
          <div class="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="mode = ''">Revenir</button>
            <button type="button" class="ln-btn-primary" :disabled="busy" @click="valider">Confirmer la validation</button>
          </div>
        </section>

        <div v-if="(mode === 'renvoyer' || mode === 'retirer') && r" class="mt-5">
          <ReasonStep :title="mode === 'renvoyer' ? 'Renvoyer la saisie' : 'Retirer la prescription'"
                      :subtitle="r.name + ' — ' + r.student_name" name="rlq-motif" reason-label="Raison"
                      :reason-groups="mode === 'renvoyer' ? renvoiGroups : retraitGroups"
                      detail-label="Motif" detail-hint="Le motif est tracé avec l’acte."
                      :confirm-label="mode === 'renvoyer' ? 'Renvoyer à la saisie' : 'Retirer la prescription'" confirm-kind="danger"
                      :modal="false" :busy="busy" @submit="motive" @cancel="mode = ''">
            <template #after>
              <p v-if="actError" role="alert" class="rounded-sm-ln bg-ln-error-bg px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
            </template>
          </ReasonStep>
        </div>

        <!-- G-E5 · LA CONSÉQUENCE (DE, Direction) — jamais automatique (DEC-370 (3)). -->
        <section v-if="mode === 'consequence' && r && r.consequence_if_pronounced" class="mt-5 rounded-md-ln border border-[#F3C6C6] bg-ln-error-bg p-4" role="alertdialog" aria-label="Prononcer la conséquence">
          <p class="text-body-sm text-[#7A2020]">
            L’échéance du {{ fr(r.deadline, true) }} est passée sans validation. Prononcer la conséquence :
            <b class="font-semibold">{{ r.consequence_if_pronounced.consequence }}</b> ; statut {{ r.consequence_if_pronounced.status_change }}.
          </p>
          <p class="mt-2 text-caption text-[#7A2020]">{{ r.consequence_if_pronounced.enrollment_note }}</p>
          <label class="mt-3 block text-caption text-[#7A2020]">Motif (obligatoire)
            <textarea v-model="motifConsequence" rows="2" :disabled="busy" class="mt-1 block w-full rounded-md-ln border border-[#F3C6C6] bg-white px-2 py-1 text-body-sm text-ln-gray-900"
                      placeholder="Ce qui a été constaté à l’échéance."></textarea></label>
          <p v-if="actError" role="alert" class="mt-3 rounded-sm-ln bg-white px-3 py-2 text-caption text-ln-error">Acte refusé. {{ actError }}</p>
          <div class="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="mode = ''">Revenir</button>
            <button type="button" class="ln-btn-danger" :disabled="busy || !motifConsequence.trim()" @click="prononcer">Prononcer la conséquence</button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * MANDAT-16 (L4-E, G-E1 à G-E5) — les reliquats d'UE (DEC-370), portés de la maquette validée
 * (`VERDICT-MANDAT-16-PC1C.md`). File à gauche, reliquat à droite ; les actes sont ceux que le serveur rend pour le
 * lecteur (`available_acts`), et une garde qui refuse se dit par sa phrase (`blocked_acts`). Chaque acte relit la
 * file : l'écran ne recompose aucun état.
 *
 * Écarts à la maquette (dits au rapport) : les bascules `?as=` / `?etat=` de la maquette ne vivent plus qu'au
 * simulacre ; la délibération de la prescription se choisit parmi les délibérations closes (la maquette en montrait
 * une) ; la phrase de validation suit la voie et l'issue (la maquette n'écrivait que le travail compensatoire validé).
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { ActionBar, ObjectPanel, ReasonStep, StateBanner, StatusPill, WorkQueue } from '../components/index.js';
import BlockState from '../components/internal/BlockState.vue';
import { useResource } from '../composables/useResource.js';
import { useActe } from '../composables/useActe.js';
import { useSession } from '../composables/useSession.js';
import { lienDirect, useFiche } from '../composables/useFiche.js';
import { credits } from './notes/credits.js';
import { dejaJuge } from './notes/decisions.js';
import {
  getDebt, listDebtCandidates, listDebtDeliberations, listDebts, prescribeDebt, withdrawDebt, recordDebtResult,
  validateDebtResult, returnDebtResult, pronounceDebtConsequence, uploadEvidence,
} from '../api/reliquats.js';

const { can } = useSession();
const res = useResource(listDebts, { isEmpty: (d) => !d?.items?.length });
const state = res.state;
const data = computed(() => res.data.value || {});
// S2 — MANDAT-41, lot 8 : « À traiter » mène au reliquat ; il se relit seul à l'ouverture.
const { choisie: selectedId, fiche: r, introuvable, suivre } = useFiche(computed(() => data.value.items || []), getDebt);
const mode = ref('');
const done = ref('');
const actError = ref('');
const busy = ref(false);

const VOIES = ['Travail compensatoire', 'Condition', 'Session supplémentaire'];
const PAR_VOIE = {
  'Travail compensatoire': 'par travail compensatoire',
  Condition: 'par la condition remplie',
  'Session supplémentaire': 'par la session supplémentaire',
};

const fr = (iso, an = false) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', an ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' })
  .replace(/^1 /, '1er ') : '—');
const note = (n) => (n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '/20');
const pastille = (x) => (x.status === 'Soldé' ? 'valide' : x.status === 'Non soldé' ? 'renvoyee' : x.status === 'Retiré' ? 'annulee'
  : x.deadline_passed ? 'incomplete' : x.status === 'Résultat saisi' ? 'a_decider' : 'a_instruire');

const queueItems = computed(() => (data.value.items || []).map((x) => ({
  id: x.name, title: x.student_name, subtitle: x.ue_label + ' · ' + x.route.toLowerCase() + ' · ' + x.jury_decision,
  status: pastille(x), statusLabel: x.status_label,
  due: (x.deadline_passed ? 'échéance passée le ' : 'échéance ') + fr(x.deadline, true),
  overdue: x.deadline_passed, done: ['Soldé', 'Non soldé', 'Retiré'].includes(x.status),
})));

const subtitle = computed(() => {
  // Audit de conception (lot 7) : un sous-titre par état — l'écran ne dit plus « Chargement » à côté d'« Aucun ».
  if (state.value === 'empty') return 'Aucun reliquat enregistré';
  if (state.value === 'error') return 'Lecture impossible';
  if (state.value !== 'ready') return 'Chargement des reliquats';
  const c = data.value.counts || {};
  const n = (k) => c[k] || 0;
  return [`${data.value.count} reliquat${data.value.count > 1 ? 's' : ''}`, `${n('Résultat saisi')} à valider`,
    `${data.value.overdue} échéance${data.value.overdue > 1 ? 's' : ''} passée${data.value.overdue > 1 ? 's' : ''}`,
    `${n('Soldé')} soldé${n('Soldé') > 1 ? 's' : ''}`].join(' · ');
});

const LIBELLES = {
  record_debt_result: ['saisir', 'Saisir le résultat…', 'primary'],
  withdraw_debt: ['retirer', 'Retirer…', 'secondary'],
  validate_debt_result: ['valider', 'Valider le résultat…', 'primary'],
  return_debt_result: ['renvoyer', 'Renvoyer…', 'secondary'],
  pronounce_debt_consequence: ['consequence', 'Prononcer la conséquence…', 'danger'],
};
const actions = computed(() => (r.value?.available_acts || []).filter((a) => LIBELLES[a.act]).map((a) => {
  const [key, label, kind] = LIBELLES[a.act];
  return { key, label, kind, disabled: busy.value || (r.value.blocked_acts || []).some((b) => b.act === a.act) };
}));
const hint = computed(() => {
  const x = r.value;
  if (!x) return '';
  // Revue du lot 7 : la phrase suit la voie — une session supplémentaire retient la meilleure note de chaque module.
  if (x.status === 'Soldé') {
    return 'Soldé : l’UE de ' + x.academic_year + ' est validée, ' + (x.route === 'Session supplémentaire'
      ? 'la meilleure des deux notes de chaque module retenue (Art. 29.1).' : 'la note réelle conservée (Art. 25.3).');
  }
  if (x.status === 'Résultat saisi') return 'Le résultat attend la validation d’une personne de la direction autre que celle qui l’a saisi.';
  if (x.deadline_passed) return 'L’échéance est passée : la direction prononce la conséquence, ou la scolarité saisit un résultat obtenu à temps.';
  return 'La scolarité saisit le résultat avec sa pièce ; la direction le valide.';
});
const renvoiGroups = [{ key: 'r', label: '', options: [{ value: 'piece', label: 'Pièce manquante ou illisible' }, { value: 'note', label: 'Note ou issue à corriger' }, { value: 'autre', label: 'Autre' }] }];
const retraitGroups = [{ key: 'r', label: '', options: [{ value: 'erreur', label: 'Erreur de prescription (UE, voie, échéance)' }, { value: 'jury', label: 'Décision du jury mal lue' }, { value: 'remplacee', label: 'Décision remplacée par un autre jury' }] }];
/** S2 — MANDAT-41, lot 45 : le reliquat tient à une décision qui ne vaut plus ; rien ne le retire tout seul. */
const direRemplacee = (x) => 'Un autre jury a décidé depuis : ' + dejaJuge(x.replaced_by) + '. '
  + (x.status === 'Prescrit' ? 'Si ce reliquat n’a plus lieu d’être, la scolarité retire la prescription.' : 'À vérifier avant de valider le résultat.');
const libelleRaison = (groups, value) => (groups[0].options.find((o) => o.value === value) || {}).label || value;

// ─── G-E2 · la prescription ────────────────────────────────────────────────
const prescribing = ref(false);
const delibs = ref([]);
const delibState = ref('');
const delibChoisie = ref('');
const candidats = ref({ items: [], default_deadlines: {} });
const candState = ref('');
const saisiePrescription = ref({});
// L'erreur d'une LECTURE de la prescription (jurys, décisions) : dite dans la section, pas comme un « acte refusé ».
const lectureErreur = ref('');
// Revue de 6dafa85 : le refus de la PRESCRIPTION a son propre message — partagé avec `actError`, il s'affichait aussi
// dans le formulaire d'un autre acte (et inversement), et la fermeture de l'un effaçait l'erreur de l'autre.
const erreurPrescription = ref('');

const libelleDelib = (d) => [d.program_label || d.program, d.academic_level_label || d.academic_level, d.academic_term,
  d.deliberation_date ? 'jury du ' + fr(d.deliberation_date, true) : null,
  d.to_record ? d.to_record + (d.to_record > 1 ? ' étudiants' : ' étudiant') + ' à enregistrer' : null].filter(Boolean).join(' · ');
const echeanceDe = (d) => saisiePrescription.value[d.ue_result]?.deadline
  || candidats.value.default_deadlines?.[saisiePrescription.value[d.ue_result]?.route] || '';

async function ouvrirPrescription() {
  done.value = ''; actError.value = ''; lectureErreur.value = ''; erreurPrescription.value = '';
  mode.value = '';   // une fenêtre d'acte à la fois : la prescription ferme celle qui était ouverte
  prescribing.value = true;
  delibState.value = 'loading';
  candState.value = '';
  try {
    // Revue du lot 7 : la lecture des reliquats (les jurys clos à PRE ou PCO), que le gestionnaire académique a ;
    // `deliberation.list_deliberations` lui était refusée — l'écran ne pouvait pas prescrire.
    delibs.value = (await listDebtDeliberations()).items;
    delibState.value = 'ready';
    // Revue adversariale du lot 7 : un jury retenu à l'ouverture précédente et qui n'est plus clos (donc plus
    // listé) ne se recharge pas sous un choix vide — on reprend le premier jury listé, ou aucun.
    // Lot 31 : à défaut, le premier jury qui attend encore un enregistrement.
    if (!delibs.value.some((d) => d.name === delibChoisie.value)) delibChoisie.value = (delibs.value.find((d) => d.to_record) || delibs.value[0])?.name || '';
    if (delibChoisie.value) await chargerCandidats();
  } catch (e) { delibs.value = []; delibState.value = 'error'; lectureErreur.value = e.message; }
}

function fermerPrescription() {
  prescribing.value = false; lectureErreur.value = ''; erreurPrescription.value = '';
}

// Revue adversariale (lot 7) : la lecture des décisions d'un jury porte son numéro ; la réponse d'un jury QUITTÉ entre
// -temps est ignorée — sans quoi elle réécrivait les cases sous le jury affiché, et « Enregistrer » envoyait le jury
// affiché avec les étudiants et les UE de l'autre.
let seqCandidats = 0;

/** `garder` (après un refus en cours d'enregistrement) : les choix déjà faits sur les UE restantes sont conservés. */
async function chargerCandidats({ garder = false } = {}) {
  const n = ++seqCandidats;
  const avant = garder ? saisiePrescription.value : {};
  candState.value = 'loading';
  lectureErreur.value = '';
  // Audit de conception (lot 7) : les cases du jury précédent ne survivent pas au changement de jury — sans quoi
  // « Enregistrer » enverrait, pendant le chargement ou après un échec, des UE qui ne sont plus affichées.
  saisiePrescription.value = {};
  try {
    const c = await listDebtCandidates({ deliberation: delibChoisie.value });
    if (n !== seqCandidats) return;
    // Une UE neuve : cochée, la voie proposée par défaut (un passage conditionnel → Condition), l'échéance du serveur.
    // Revue adversariale (lot 7) : après un refus au milieu de l'enregistrement, les UE qui restent gardent les choix
    // de l'utilisateur (cases décochées, voie, condition, échéance) — un nouvel essai ne prescrit pas ce qu'il avait
    // écarté.
    const s = {};
    for (const x of c.items || []) {
      for (const d of x.debts || []) {
        if (d.prescribed) continue;
        s[d.ue_result] = avant[d.ue_result]
          ? { ...avant[d.ue_result], student: x.student }
          : { on: true, route: x.jury_decision === 'PCO' ? 'Condition' : 'Travail compensatoire',
            condition_text: '', deadline: '', student: x.student };
      }
    }
    saisiePrescription.value = s;
    candidats.value = c;
    candState.value = 'ready';
  } catch (e) {
    if (n !== seqCandidats) return;
    candState.value = 'error'; lectureErreur.value = e.message;
  }
}

/** S2 — MANDAT-41, lot 23 : sans l'année N + 1, le serveur refuse tout reliquat (DEC-370 (3)) ; on le dit avant la saisie. */
const sansAnneeSuivante = computed(() => candState.value === 'ready' && !Object.values(candidats.value.default_deadlines || {}).some(Boolean));
const cochees = computed(() => Object.entries(saisiePrescription.value).filter(([, v]) => v.on));
const prescriptionIncomplete = computed(() => {
  // Audit de conception (lot 7) : l'acte reste inerte tant que les décisions du jury ne sont pas lues.
  if (delibState.value === 'loading' || candState.value === 'loading') return 'Les décisions du jury se chargent.';
  if (delibState.value === 'error' || candState.value === 'error') return 'Les décisions du jury ne se lisent pas.';
  if (candState.value !== 'ready') return 'Aucun jury clos à enregistrer.';
  if (sansAnneeSuivante.value) return 'L’année suivante est à créer d’abord.';
  if (!cochees.value.length) return 'Aucune UE cochée.';
  if (cochees.value.some(([, v]) => v.route === 'Condition' && !v.condition_text.trim())) {
    return 'Une condition se rédige : celle que le jury a fixée.';
  }
  return '';
});

// MANDAT-33 (D-FRONT-ACTE-AVANT-RELECTURE-01) : le drapeau tient jusqu'à la fin des deux relectures (la file, puis les
// candidats) — avant, il retombait AVANT elles, et « Prescrire », après un échec partiel, repartait sur des candidats
// pas encore relus : les reliquats déjà prescrits l'étaient une seconde fois.
const { jouer } = useActe(busy);
async function prescrire() {
  if (prescriptionIncomplete.value) return;
  done.value = ''; erreurPrescription.value = '';
  const faits = [];
  await jouer(async () => {
    try {
      for (const [ueResult, v] of cochees.value) {
        // L'échéance n'est envoyée que si elle a été saisie : sinon le serveur pose la sienne (Q10).
        const out = await prescribeDebt({ deliberation: delibChoisie.value, student: v.student, ue_result: ueResult,
          route: v.route, deadline: v.deadline || null, condition_text: v.route === 'Condition' ? v.condition_text.trim() : null });
        faits.push(out?.name || ueResult);
      }
      prescribing.value = false;
    } catch (e) {
      erreurPrescription.value = e.message;
    } finally {
      if (faits.length) {
        done.value = `${faits.length} reliquat${faits.length > 1 ? 's' : ''} enregistré${faits.length > 1 ? 's' : ''} (${faits.join(', ')}), lisible${faits.length > 1 ? 's' : ''} dans l’espace de l’étudiant.`;
      }
    }
  }, async () => {
    await reload();
    if (prescribing.value && delibChoisie.value) await chargerCandidats({ garder: true });
  });
}

// ─── G-E3 à G-E5 · les actes sur un reliquat ───────────────────────────────
const saisie = reactive({ outcome: 'Validée', modules: {}, result_grade: '', file: null, reason: '' });
const motifConsequence = ref('');
const saisieIncomplete = computed(() => {
  // Revue du lot 7 : une session supplémentaire se saisit par ses notes de modules ; sans elles, le serveur refusait
  // APRÈS le dépôt de la pièce (un fichier orphelin). L'écran le dit avant.
  if (r.value?.route === 'Session supplémentaire'
      && !Object.values(saisie.modules).some((g) => g !== '' && g !== null && g !== undefined)) {
    return 'Les notes des modules à l’épreuve normale sont à saisir.';
  }
  if (!saisie.file) return 'La pièce justificative est obligatoire.';
  if (!saisie.reason.trim()) return 'Le motif est obligatoire.';
  return '';
});

// Revue adversariale (lot 7) : pendant un acte, la file ne change pas de reliquat — son refus ou son succès (« Prescription
// retirée. ») se serait dit sous un autre.
function select(id) {
  if (busy.value) return;
  selectedId.value = id; mode.value = ''; done.value = ''; actError.value = '';
}
function act(key) {
  done.value = ''; actError.value = ''; mode.value = key;
  prescribing.value = false;   // une fenêtre d'acte à la fois (revue de 6dafa85)
  if (key === 'saisir') Object.assign(saisie, { outcome: 'Validée', modules: {}, result_grade: '', file: null, reason: '' });
  if (key === 'consequence') motifConsequence.value = '';
}

async function acte(fn, message) {
  done.value = ''; actError.value = '';
  try {
    await jouer(async () => {
      const out = await fn();
      mode.value = '';
      done.value = typeof message === 'function' ? message(out) : message;
    }, reload);
  } catch (e) { actError.value = e.message; }
}

function enregistrerSaisie() {
  const x = r.value;
  if (!x || saisieIncomplete.value) return;
  return acte(async () => {
    const evidence = await uploadEvidence(saisie.file);
    const modules = x.route === 'Session supplémentaire'
      ? Object.entries(saisie.modules).filter(([, g]) => g !== '' && g !== null && g !== undefined)
        .map(([course, grade]) => ({ course, grade: Number(grade) }))
      : [];
    return recordDebtResult({ debt: x.name, outcome: saisie.outcome, evidence, reason: saisie.reason.trim(),
      result_grade: x.route === 'Session supplémentaire' || saisie.result_grade === '' ? null : Number(saisie.result_grade),
      module_grades: modules.length ? JSON.stringify(modules) : null });
  }, 'Résultat saisi ; il attend la validation de la direction.');
}

function valider() {
  const x = r.value;
  if (!x) return;
  return acte(() => validateDebtResult({ debt: x.name }), (out) => (out && out.status === 'Soldé'
    ? `Résultat validé : l’UE ${x.ue_label} est validée, la dette est soldée.`
    : `Saisie validée : l’UE ${x.ue_label} n’est pas validée ; le reliquat reste ouvert jusqu’au ${fr(x.deadline, true)}.`));
}

function motive(payload) {
  const x = r.value;
  if (!x) return;
  const renvoi = mode.value === 'renvoyer';
  const raison = libelleRaison(renvoi ? renvoiGroups : retraitGroups, payload.reason);
  const reason = payload.detail ? `${raison} — ${payload.detail}` : raison;
  return renvoi
    ? acte(() => returnDebtResult({ debt: x.name, reason }), 'Saisie renvoyée ; le reliquat redevient « prescrit ».')
    : acte(() => withdrawDebt({ debt: x.name, reason }), 'Prescription retirée.');
}

function prononcer() {
  const x = r.value;
  if (!x || !motifConsequence.value.trim()) return;
  return acte(() => pronounceDebtConsequence({ debt: x.name, reason: motifConsequence.value.trim() }),
    'Conséquence prononcée ; l’étudiant en est notifié dans son espace.');
}

async function reload() { await res.load({}); await suivre(); }

// S2 — MANDAT-41, lot 31 : « À traiter » mène au jury dont les reliquats restent à enregistrer (`?jury=`).
const juryDemande = String(lienDirect().jury || '');
onMounted(async () => {
  await reload();
  if (juryDemande && can('prescribe:debts')) { delibChoisie.value = juryDemande; await ouvrirPrescription(); }
});
</script>

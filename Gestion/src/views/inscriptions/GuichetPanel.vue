<template>
  <div class="flex flex-col gap-4" data-guichet="inscriptions">
    <div v-if="fait || refus" ref="messages" class="scroll-mt-24">
      <StateBanner v-if="fait" :variant="fait.ok ? 'success' : 'warning'" :lead="fait.ok ? 'Enregistré.' : 'À vérifier.'" :text="fait.texte" />
      <StateBanner v-if="refus" variant="warning" lead="Acte refusé." :text="refus" />
    </div>

    <!-- Pendant un acte, l'étudiant ne change pas : la relecture dit ce qui a été écrit pour LUI. -->
    <fieldset :disabled="busy" class="min-w-0 max-w-2xl">
      <legend class="sr-only">Choix de l’étudiant</legend>
      <PeopleSearch id="guichet-etudiant" kind="student" label="Étudiant déjà inscrit à l’Université"
                    :selected="etudiant" @pick="choisir($event.student)" />
    </fieldset>

    <p v-if="!etudiant" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-600">
      Cherchez un étudiant pour lire ses inscriptions et agir. Un nouvel étudiant, lui, entre par l’admission.
    </p>
    <BlockState v-else-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state"
                title="Les inscriptions de cet étudiant ne se lisent pas"
                :message="erreur" :rows="5" :row-height="40" @retry="relire" />

    <template v-else>
      <header class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md-ln border border-ln-gray-200 bg-white p-4">
        <div class="min-w-0 flex-1">
          <h2 class="text-[17px] font-semibold text-ln-gray-900">{{ fiche.student_name }}</h2>
          <p class="text-caption text-ln-gray-600">
            <span class="font-mono">{{ fiche.name }}</span>
            · {{ fiche.program_label || 'aucune filière' }} · {{ fiche.academic_level_label || 'aucun niveau' }}
          </p>
        </div>
        <StatusPill v-if="fiche.academic_status" :status="fiche.academic_status === 'ACT' ? 'valide' : 'propose'" :label="fiche.academic_status_label" />
        <button v-if="agitCours && !blocage" type="button" class="ln-btn-primary" :disabled="busy" @click="ouvrirProgramme">Inscrire à une filière…</button>
      </header>
      <StateBanner v-if="blocage" variant="warning" lead="Aucune nouvelle inscription possible." :text="blocage" />

      <section>
        <h3 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Inscriptions administratives · {{ inscriptions.length }}</h3>
        <p v-if="!inscriptions.length" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-600">
          Aucune inscription administrative en vigueur.
        </p>
        <details v-for="(pe, i) in inscriptions" :key="pe.name" :open="i === 0" class="mb-3 overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white">
          <summary class="cursor-pointer bg-ln-gray-50 px-4 py-3 text-body-sm">
            <b class="font-semibold text-ln-gray-900">{{ pe.academic_year }} · {{ pe.program_label }}</b>
            <span class="text-ln-gray-600"> · {{ pe.academic_level_label || 'sans niveau' }} · {{ pe.academic_term || 'année entière' }}{{ pe.pathway ? ' · voie ' + pe.pathway : '' }}
              · {{ modulesDits(pe.courses.length) }}{{ pe.year_closed ? ' · année close' : '' }}</span>
          </summary>
          <div class="flex flex-wrap gap-2 px-4 pt-3" v-if="!pe.year_closed && !blocage">
            <button v-if="agitCours" type="button" class="ln-btn-secondary" :disabled="busy" @click="ouvrirModule(pe)">Inscrire à un module…</button>
            <button v-if="agitMhc" type="button" class="ln-btn-secondary" :disabled="busy" @click="ouvrirMhc(pe)">Inscrire à une MHC…</button>
            <!-- La complétion du serveur vise l'inscription la plus RÉCENTE : l'acte ne s'offre que sur elle. -->
            <button v-if="agitCours && i === 0" type="button" class="ln-btn-secondary" :disabled="busy" @click="completer(pe)">Poser les groupes et les MHC obligatoires</button>
          </div>
          <p v-if="!pe.courses.length" class="px-4 py-3 text-body-sm text-ln-gray-600">Aucun module inscrit.</p>
          <ul v-else class="px-4 py-2">
            <li v-for="c in pe.courses" :key="c.name" class="border-b border-ln-gray-100 py-2 last:border-b-0">
              <div class="flex items-center gap-3">
                <span class="min-w-0 flex-1 break-words text-body-sm text-ln-gray-900">{{ c.course_name }}
                  <span v-if="c.ue" class="block text-caption text-ln-gray-500"><span class="font-mono">{{ c.ue }}</span> {{ c.ue_name }}</span></span>
                <button v-if="agitCours && retrait !== c.name" type="button" class="text-caption font-semibold text-ln-blue-800 disabled:text-ln-gray-400"
                        :disabled="busy" :aria-label="'Retirer de ' + c.course_name" @click="ouvrirRetrait(c.name)">Retirer…</button>
              </div>
              <ReasonStep v-if="retrait === c.name" class="mt-2" :modal="false" :name="'retrait-' + c.name"
                          :title="'Retirer de « ' + c.course_name + ' »'"
                          :subtitle="pe.year_closed
                            ? 'L’inscription est supprimée. L’année est close : l’étudiant reste dans les groupes du cours.'
                            : 'L’inscription est supprimée et l’étudiant sort des groupes du cours.'"
                          :reason-groups="MOTIFS" :detail-required-for="['Autre']" confirm-label="Retirer du module" confirm-kind="danger"
                          footnote="Le retrait côté Moodle se fait à la main : il paraît parmi les orphelins." :busy="busy"
                          @cancel="retrait = ''" @submit="retirer(pe, c, $event)" />
            </li>
          </ul>
        </details>
      </section>

      <section>
        <h3 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Groupes{{ etatGroupes === 'ready' || etatGroupes === 'empty' ? ' · ' + groupes.length : '' }}</h3>
        <p v-if="etatGroupes !== 'ready'" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-600">
          {{ etatGroupes === 'empty' ? 'Cet étudiant n’est dans aucun groupe.' : etatGroupes === 'loading' ? 'Lecture des groupes…' : 'Ses groupes ne se lisent pas.' }}
        </p>
        <ul v-else class="rounded-md-ln border border-ln-gray-200 bg-white px-4 py-1" data-guichet="groupes">
          <li v-for="g in groupes" :key="g.name" class="flex items-center gap-3 border-b border-ln-gray-100 py-2 text-body-sm last:border-b-0">
            <span class="min-w-0 flex-1 break-words text-ln-gray-900">{{ g.student_group_name || g.name }}
              <span class="block text-caption text-ln-gray-500">{{ [g.custom_group_type || 'Sans type', g.course, g.academic_term || g.academic_year].filter(Boolean).join(' · ') }}</span></span>
            <StatusPill v-if="g.disabled || !g.active" status="brouillon" :label="g.disabled ? 'Groupe désactivé' : 'Retiré du groupe'" />
          </li>
        </ul>
      </section>

      <section>
        <h3 class="mb-2 text-micro font-bold uppercase tracking-wider text-ln-gray-500">Inscriptions aux MHC · {{ mhc.length }}</h3>
        <p v-if="!mhc.length" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-4 text-body-sm text-ln-gray-600">Aucune inscription à une MHC.</p>
        <ul v-else class="rounded-md-ln border border-ln-gray-200 bg-white px-4 py-1">
          <li v-for="m in mhc" :key="m.name" class="flex items-center gap-3 border-b border-ln-gray-100 py-2 text-body-sm last:border-b-0">
            <span class="min-w-0 flex-1 break-words text-ln-gray-900"><span class="font-mono text-caption text-ln-gray-500">{{ m.mhc_code }}</span> {{ m.mhc_name }}
              <span class="block text-caption text-ln-gray-500">{{ m.mhc_type }} · {{ m.academic_term || 'sans semestre' }}</span></span>
            <StatusPill :status="m.status === 'Validé' ? 'valide' : m.status === 'Non validé' ? 'renvoyee' : 'propose'" :label="m.status" />
          </li>
        </ul>
      </section>
    </template>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" :name="fenetre.key" :title="fenetre.title" :subtitle="fiche?.student_name"
                   :fields="fenetre.fields" confirm-label="Inscrire" refusal-lead="Inscription refusée." :footnote="fenetre.footnote"
                   :error="erreurFenetre" :busy="busy" @saisie="suivre" @cancel="fermer" @submit="inscrire" />
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 3 (C-11, C-12) — le guichet d'un étudiant EXISTANT : lire ses inscriptions, l'inscrire à une filière,
 * à un module, à une MHC, le retirer d'un module. La création d'un étudiant n'est pas ici : elle passe par l'admission.
 *
 * Chaque acte est suivi d'une relecture, et la phrase de succès dit ce que la relecture montre, pas ce qui a été envoyé.
 * Les droits : filière et modules `write:groups` (la scolarité) ; MHC, elle et `decide:mhc` (l'EM). Le serveur garde de même.
 */
import { computed, nextTick, ref, watch } from 'vue';
import { ReasonStep, StateBanner, StatusPill } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import PeopleSearch from '../../components/PeopleSearch.vue';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { memeContexte, useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { getAcademicCalendar, getProgramDetail } from '../../api/charpente.js';
import { listPrograms } from '../../api/structure.js';
import {
  createProgramEnrollment, enrollStudentInCourse, getStudentEnrollments, getStudentGroups, listEnrollmentChoices,
  runPedagogicalEnrollment, withdrawCourseEnrollment,
} from '../../api/groups.js';
import { enrollStudentInMhc } from '../../api/mhc.js';

const MOTIFS = [{ key: 'motif', options: ['Erreur de saisie', 'Changement de choix', 'Demande de l’étudiant', 'Autre']
  .map((m) => ({ value: m, label: m })) }];

const { can } = useSession();
const { params } = useAcademicContext();
const agitCours = computed(() => can('write:groups'));
const agitMhc = computed(() => can('write:groups') || can('decide:mhc'));

const etudiant = ref('');
const lecture = useResource(getStudentEnrollments, { localDenial: true, isEmpty: (d) => !d });
const { state, data } = lecture;
const erreur = computed(() => (state.value === 'denied' ? 'Votre profil ne lit pas les inscriptions de cet étudiant.'
  : lecture.error.value?.message || 'La lecture a échoué.'));
const fiche = computed(() => data.value?.student || null);
const blocage = computed(() => data.value?.blocked_reason || '');
const inscriptions = computed(() => data.value?.program_enrollments || []);
const mhc = computed(() => data.value?.mhc_enrollments || []);
const modulesDits = (n) => (n > 1 ? n + ' modules' : n === 1 ? '1 module' : 'aucun module');

const fait = ref(null);       // { ok, texte }
const refus = ref('');
// Le bouton d'un retrait est au bas d'une longue liste : sans ce défilement, le refus et le succès se diraient hors écran.
const messages = ref(null);
watch([fait, refus], async () => { await nextTick(); messages.value?.scrollIntoView?.({ block: 'nearest' }); });
const retrait = ref('');      // l'inscription au module dont l'étape de motif est ouverte
const fenetre = ref(null);    // { key, title, fields, footnote, acte(values), dire(rendu) }
const erreurFenetre = ref('');
const busy = ref(false);
const { jouer } = useActe(busy);

let geste = 0;                // une préparation dépassée par un autre geste n'ouvre rien
function fermer() { geste += 1; fenetre.value = null; erreurFenetre.value = ''; retrait.value = ''; }
function nettoyer() { fermer(); fait.value = null; refus.value = ''; }
// S1 — MANDAT-40, lot 18 (T4-08) : ses groupes se relisent après chaque acte ; illisibles, ils ne bloquent pas le guichet.
const lectureGroupes = useResource(getStudentGroups, { localDenial: true, isEmpty: (d) => !d?.length });
const etatGroupes = lectureGroupes.state;
const groupes = computed(() => [...(lectureGroupes.data.value || [])].sort((a, b) => String(b.academic_year || '').localeCompare(String(a.academic_year || ''))
  || String(a.student_group_name || a.name).localeCompare(String(b.student_group_name || b.name))));
const relire = () => Promise.all([lecture.load({ student: etudiant.value }), lectureGroupes.load({ student: etudiant.value })]);
function choisir(student) {
  nettoyer();
  etudiant.value = student;
  return relire();
}
function ouvrirRetrait(nom) { nettoyer(); retrait.value = nom; }

/** Joue un acte, relit, puis dit ce que la relecture montre ; `dire` rend `{ ok, texte }`. */
async function agir(acte, dire) {
  const qui = etudiant.value;
  await jouer(async () => {
    const rendu = await acte(qui);
    fermer();
    return rendu;
  }, async (rendu) => {
    await relire();
    fait.value = state.value === 'ready' && memeContexte(lecture.dataParams.value, { student: qui }) ? dire(rendu || {})
      : { ok: false, texte: 'Le serveur a accepté l’acte, mais la relecture n’a pas abouti. Relisez l’étudiant avant de recommencer.' };
  });
}
const NON_RELU = (quoi) => ({ ok: false, texte: quoi + ' : le serveur a répondu un succès, mais la relecture ne montre pas l’inscription.' });

/** Lire ce qu'un formulaire doit proposer, puis l'ouvrir ; illisible ou vide, l'écran le dit et rien ne s'ouvre. */
async function preparer(lire, composer) {
  nettoyer();
  const mien = geste;
  try {
    const lu = await lire();
    if (mien !== geste) return;
    const f = composer(lu);
    if (typeof f === 'string') refus.value = f; else fenetre.value = f;
  } catch (err) { if (mien === geste) refus.value = err.message || 'La liste des choix ne se lit pas.'; }
}

/* ── Inscrire à une filière (C-11) ── */
const niveaux = ref({});      // filière → [{ value, label }]
async function chargerNiveaux(program) {
  if (!program || niveaux.value[program]) return;
  const lus = ((await getProgramDetail({ program }))?.levels || []).map((l) => ({ value: l.name, label: l.level_name }));
  niveaux.value = { ...niveaux.value, [program]: lus };
}
async function suivre(form) {
  erreurFenetre.value = '';
  try { await chargerNiveaux(form.program); } catch (err) { erreurFenetre.value = 'Les niveaux ne se lisent pas : ' + err.message; }
}
function ouvrirProgramme() {
  const sienne = fiche.value.program;
  return preparer(async () => {
    const [filieres, calendrier] = await Promise.all([listPrograms({}), getAcademicCalendar({})]);
    const ouvertes = (filieres?.items || filieres || []).filter((f) => !f.custom_catalogue_only);
    const depart = ouvertes.some((f) => f.name === sienne) ? sienne : '';
    await chargerNiveaux(depart);
    return { ouvertes, depart, annees: (calendrier?.years || []).filter((y) => !y.closed) };
  }, ({ ouvertes, depart, annees }) => {
    if (!annees.length) return 'Aucune année académique ouverte : l’inscription attend l’ouverture d’une année.';
    const ici = params.value.academic_year;
    return {
      key: 'guichet-filiere', title: 'Inscrire à une filière',
      footnote: 'L’étudiant est inscrit aux modules de son niveau ; ce qu’il a déjà validé n’est pas repris.',
      fields: [
        { key: 'program', label: 'Filière', type: 'select', required: true, initial: depart || undefined,
          options: ouvertes.map((f) => ({ value: f.name, label: f.program_name })),
          live: (f) => (sienne && f.program && f.program !== sienne
            ? { text: 'Ce n’est pas sa filière actuelle. Un changement de filière passe par un dossier de réorientation.', tone: 'info' } : null) },
        { key: 'academic_level', label: 'Niveau', type: 'select', required: true, options: (f) => niveaux.value[f.program] || [],
          initial: (niveaux.value[depart] || []).some((n) => n.value === fiche.value.academic_level) ? fiche.value.academic_level : undefined },
        { key: 'academic_year', label: 'Année académique', type: 'select', required: true, options: annees.map((y) => y.name),
          initial: (annees.find((y) => y.name === ici) || annees.find((y) => y.is_current))?.name },
        { key: 'academic_term', label: 'Semestre', type: 'select', aucun: 'Année entière',
          options: (f) => (annees.find((y) => y.name === f.academic_year)?.terms || []).map((t) => ({ value: t.name, label: t.term_name })) },
        { key: 'pathway', label: 'Voie', type: 'select', aucun: 'Aucune', options: ['PG', 'PI'],
          hint: 'Pour le cycle préparatoire seulement.' },
      ],
      // L'année et le semestre sont ceux CHOISIS au formulaire, pas ceux du contexte : une inscription vise une année nommée.
      acte: (qui, v) => createProgramEnrollment({ academic_term: null, pathway: null, ...v, student: qui }),
      dire: (rendu) => {
        const pe = inscriptions.value.find((p) => p.name === rendu.name);
        if (!pe) return NON_RELU('Inscription à la filière');
        return { ok: true, texte: pe.program_label + ', ' + pe.academic_year + ', ' + (pe.academic_level_label || 'sans niveau') + ' — '
          + modulesDits(pe.courses.length) + '. Restent à poser ses groupes et ses MHC obligatoires.' + (rendu.badge_missing ? ' Le badge d’accès n’est pas créé par l’inscription : il s’émet à part.' : '') };
      },
    };
  });
}

/* ── Inscrire à un module, à une MHC (C-12) ── */
function ouvrirModule(pe) {
  return preparer(() => listEnrollmentChoices({ program_enrollment: pe.name }), (choix) => {
    if (!choix.courses.length) return 'Aucun autre module à proposer pour cette inscription : les modules de la filière cette année sont tous pris.';
    return {
      key: 'guichet-module', title: 'Inscrire à un module', footnote: [pe.academic_year, pe.program_label, pe.academic_term || 'année entière'].join(' · '),
      fields: [{ key: 'course', label: 'Module', type: 'select', required: true, options: choix.courses.map((c) => ({
        value: c.course, label: c.course_name + ' — ' + c.ue + (c.academic_term ? ' · ' + c.academic_term : '') + (c.debt ? ' · en dette' : '') })) }],
      acte: (qui, v) => enrollStudentInCourse({ student: qui, course: v.course, program_enrollment: pe.name }),
      dire: (rendu) => {
        const c = inscriptions.value.flatMap((p) => p.courses).find((x) => x.name === rendu.name);
        if (!c) return NON_RELU('Inscription au module');
        const entres = rendu.groups_joined || [];
        const refuses = rendu.groups_not_joined || [];
        const choisir = rendu.groups_to_choose || [];
        return { ok: !refuses.length && !choisir.length, texte: 'Inscrit au module « ' + c.course_name + ' ».'
          + (entres.length ? ' Groupes rejoints : ' + entres.join(', ') + '.' : '')
          + (refuses.length ? ' Non rejoint : ' + refuses.map((g) => g.group + ' (' + g.reason.replace(/\.$/, '') + ')').join(', ') + '.' : '')
          + groupesAChoisir(choisir) };
      },
    };
  });
}
function ouvrirMhc(pe) {
  return preparer(() => listEnrollmentChoices({ program_enrollment: pe.name }), (choix) => {
    if (!choix.mhc.length) return 'Aucune MHC à proposer : la filière n’en a pas cette année, ou l’étudiant les suit toutes.';
    return {
      key: 'guichet-mhc', title: 'Inscrire à une MHC', footnote: 'Elle paraîtra parmi les MHC à statuer de son semestre.',
      fields: [{ key: 'mhc_module', label: 'MHC', type: 'select', required: true, options: choix.mhc.map((m) => ({
        value: m.name, label: m.mhc_code + ' ' + m.mhc_name + ' · ' + m.mhc_type + ' · ' + m.academic_term })) }],
      acte: (qui, v) => enrollStudentInMhc({ student: qui, mhc_module: v.mhc_module }),
      dire: (rendu) => {
        const m = mhc.value.find((x) => x.name === rendu.name);
        return m ? { ok: true, texte: 'Inscrit à la MHC ' + m.mhc_code + ' ' + (m.mhc_name || '') + ', ' + (m.academic_term || 'sans semestre') + '.' }
          : NON_RELU('Inscription à la MHC');
      },
    };
  });
}
async function inscrire(values) {
  const f = fenetre.value;
  erreurFenetre.value = '';
  try { await agir((qui) => f.acte(qui, values), f.dire); } catch (err) { erreurFenetre.value = err.message || 'L’inscription a échoué.'; }
}

/** Plusieurs groupes possibles pour un même cours : le serveur n'en choisit aucun, la scolarité le fait à l'écran Groupes. */
const groupesAChoisir = (choix) => choix.map((g) => ' Groupe à choisir, à l’écran Groupes : ' + g.join(' ou ') + '.').join('');

/** L'inscription à une filière ne pose que les modules ; les groupes et les MHC obligatoires viennent de cet acte. */
async function completer(pe) {
  nettoyer();
  try {
    await agir((qui) => runPedagogicalEnrollment({ student: qui }), (r) => {
      const manques = r.errors || [];
      const n = (v, un, des) => (v || 0) + ' ' + (v > 1 ? des : un);
      // Les modules d'une option quittée restent inscrits : le serveur les nomme, la scolarité les retire.
      const quittes = r.options_quittees || [];
      const nom = (course) => inscriptions.value.flatMap((p) => p.courses).find((c) => c.course === course)?.course_name || course;
      const choix = r.choix_a_poser || [];
      const remis = r.groups_rejoined || [];
      const aChoisir = r.groups_to_choose || [];
      return { ok: !manques.length && !quittes.length && !choix.length && !aChoisir.length, texte: pe.program_label + ', ' + pe.academic_year + ' — ajoutés : ' + n(r.groups_added, 'groupe', 'groupes') + ', '
        + n(r.mhc_enrolled, 'MHC', 'MHC') + ', ' + n(r.courses_enrolled, 'module', 'modules') + '.'
        + (remis.length ? ' Remis dans : ' + remis.join(', ') + '.' : '') + groupesAChoisir(aChoisir)
        + (manques.length ? ' Non posé : ' + manques.join(' ; ') + '.' : '')
        + (quittes.length ? ' À retirer, l’option est quittée : ' + quittes.map(nom).join(', ') + '.' : '')
        + (choix.length ? ' Choix de parcours à poser : ' + choix.join(', ') + '.' : '') };
    });
  } catch (err) { refus.value = err.message || 'La complétion a échoué.'; }
}

/* ── Retirer d'un module (C-12) ── */
async function retirer(pe, c, { reason, detail }) {
  refus.value = '';
  try {
    await agir(() => withdrawCourseEnrollment({ course_enrollment: c.name, reason: detail ? reason + ' — ' + detail : reason }), (rendu) => {
      if (inscriptions.value.some((p) => p.courses.some((x) => x.name === c.name))) {
        return { ok: false, texte: 'Le serveur a répondu un succès, mais l’inscription à « ' + c.course_name + ' » est toujours là.' };
      }
      const gardes = rendu.groups_not_left || [];
      const quittes = rendu.groups_left || [];
      return { ok: !gardes.length, texte: 'Retiré du module « ' + c.course_name + ' ».'
        + (quittes.length ? ' Groupes quittés : ' + quittes.join(', ') + '.' : '')
        + (gardes.length ? ' Il reste dans ' + gardes.map((g) => g.group + ' (' + g.reason + ')').join(', ') + '.' : '')
        + ' Le retrait côté Moodle reste à faire.' };
    });
  } catch (err) { refus.value = err.message || 'Le retrait a échoué.'; }
}
</script>

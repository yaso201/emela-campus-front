/**
 * Grappe 4 · groupes et inscriptions — RÉÉCRIT contre la surface réelle.
 *
 * ⚠️ CORRECTION DE FOND. La première version visait les fonctions du vendor
 * `education.*` et des MÉTHODES DE DOCUMENT, faute d'avoir trouvé mieux. Elle
 * passait à côté de `portal_app.api.academic.groups` : une surface MINCE de
 * treize points d'entrée whitelistés, dont la docstring dit ce que les fonctions
 * vendor ne disent pas —
 *
 *     « Gardes : lecture = staff (RF/PM scopés filière) · écriture = GA (+SM).
 *       Éligibilité TC = source unique, cross-filière restreint aux groupes
 *       Cohorte. »
 *
 * Trois conséquences que le vendor ne donnait pas : le SCOPE est appliqué au
 * serveur (un responsable de formation ne voit que sa filière, fail-closed),
 * l'éligibilité a une SOURCE UNIQUE, et les écritures sont gardées par rôle.
 * J'appelais des fonctions correctes au mauvais NIVEAU — sous les gardes de
 * personne.
 *
 * La leçon du mur des noms se prolonge : chercher le NOM ne suffit pas, il faut
 * chercher la SURFACE. Une fonction vendor et son enveloppe métier portent
 * souvent le même verbe et pas les mêmes gardes.
 */
import { call } from './client.js';

const GROUPS = 'portal_app.api.academic.groups.';
const ENROLL = 'portal_app.api.academic.enrollment_mgmt.';

/* ─── Groupes · lecture ──────────────────────────────────────────────────── */

/**
 * Les groupes d'une filière.
 * 🟢 `portal_app/api/academic/groups.py:20` —
 * `list_groups(program, academic_year, academic_term, group_type, include_disabled)`.
 *
 * ⚠️ Remplace le bouchon `list_student_groups` de la première version : ce
 * n'était pas une lecture de liste générique, c'est un point d'entrée métier.
 */
export const listGroups = (p) => call(GROUPS + 'list_groups', p);

/**
 * Un groupe, avec SES MEMBRES ET SES ENSEIGNANTS.
 * 🟢 `groups.py:33` — `get_group(name, count_only=0)`.
 *
 * Rend `{ …, students[], instructors[], active_count, instructors_count }`.
 *
 * ⚠️ UN SEUL APPEL là où la première version en faisait trois — le groupe, ses
 * étudiants, ses enseignants. C'est la règle 6 appliquée au contrat : trois
 * lectures du même ensemble divergeraient, et l'écran aurait affiché un effectif
 * d'en-tête qui ne s'accorde pas avec la liste en dessous. Le serveur donne les
 * deux ensemble, et `active_count` est sommé sur `students` — pas déclaré à côté.
 *
 * ⚠️ `count_only=1` rend le seul effectif SOUS LES MÊMES GARDES : c'est le
 * décompte-avant-chargement du châssis, offert par le serveur.
 */
export const getGroup = (p) => call(GROUPS + 'get_group', p);

/**
 * Les groupes d'un étudiant.
 * 🟢 `groups.py:39` — `get_student_groups(student)`.
 */
export const getStudentGroups = (p) => call(GROUPS + 'get_student_groups', p);

/**
 * Les étudiants qu'on peut ajouter à ce groupe.
 * 🟢 `groups.py:45` — `list_group_candidates(group)`.
 *
 * ⚠️ « Éligibilité TC = source unique, indépendante des System Defaults vendor »
 * — c'est la fonction qui tranche, pas l'écran. La première version dérivait
 * l'éligibilité d'une liste d'inscriptions au programme : elle aurait divergé de
 * la règle serveur dès le premier cas de tronc commun.
 */
export const listGroupCandidates = (p) => call(GROUPS + 'list_group_candidates', p);

/**
 * LA VUE D'EFFECTIFS — un seul appel, comme annoncé.
 * 🟢 `groups.py:51` — `get_cohort_overview(program, academic_year, academic_term)`.
 *
 * Rend `{ program, academic_year, groups[], totals_by_type{} }` : les effectifs
 * par TYPE de groupe, tronc commun compris. Le bouchon de la grappe 4 est retiré.
 */
export const getCohortOverview = (p) => call(GROUPS + 'get_cohort_overview', p);

/* ─── Groupes · écriture [GA (+SM)] ──────────────────────────────────────── */

/** 🟢 `groups.py:57` — `create_group(values)`. Le serveur attend un paramètre
 * `values` (dict) : envelopper les champs (M2 g4 — sans quoi `values` arrive
 * vide et le serveur lève « Student Group Name is required »). */
export const createGroup = (values) => call(GROUPS + 'create_group', { values });

/** 🟢 `groups.py:60` — `update_group(name, values, modified)` → `{name, modified}`. `modified` : la version LUE
 * (`list_groups`, `get_group`) ; le groupe a changé depuis → 409 (`VersionPerimee`), rien n'est écrit. */
export const updateGroup = (p) => call(GROUPS + 'update_group', { name: p.name, values: p.values, modified: p.modified });

/** 🟢 `groups.py:69` — `set_group_disabled(name, disabled)`. */
export const setGroupDisabled = (p) => call(GROUPS + 'set_group_disabled', p);

/**
 * Peuplement manuel.
 * 🟢 `groups.py:75` — `add_students_to_group(group, students)`.
 *
 * ⚠️ Rend un rapport ligne à ligne : c'est un acte de masse, et le succès
 * partiel y est un cas courant, pas une exception.
 *
 * FORMES (M2 g4) : le contrat `batch_report` serveur (succeeded_count/failed_count/
 * succeeded[]/failed[]) → contrat du composant BatchReport ({total, ok, ko, lines}).
 * Chaque ligne préserve `student`/`student_name` et son motif d'échec.
 */
export const addStudentsToGroup = (p) =>
  call(GROUPS + 'add_students_to_group', p).then((d) => d && {
    total: d.total, ok: d.succeeded_count, ko: d.failed_count, retry_ids: d.retry_ids || [],
    lines: [
      // MANDAT-10 : le statut serveur (`added`, `already_member`) était affiché tel quel — il est traduit.
      ...(d.succeeded || []).map((l) => ({ id: l.student, label: l.student_name || l.student, status: 'ok',
        detail: l.status === 'already_member' ? 'Déjà membre.' : 'Ajouté au groupe.' })),
      ...(d.failed || []).map((l) => ({ id: l.student, label: l.student_name || l.student, status: 'ko', reason: l.message || l.reason })),
    ],
  });

/**
 * 🟢 `groups.py:81` — `deactivate_students_in_group(group, students)`.
 *
 * ⚠️ DÉSACTIVER, non supprimer : un membre inactif reste au groupe avec son
 * numéro d'ordre. L'écran doit donc dire « retirer du groupe » et non « effacer ».
 */
export const deactivateStudentsInGroup = (p) =>
  call(GROUPS + 'deactivate_students_in_group', p);

/**
 * MANDAT-33 (D-FRONT-SUCCES-MUET-01) : ce que le serveur n'a PAS fait, en phrase — '' quand tout a été fait. Un second
 * « Retirer » rend `not_a_member` (le membre n'était plus actif), une affectation déjà posée `already_assigned`, un
 * retrait d'enseignant déjà fait `not_assigned` : l'écran ne disait rien, comme si l'acte avait eu lieu.
 *   `nom(cle)` rend le libellé à dire (le nom de l'étudiant, de l'enseignant) ; par défaut la clé elle-même.
 */
export function phraseRetraitMembres(out, nom = (s) => s) {
  const absents = (out?.rows || []).filter((r) => r.status === 'not_a_member').map((r) => nom(r.student));
  if (!absents.length) return '';
  return absents.length === 1
    ? `${absents[0]} n’était déjà plus membre actif du groupe : rien n’a changé.`
    : `${absents.join(', ')} n’étaient déjà plus membres actifs du groupe : rien n’a changé pour eux.`;
}
export function phraseAffectationEnseignant(out, nom = '') {
  return out?.status === 'already_assigned'
    ? `${nom || 'Cet enseignant'} était déjà affecté au groupe : rien n’a changé.` : '';
}
export function phraseRetraitEnseignant(out, nom = '') {
  return out?.status === 'not_assigned'
    ? `${nom || 'Cet enseignant'} n’était déjà plus affecté au groupe : rien n’a changé.` : '';
}

/** S2 — MANDAT-41, lot 6 (DEC-394) — les étudiants partis encore membres d'un groupe [GA, EM], et leur retrait confirmé, un à un. */
export const listDepartedMembers = () => call(GROUPS + 'list_departed_members', {});
export const removeDepartedStudent = (p) => call(GROUPS + 'remove_departed_student', { student: p.student });

/** 🟢 `groups.py:87` — `transfer_student(from_group, to_group, student)`. */
export const transferStudent = (p) => call(GROUPS + 'transfer_student', p);

/**
 * S-7 (MANDAT-12) — les enseignants qu'on peut affecter au groupe.
 * 🟢 `groups.list_assignable_instructors(group)` — garde GA (+SM).
 * Rend `{ group, instructors: [{ instructor, instructor_name, instructor_type,
 * assigned, service_match, has_service_line }] }` ; `service_match` vaut
 * « groupe », « promotion » ou null (aucune ligne de service validée).
 */
export const listAssignableInstructors = (p) => call(GROUPS + 'list_assignable_instructors', p);

/** 🟢 `groups.py:93` — `assign_instructor(group, instructor)`. */
export const assignGroupInstructor = (p) => call(GROUPS + 'assign_instructor', p);

/** 🟢 `groups.py:99` — `remove_instructor(group, instructor)`. */
export const removeGroupInstructor = (p) => call(GROUPS + 'remove_instructor', p);

/* ─── Inscriptions ───────────────────────────────────────────────────────── */

/**
 * L'inscription administrative depuis un candidat approuvé
 * (`emela_core.academic_core.api.enrollment.create_student_from_applicant`) N'EST
 * PLUS APPELÉE PAR CE FRONT — retirée par décision (VERDICT-MANDAT-10-PC1, Q3 ;
 * DEC-342) : la cascade appartient au flux d'admission, et sa surface n'entre pas
 * dans la carte des signatures de la gestion. Ce que la gestion porte, c'est la
 * REPRISE d'une cascade partielle (`replayEnrollment`) et la LECTURE de son journal.
 */

/**
 * LA REPRISE — l'appelant existe, et c'est lui qui porte la garde.
 * 🟢 `portal_app/api/academic/enrollment_mgmt.py:61` —
 * `replay_enrollment(integration_log)`.
 *
 * La fonction interne `replay_enrollment_from_log` n'est pas exposée, et sa
 * docstring disait vrai : « la garde de rôle vit chez l'appelant (portal_app
 * enrollment_mgmt) ». Cet appelant est whitelisté — je n'avais pas cherché du bon
 * côté. Le bouchon est retiré.
 *
 * ⚠️ ACTE D'ÉCRITURE lui aussi : il rejoue la cascade. L'étudiant déjà créé pour
 * ce candidat est RÉUTILISÉ — aucune duplication —, mais l'appel écrit.
 */
export const replayEnrollment = (p) => call(ENROLL + 'replay_enrollment', p);

/* ─── FORMES (MANDAT-10, C-2 / C-3) : le journal serveur → ce que l'écran lit ── */

/** Le vocabulaire de `StatusPill` pour chaque état de journal (le libellé affiché reste l'état serveur). */
const LOG_PILL = {
  'Rejeté': 'renvoyee', 'En attente': 'incomplete', 'En reprise': 'propose',
  'Traité avec succès': 'valide', 'Transmis': 'propose', 'Clôturé': 'echue',
};
const LOG_OUTCOME = {
  'Rejeté': 'rejected', 'En attente': 'partial', 'En reprise': 'replaying', 'Traité avec succès': 'created',
};
const LOG_MESSAGE = {
  'En attente': 'L’étudiant est créé et inscrit administrativement. Les étapes non abouties se reprennent '
    + 'sans recréer le dossier.',
  'Rejeté': 'Aucune inscription administrative n’a été posée : la cascade s’est arrêtée avant son unité '
    + 'critique. La reprise relance la cascade depuis le candidat.',
  'En reprise': 'Une reprise a été lancée et n’a pas conclu : le journal attend la fin de la cascade.',
  'Traité avec succès': 'Toutes les étapes ont abouti.',
};

/** Une erreur de cascade « Préfixe: motif » → { label, reason }. */
function splitCascadeError(text) {
  const s = String(text || '');
  const i = s.indexOf(':');
  return i > 0 ? { label: s.slice(0, i).trim(), reason: s.slice(i + 1).trim() } : { label: 'Cascade', reason: s };
}

/**
 * Les ÉTAPES d'une inscription, DÉRIVÉES de son journal.
 *
 * Le serveur ne stocke pas d'étapes : un `Integration Log` porte un ÉTAT
 * (`status`), le motif (`error_message`) et, dans `pivots`, l'étudiant créé et
 * les erreurs CRITIQUES (Student, Program Enrollment — l'unité sans laquelle
 * l'étudiant n'est pas inscrit) et COMPLÉTABLES (inscription pédagogique, compte
 * utilisateur, modules, MHC, groupes — reprenables). L'écran reconstruit donc ce
 * qui s'est passé, et une étape jamais atteinte n'est pas une ligne : la cascade
 * fait un retour anticipé dès l'unité critique en échec.
 */
export function enrollmentLogToView(row) {
  if (!row) return null;
  const pivots = row.pivots || {};
  const critical = (pivots.critical_errors || []).map(splitCascadeError);
  const completable = (pivots.completable_errors || []).map(splitCascadeError);
  const lines = [];
  if (row.status === 'Rejeté' && !critical.length) {
    // Refus des contrôles d'entrée (email, C1…C6, période disciplinaire) : rien n'a été écrit.
    lines.push({ step: 'Contrôles d’entrée', status: 'ko', detail: row.error_message || 'Refusée par les contrôles.' });
  } else {
    const koStudent = critical.find((e) => e.label === 'Student');
    const koPE = critical.find((e) => e.label === 'Program Enrollment');
    lines.push(koStudent
      ? { step: 'Étudiant', status: 'ko', detail: koStudent.reason }
      : { step: 'Étudiant', status: 'ok', detail: pivots.student ? pivots.student + ' — dossier posé.' : 'Dossier posé.' });
    if (!koStudent) {
      lines.push(koPE
        ? { step: 'Inscription au programme', status: 'ko', detail: koPE.reason }
        : { step: 'Inscription au programme', status: 'ok', detail: pivots.program ? 'Filière ' + pivots.program + '.' : 'Inscription soumise.' });
    }
    if (!koStudent && !koPE) {
      const account = completable.find((e) => e.label === 'Compte utilisateur');
      const pedagogical = completable.filter((e) => e !== account);
      if (pedagogical.length) {
        pedagogical.forEach((e) => lines.push({
          step: e.label === 'Inscription pédagogique' ? e.label : 'Inscription pédagogique · ' + e.label,
          status: 'ko', detail: e.reason,
        }));
      } else lines.push({ step: 'Inscription pédagogique', status: 'ok', detail: 'Unités, modules et groupes rattachés.' });
      lines.push(account
        ? { step: 'Compte utilisateur', status: 'ko', detail: account.reason }
        : { step: 'Compte utilisateur', status: 'ok', detail: 'Identifiant de connexion posé.' });
    }
  }
  return {
    log_name: row.name,
    log_status: row.status,
    outcome: LOG_OUTCOME[row.status] || 'other',
    applicant: row.source_name,
    student: pivots.student || null,
    // Le journal ne porte pas le nom de la personne : l'identifiant d'étudiant, sinon celui du candidat, tient lieu.
    student_name: pivots.student || row.source_name,
    attempt_count: row.attempt_count || 0,
    last_attempt: row.timestamp || null,
    created: row.created || null,
    error_message: row.error_message || '',
    lines,
    partial_message: LOG_MESSAGE[row.status] || '',
    // ⚠️ T2 : l'inscription administrative ne crée PAS le badge d'accès — aucune étape de la cascade ne le fait.
    badge: { created: false },
  };
}

/** Une ligne de la file des reprises (forme serveur de `_failed_integration_rows`) → une ligne d'écran. */
export function failedEnrollmentToRow(r) {
  const pivots = r.pivots || {};
  const motive = String(r.error_message || 'Sans motif enregistré');
  return {
    id: r.name,
    title: pivots.student || r.source_name,
    subtitle: (motive.length > 140 ? motive.slice(0, 137) + '…' : motive)
      + (r.attempt_count ? ' · ' + r.attempt_count + ' tentative' + (r.attempt_count > 1 ? 's' : '') : ''),
    status: LOG_PILL[r.status] || 'brouillon',
    log_status: r.status,
    applicant: r.source_name,
    student: pivots.student || null,
  };
}

/**
 * La file des inscriptions à reprendre.
 * 🟢 `enrollment_mgmt.py:67` — `list_incomplete_enrollments(limit=50)`.
 *
 * ⚠️ Signature respectée (C-2) : le point d'entrée ne connaît que `limit` — la
 * file n'est pas contextuelle à l'année (un journal en échec attend, quelle que
 * soit l'année ouverte à l'écran). Le serveur rend une LISTE de journaux (même
 * construction que le guichet S-16) ; l'écran lit `{ count, items[] }`.
 */
export const listIncompleteEnrollments = (p = {}) =>
  call(ENROLL + 'list_incomplete_enrollments', { limit: p.limit || 50 })
    .then((rows) => ({ count: (rows || []).length, items: (rows || []).map(failedEnrollmentToRow) }));

/**
 * Les orphelins de la plateforme d'apprentissage.
 * 🟢 `enrollment_mgmt.py:43` — `list_moodle_orphans(limit=50)`.
 *
 * ⚠️ Remplace le bouchon `list_enrollment_orphans`, et RESTREINT sa portée : le
 * point d'entrée réel ne connaît que les orphelins de la plateforme. L'écran
 * montrait deux natures dans une liste ; la seconde — un étudiant sans groupe —
 * n'a pas de source lue. Elle redevient un manque nommé plutôt qu'un affichage
 * adossé à rien.
 */
/*
 * S1 — MANDAT-40, lot 3 : le serveur rend une LISTE de lignes `{name, source_name, creation, pivots: {student, course,
 * withdrawn_on, reason}}` ; l'onglet lit `{families: [{key, title, description, items}]}`. Sans cette mise en forme, il
 * disait « Aucun orphelin » quel que soit le serveur, et le guichet y renvoie après chaque retrait.
 */
export function orphelinsMoodle(lignes) {
  const items = (lignes || []).map((l) => {
    const p = l.pivots || {};
    const le = (p.withdrawn_on || l.creation || '').slice(0, 10).split('-').reverse().join('/');
    return { id: l.name, subject: p.student || l.source_name, status: 'propose', status_label: 'À retirer de Moodle',
      detail: ['Module ' + (p.course || 'inconnu'), le && 'retiré le ' + le, p.reason].filter(Boolean).join(' · ') };
  });
  return { families: items.length ? [{ key: 'moodle', title: 'Retraits à reporter dans Moodle', items,
    description: 'L’étudiant est retiré du module ici ; son accès au cours Moodle se retire à la main.' }] : [] };
}
export const listMoodleOrphans = (p = {}) =>
  call(ENROLL + 'list_moodle_orphans', { limit: p.limit || 200 }).then(orphelinsMoodle);

/** 🟢 `enrollment_mgmt.py:55` — `run_pedagogical_enrollment(student)`. ÉCRITURE. */
export const runPedagogicalEnrollment = (p) =>
  call(ENROLL + 'run_pedagogical_enrollment', p);

/** 🟢 `enrollment_mgmt.py:19` — `create_program_enrollment(...)`. ÉCRITURE. */
export const createProgramEnrollment = (p) =>
  call(ENROLL + 'create_program_enrollment', p);

/*
 * S1 — MANDAT-40, lot 3 · le guichet d'un étudiant existant (`views/inscriptions/GuichetPanel.vue`).
 * 🟢 `get_student_enrollments(student)` : `{student: {name, student_name, program, program_label, academic_level,
 * academic_level_label, academic_status, academic_status_label}, blocked_reason, program_enrollments: [{name, program,
 * program_label, academic_year, academic_term, academic_level, academic_level_label, pathway, year_closed,
 * courses: [{name, course, course_name, ue, ue_name}]}], mhc_enrollments: [{name, mhc_code, mhc_name, mhc_type,
 * academic_term, status}]}`.
 * 🟢 `list_enrollment_choices(program_enrollment)` : `{courses: [{course, course_name, ue, ue_name, academic_term, debt}],
 * mhc: [{name, mhc_code, mhc_name, mhc_type, academic_term}]}`, ce qui n'est pas déjà pris.
 */
export const getStudentEnrollments = (p) => call(ENROLL + 'get_student_enrollments', { student: p.student });
export const listEnrollmentChoices = (p) =>
  call(ENROLL + 'list_enrollment_choices', { program_enrollment: p.program_enrollment });
/** Rend `{name, groups_joined, groups_not_joined: [{group, reason}], groups_to_choose: [[groupes d'un même type]]}`. ÉCRITURE. */
export const enrollStudentInCourse = (p) => call(ENROLL + 'enroll_student_in_course',
  { student: p.student, course: p.course, program_enrollment: p.program_enrollment });
/** Rend `{withdrawn, orphan_log, groups_left, groups_not_left: [{group, reason}]}`. ÉCRITURE. */
export const withdrawCourseEnrollment = (p) => call(ENROLL + 'withdraw_course_enrollment',
  { course_enrollment: p.course_enrollment, reason: p.reason });

/* ─── S-16 · les refus du pont de l'admission et leur rejeu (MANDAT-20, L4-G, E5) ── */

/** L'issue d'un rejeu, par l'état de la cascade que le pont rapporte (`cascade.status`). */
const CASCADE_OUTCOME = {
  created: 'traite', partial: 'partiel', rejected: 'rejete', en_reprise: 'en_reprise', absent: 'absent',
};

/**
 * L'ISSUE d'un rejeu du pont — adaptateur PUR sur les formes que le serveur rend (`admission_bridge/inscription.traiter`) :
 *   1. un refus du pont (`status` : error | not_found ; `code`, `message`, `integration_log`) → `rejete`, depuis le
 *      pont, le journal du pont et le motif rédigé par le serveur ;
 *   2. accepté, cascade jouée (`status` : created_and_ins | ok) et `cascade.status` : created → `traite`, partial →
 *      `partiel` (une étape se complète depuis la file des reprises), rejected → `rejete` depuis la cascade, avec le
 *      journal DE LA CASCADE (`cascade.integration_log`), puisque celui du pont est clos ;
 *   3. déjà inscrit (`already_ins`) : la cascade est LUE sur son journal, rien n'est rejoué — `en_reprise` quand elle
 *      n'a pas conclu, `absent` quand aucun journal ne la porte ;
 *   4. une forme inconnue → `inconnu`, sans journal : l'écran relit la liste et le dit.
 * Rend `{ outcome, source, log, message, student, dossier }` ; `log` est null quand aucun journal n'est à nommer.
 */
export function admissionReplayToOutcome(d) {
  const r = d || {};
  const dossier = r.dossier_id || null;
  if (r.status === 'error' || r.status === 'not_found') {
    return { outcome: 'rejete', source: 'pont', log: r.integration_log || null,
      message: r.message || r.code || 'Refusé par le pont.', student: null, dossier };
  }
  const cascade = r.cascade || null;
  if (cascade && Object.prototype.hasOwnProperty.call(CASCADE_OUTCOME, cascade.status)) {
    return { outcome: CASCADE_OUTCOME[cascade.status], source: 'cascade', log: cascade.integration_log || null,
      message: (cascade.errors || []).filter(Boolean).join(' ; '), student: r.student || null, dossier };
  }
  return { outcome: 'inconnu', source: null, log: null, message: '', student: r.student || null, dossier };
}

/** Une ligne du guichet (forme serveur de `list_failed_integrations`) → une ligne d'écran : le dossier de l'admission
 * tient lieu de titre (le journal ne porte pas la personne), le motif et les tentatives de sous-titre. */
export function failedIntegrationToRow(r) {
  const pivots = r.pivots || {};
  const motive = String(r.motive || 'Sans motif enregistré');
  const attempts = r.attempt_count ? ' · ' + r.attempt_count + ' tentative' + (r.attempt_count > 1 ? 's' : '') : '';
  return {
    id: r.name,
    title: pivots.dossier_id || r.source_name,
    subtitle: (motive.length > 140 ? motive.slice(0, 137) + '…' : motive) + attempts,
    status: LOG_PILL[r.status] || 'brouillon',
    log_status: r.status,
    failure_kind: r.failure_kind || null,
    last_attempt: r.last_attempt || null,
    replayable: !!r.replayable,
  };
}

/**
 * Les refus du pont de l'admission — les envois que `receive_inscription` a refusés AVANT la cascade (programme,
 * niveau, année, personne inconnue, conflit), à rejouer une fois la cause corrigée au campus.
 * 🟢 `enrollment_mgmt.py:90` — `list_failed_integrations(object_type, limit)`, appelé sur le seul flux
 * `admission_inscription` ; le serveur rend `{ count, flows[], items[], note }`, l'écran lit `{ count, items[] }`.
 *
 * ⚠️ Une LECTURE gardée par le rôle qui REPREND (`PE_ROLES` : GA, SM) : la vue ne la lance que sous
 * `can('write:groups')` et garde son refus pour elle (`localDenial`) — un 403 ne remplace pas la page.
 */
export const listAdmissionRefusals = (p = {}) =>
  call(ENROLL + 'list_failed_integrations', { object_type: 'admission_inscription', limit: p.limit || 50 })
    .then((d) => {
      const items = (d && d.items) || [];
      return { count: items.length, items: items.map(failedIntegrationToRow) };
    });

/**
 * LE REJEU d'un refus du pont (S-16 ; MANDAT-20, E5).
 * 🟢 `enrollment_mgmt.py:69` — `replay_admission_inscription(integration_log)` [GA/SM], POST seulement.
 *
 * ⚠️ ACTE D'ÉCRITURE : le contenu reçu est retraité tel quel, sous l'utilisateur d'intégration du client du pont qui
 * l'avait envoyé, et le journal dit qui a rejoué. Il ne part que d'un clic confirmé, jamais d'un cycle de vie. Le
 * serveur rend la réponse du pont ; `admissionReplayToOutcome` en fait l'issue que l'écran affiche.
 */
export const replayAdmissionInscription = (p) =>
  call(ENROLL + 'replay_admission_inscription', { integration_log: p.integration_log }).then(admissionReplayToOutcome);

/* ─── Ce qui manque, nommé ───────────────────────────────────────────────── */

/**
 * 🔴 MANQUE ACCORDÉ — la LECTURE du journal d'une inscription.
 *
 * Accordé et entrant dans la vague de correction, avec sa garde. C'est la
 * démonstration du défaut le plus grave de la grappe 4 : faute de lecture,
 * l'écran affichait le rapport en REJOUANT la cascade.
 *
 * Ce qu'il faut : lire un `Integration Log` par son nom — étapes, statut, motif —
 * sans rien exécuter.
 */
export const getEnrollmentLog = (p) =>
  call(ENROLL + 'get_enrollment_log', { integration_log: p.integration_log }).then(enrollmentLogToView);
// 🟢 RF-G-01 : le MANQUE ACCORDÉ est construit — enrollment_mgmt.get_enrollment_log
// (integration_log). Garde de périmètre : seuls les journaux d'INSCRIPTION sont servis
// (417 rédigé sinon — cliqué C1).
// FORMES (C-3, MANDAT-10) : le paramètre est `integration_log` (un `log_name` partait dans le vide,
// V-LEARN-F3-14) et le journal serveur est traduit en étapes par `enrollmentLogToView`.

/*
 * S1 — MANDAT-40, lot 15 · les réinscriptions (`views/inscriptions/ReinscriptionPanel.vue`) [GA, SM]. Les actes sont idempotents.
 * La lecture : `{academic_year, previous_year, year_closed, terms, levels: {filière: [{name, level_name}]}, items: [{kind: 'leave' |
 * 'deliberation', key, student, student_name, program, program_label, last_year, current_level, academic_status_label,
 * suggested_level, level_note, blocked_reason, …}], reoriented: [{key, student, student_name, origin_label, target_label, …}]}`.
 */
const REENROLL = 'portal_app.api.academic.reenrollment.';
/** 🟢 `enrollment_mgmt.list_reenrollments(academic_year)`. */
export const listReenrollments = (p) => call(ENROLL + 'list_reenrollments', { academic_year: p.academic_year });
/** 🟢 `reenrollment.reenroll_from_leave(leave_request, academic_year, academic_term, academic_level)`. ÉCRITURE. */
export const reenrollFromLeave = (p) => call(REENROLL + 'reenroll_from_leave', p);
/** 🟢 `reenrollment.reenroll_from_deliberation(student, academic_year, academic_term, academic_level, deliberation)`. ÉCRITURE. */
export const reenrollFromDeliberation = (p) => call(REENROLL + 'reenroll_from_deliberation', p);
/** 🟢 `reenrollment.activate_reoriented_student(reorientation)`. ÉCRITURE. */
export const activateReorientedStudent = (p) => call(REENROLL + 'activate_reoriented_student', { reorientation: p.reorientation });

/**
 * Grappe 5 · planning et examens.
 *
 * ⚠️ TOUS LES NOMS SONT LUS dans `portal_app/api/academic/planning_mgmt.py` et
 * `exam_mgmt.py` — surfaces MINCES, onze et sept points whitelistés, gardes en
 * première ligne du service. Aucun nom inventé.
 *
 * Ce que la lecture a appris, et qu'aucune liste de noms n'aurait dit :
 *
 * 1. LES DEUX STATUTS SONT DEUX CHAMPS. `custom_status` porte le cycle de la
 *    séance (Planifié → Confirmé → Réalisé, ou Annulé) ; `custom_planning_status`
 *    porte sa publication (Brouillon / Publié / Modifié). « Une séance annulée
 *    reste publiée » n'est donc pas une convention d'écran : c'est la forme du
 *    modèle. L'écran doit montrer LES DEUX, jamais l'un à la place de l'autre.
 *
 * 2. LA PROVENANCE DE L'ENSEIGNANT EST DÉRIVÉE, JAMAIS STOCKÉE.
 *    `get_schedule` rend `instructor_service_source`, calculé à la lecture —
 *    « même après remplacement : toujours vraie ». L'écran n'a donc rien à
 *    déduire, et surtout rien à mémoriser.
 *
 * 3. LA PROPOSITION SE FAIT PAR TYPE D'ACTIVITÉ, À LA CRÉATION.
 *    `create_schedule` appelle `suggested_instructor_for(course, group,
 *    activity_type=custom_session_type)` quand aucun enseignant n'est fourni, et
 *    rend `instructor_source` : « choisi » si l'appelant l'a nommé,
 *    « répartition » si la ligne de service l'a proposé. Jamais une contrainte —
 *    un enseignant explicite gagne toujours.
 *
 * 4. LES CONFLITS SONT UNE VUE, PAS UNE GARDE. `check_schedule_conflicts` est
 *    « lecture pure : le point d'enforcement reste `validate_overlap` au save ».
 *    C'est exactement le contrat que la grille temporelle attendait.
 */
import { call } from './client.js';

const PLAN = 'portal_app.api.academic.planning_mgmt.';
const EXAM = 'portal_app.api.academic.exam_mgmt.';

/* ─── Séances · lecture ──────────────────────────────────────────────────── */

/**
 * Les séances d'une semaine, d'un groupe, d'un module ou d'un enseignant.
 * 🟢 `planning_mgmt.py:27` — `list_schedules(student_group, course, instructor,
 * room, program, date_from, date_to, planning_status, session_type, status,
 * limit, count_only)`.
 *
 * ⚠️ `count_only=1` rend `{count}` « sous les MÊMES gardes et le MÊME périmètre —
 * l'écran annonce le volume pendant le chargement ». Le décompte-avant-chargement
 * du châssis est donc porté par le serveur, sur ce point d'entrée même.
 *
 * ⚠️ Le scope d'un rôle par filière est FAIL-CLOSED et SILENCIEUX en liste : un
 * groupe hors périmètre rend `[]`, sans erreur. L'écran ne doit donc pas lire une
 * liste vide comme « rien cette semaine » sans dire qu'un filtre de portée
 * s'applique — c'est le vide crédible, encore.
 */
/**
 * ⚠️ FORMES (F3-FORMES) — la SIGNATURE fait foi : year/term NE PARTENT PLUS
 * (décision actée : la liste se filtre par DATES) ; `day` et `is_exam` sont
 * de l'AFFICHAGE, dérivés ici de schedule_date / custom_session_type ; la
 * provenance arrive du serveur par ligne (exposée F3-FORMES).
 */
/** Les sept types du serveur (`planning_hooks.EXAM_SESSION_TYPES`). S1 — MANDAT-40, lot 69 : le projet manquait, il se lisait en cours. */
const EXAM_SESSION_TYPES = new Set(['DS', 'CC', 'PRJ', 'EXM', 'ORAL', 'Colle', 'Soutenance']);
/** Une séance de ce type est une épreuve : préavis, convocation. */
export const estEpreuve = (type) => EXAM_SESSION_TYPES.has(type);
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Le serveur écrit « hors répartition » (`service_provenance_for_session`) ; l'écran lisait « choisi » : un enseignant
 * remplacé se lisait « aucune ligne de service ». S1 — MANDAT-40, lot 17. */
export const provenance = (r) => r && ({ ...r,
  instructor_service_source: r.instructor_service_source === 'hors répartition' ? 'choisi' : r.instructor_service_source });
export const listSchedules = async (p) => {
  const q = { ...p };
  delete q.academic_year; delete q.term;
  const rows = await call(PLAN + 'list_schedules', q);
  return (rows || []).map((r) => ({
    ...provenance(r),
    day: r.schedule_date ? DAY_KEYS[new Date(r.schedule_date + 'T00:00:00').getDay()] : r.day,
    is_exam: estEpreuve(r.custom_session_type),
  }));
};

/**
 * Une séance, avec la provenance de son enseignant.
 * 🟢 `planning_mgmt.py:44` — `get_schedule(name)`.
 *
 * Rend en plus des champs de liste : `instructor_service_source` (dérivée),
 * `instructor_service_suggested` (l'enseignant que la répartition proposait), `custom_j7_override_reason`, `program`,
 * `custom_programs[]`.
 */
export const getSchedule = (p) => call(PLAN + 'get_schedule', p).then(provenance);

/**
 * Placé, prévu, reste, par type de séance et par groupe, pour un module (S2 — MANDAT-41, lot 2 ; DEC-389).
 * 🟢 `planning_mgmt.get_module_planning_summary(course, student_group, academic_year, exclude)`.
 *
 * L'allocation est celle d'UN étudiant : elle plafonne chaque groupe. Rend `{ by_type, service: { expected_hours,
 * planned_hours }, group_plans }`. Une ligne de `by_type` : par étudiant, `allocated_hours`, `planned_hours`,
 * `remaining_hours` (du groupe demandé, sinon du groupe le plus avancé) ; pour les enseignants, `service_expected_hours`,
 * `service_planned_hours` ; `expected_groups` (le plan), `served_groups` ; `groups: [{ student_group, student_group_name,
 * group_type, placed_hours, allocated_hours, remaining_hours }]`. `group` n'est là que si `student_group` est donné : sa
 * part, plus `type_accepted` (oui, non, null quand le groupe n'a pas de type), `accepted_types` et `extra` (au-delà du
 * plan). `exclude` retire la séance qu'on modifie.
 *
 * ⚠️ Un module sans aucune allocation rend `by_type` vide : il n'a pas de plafond.
 */
export const getModulePlanningSummary = (p) =>
  call(PLAN + 'get_module_planning_summary', p);

/**
 * Les conflits d'une case horaire, avant création.
 * 🟢 `planning_mgmt.py:56` — `check_schedule_conflicts(schedule_date, from_time,
 * to_time, student_group, instructor, room, exclude)`.
 *
 * Rend `{ conflicts: { student_group[], instructor[], room[] }, has_conflicts }`.
 *
 * ⚠️ Trois axes, et ils ne se valent pas : le scope par filière s'applique à
 * l'axe GROUPE, tandis que les axes SALLE et ENSEIGNANT restent volontairement
 * cross-filière — « détecter le conflit d'une ressource PARTAGÉE est l'objet même
 * de la vue ». Un conflit d'enseignant peut donc nommer une séance d'une filière
 * que le lecteur ne voit pas : l'écran doit le dire plutôt que d'afficher une
 * ligne muette.
 *
 * ⚠️ Il faut AU MOINS un axe, sinon la fonction lève.
 */
export const checkScheduleConflicts = (p) => call(PLAN + 'check_schedule_conflicts', p);

/**
 * S-9 (MANDAT-12) — ce qu'il faut pour créer, modifier une séance ou en remplacer
 * l'enseignant. 🟢 `planning_mgmt.list_schedule_options(student_group, schedule_date,
 * from_time, to_time, exclude)` — garde GA (+SM).
 * Rend `{ student_group, slot, group_busy, rooms[{name, room_name, room_number,
 * seating_capacity, busy}], courses[{course, course_name, module_code, ue, suggested{type:
 * instructor}}], instructors[{instructor, instructor_name, instructor_type, busy}],
 * session_types[] }`. `busy` vaut null tant que le créneau n'est pas donné entier ;
 * `exclude` retire la séance éditée du calcul (C2 : elle n'occupe pas son propre créneau).
 */
export const listScheduleOptions = (p) => call(PLAN + 'list_schedule_options', p);

/**
 * La charge d'un enseignant sur une journée.
 * 🟢 `planning_mgmt.py:104` — `get_instructor_day_load(instructor, day)`.
 */
export const getInstructorDayLoad = (p) => call(PLAN + 'get_instructor_day_load', p);

/**
 * La liste de requalification des travaux pratiques.
 * 🟢 `planning_mgmt.py:98` — `list_tp_requalification_candidates(limit)`.
 *
 * ⚠️ LECTURE SEULE, et geste de RUNBOOK à la mise en service : « TP est sorti des
 * types d'épreuve — les séances TP qui étaient de VRAIES épreuves ont perdu
 * préavis et convocation ; le système présente les INDICES ». Le système ne
 * requalifie rien tout seul, et l'écran ne doit pas suggérer qu'il le ferait.
 */
export const listTpRequalificationCandidates = (p) =>
  call(PLAN + 'list_tp_requalification_candidates', p);

/* ─── Séances · écriture [GA (+SM)] ──────────────────────────────────────── */

/**
 * Créer une séance.
 * 🟢 `planning_mgmt.py:70` — `create_schedule(values, confirm_extra_group)` ; `confirm_extra_group` : le groupe est au-delà
 * du plan de groupes, et c'est voulu (DEC-389, R6).
 *
 * Rend `{ name, custom_status, custom_planning_status, instructor,
 * instructor_source }`.
 *
 * ⚠️ `instructor_source` vaut « choisi », « répartition », ou `null` quand aucune
 * ligne de service n'a proposé personne. Les trois cas se distinguent à l'écran :
 * un enseignant sans provenance n'est pas un enseignant proposé.
 */
export const createSchedule = (p) => call(PLAN + 'create_schedule', p);

/**
 * Modifier une séance.
 * 🟢 `planning_mgmt.py:76` — `update_schedule(name, values, confirm_extra_group)`.
 *
 * ⚠️ « L'édition d'une séance PUBLIÉE repasse Modifié avec trace — machine du
 * contrôleur. » Le front ne pose pas ce statut : il le LIT dans la réponse. Une
 * modification n'est donc jamais silencieuse pour les étudiants qui ont déjà vu
 * la séance.
 */
export const updateSchedule = (p) => call(PLAN + 'update_schedule', p);

/**
 * Changer le statut d'une séance — dont l'annulation.
 * 🟢 `planning_mgmt.py:82` — `set_schedule_status(name, status, reason)`.
 *
 * ⚠️ Ce point d'entrée ne touche QUE `custom_status`. Annuler ne dépublie pas :
 * c'est ici que « la séance annulée reste publiée » devient vérifiable, et non
 * une promesse d'écran.
 *
 * ⚠️ Le motif est FACULTATIF côté serveur (tracé en Comment). L'écran peut
 * l'exiger pour une annulation — mais il doit alors savoir qu'il ajoute une règle
 * d'interface, non qu'il relaie une règle serveur.
 */
export const setScheduleStatus = (p) => call(PLAN + 'set_schedule_status', p);

/**
 * Dire tenues des séances finies (S2 — MANDAT-41, lot 37). 🟢 `planning_mgmt.mark_schedules_held(schedules)`.
 * L'état est sans retour : une séance annulée, ou pas encore finie, revient avec sa raison.
 */
export const markSchedulesHeld = (p) => call(PLAN + 'mark_schedules_held', p).then(rapportDesTenues);
/** Le rapport du serveur : les refusées d'abord, chacune avec sa raison. */
export function rapportDesTenues(d) {
  const ligne = (l, status) => ({ id: l.schedule, label: l.schedule, status, detail: status === 'ok' ? 'Tenue' : '', reason: l.message || 'Refusée.' });
  return d && { total: d.total, ok: d.succeeded_count, ko: d.failed_count, retry_ids: [],
    lines: [...(d.failed || []).map((l) => ligne(l, 'ko')), ...(d.succeeded || []).map((l) => ligne(l, 'ok'))] };
}

/**
 * Affecter un enseignant à plusieurs séances.
 * 🟢 `planning_mgmt.py:88` — `assign_instructor(schedules, instructor)`.
 * Rend `{ instructor, rows }`.
 */
export const assignScheduleInstructor = (p) => call(PLAN + 'assign_instructor', p);

/**
 * PUBLIER — et la dérogation de préavis.
 * 🟢 `planning_mgmt.py:94` — `publish_schedules(schedules, override_reason)`.
 *
 * Rend un rapport de masse au contrat commun : `{ total, ok, ko, retry_ids,
 * rows }`.
 *
 * ⚠️ La garde du préavis MORD PAR SÉANCE, pas par lot : une ligne peut revenir
 * `j7_derogation_required` avec son message et `min_days`, tandis que les autres
 * sont publiées. C'est un succès partiel au sens strict — et il est courant, pas
 * exceptionnel.
 *
 * ⚠️ `retry_ids` ne contient QUE les rejouables : « une dérogation J-7 peut être
 * accordée ; un introuvable restera introuvable ». L'écran ne doit donc pas
 * offrir de tout réessayer.
 *
 * ⚠️ La dérogation exige le rôle Directeur des Études CHEZ L'APPELANT — donc
 * `derogate:planning` commande la présence du champ de motif, pas du bouton de
 * publication.
 */
/**
 * ⚠️ FORMES — le CONTRAT DE MASSE serveur, mappé pour le composant
 * (ok/ko/lines ← succeeded_count/failed_count/rows).
 *
 * C-5 (MANDAT-10) : les lignes serveur `{schedule, status, message}` ne sont pas
 * celles du composant `{id, label, status: ok|ko, detail|reason}` — sans
 * adaptation, chaque ligne s'affichait sans libellé, en « réussite ». Et
 * `retry_ids` est rendu toujours présent (liste vide au pire).
 */
const PUBLISH_OK = { published: 'Publiée.', already_published: 'Déjà publiée.' };
const PUBLISH_KO = {
  j7_derogation_required: 'Préavis non tenu — publiable par dérogation du directeur des études.',
  not_found: 'Séance introuvable.',
};
export function publishRowToLine(r) {
  const ok = r.status in PUBLISH_OK;
  return {
    id: r.schedule, label: r.schedule, status: ok ? 'ok' : 'ko',
    detail: ok ? PUBLISH_OK[r.status] : '',
    reason: ok ? '' : (r.message || PUBLISH_KO[r.status] || 'Publication refusée.'),
  };
}
export const publishSchedules = async (p) => {
  const d = await call(PLAN + 'publish_schedules', p);
  return d && { ...d, ok: d.succeeded_count, ko: d.failed_count, retry_ids: d.retry_ids || [],
    lines: (d.rows || []).map(publishRowToLine) };
};

/* ─── Examens ────────────────────────────────────────────────────────────── */

/** 🟢 `exam_mgmt.py:25` — `list_exam_schedules(program, academic_year, academic_term, …)`. */
/** ⚠️ FORMES — `term` du contexte → `academic_term` (déclaré) ; le statut de
 * publication vient de la SÉANCE LIÉE (null explicite sans lien —
 * has_linked_schedule distingue les deux faits). */
export const listExamSchedules = (p) =>
  call(EXAM + 'list_exam_schedules', {
    program: p && p.program, academic_year: p && p.academic_year,
    academic_term: p && (p.academic_term || p.term),
    course: p && p.course, date_from: p && p.date_from, date_to: p && p.date_to,
  });

/** 🟢 `exam_mgmt.py:36` — `get_exam_schedule(name)`. */
export const getExamSchedule = (p) => call(EXAM + 'get_exam_schedule', p);

/** 🟢 `exam_mgmt.py:42` — `create_exam_schedule(values)`. ÉCRITURE. MANDAT-16 (G-E7) : branchée sur
 * « Nouvelle épreuve » ; `values` part en JSON, le contrôleur dérive la filière du module. */
export const createExamSchedule = (p) => call(EXAM + 'create_exam_schedule', p);

/**
 * 🟢 MANDAT-16 (G-E7, VERDICT-MANDAT-16-PC2A) — `planning_mgmt.list_exam_options(program)` : les modules de la
 * filière, les salles, les enseignants actifs (nom et identifiant). Garde de l'acte de création (RF, EM, PM ;
 * le RF borné à ses filières) : le formulaire se montre sous `write:exams`, qui est cette garde.
 */
export const listExamOptions = (p) => call(PLAN + 'list_exam_options', { program: p && p.program });

/**
 * `exam_mgmt.update_exam_schedule(name, values, confirm_short_notice)`. ÉCRITURE. S2 — MANDAT-41 (DEC-393) : une épreuve liée
 * emmène sa séance ; `schedule` dit si elle a bougé et combien de personnes sont prévenues. À moins d'une semaine, `confirm_short_notice`.
 */
export const updateExamSchedule = (p) => call(EXAM + 'update_exam_schedule', p);
/** `exam_mgmt.check_exam_move(name, values)` — ce que le même envoi ferait, sans rien écrire : conflits, préavis, personnes prévenues. */
export const checkExamMove = (p) => call(EXAM + 'check_exam_move', p);

/**
 * Inscrire des candidats à une épreuve.
 * 🟢 `exam_mgmt.py:54` — `add_exam_students(exam_schedule, students)`. ÉCRITURE.
 *
 * ⚠️ INSCRIRE N'EST PAS CONVOQUER. Ces points d'entrée composent la liste des
 * candidats ; la convocation naît de la PUBLICATION de la séance d'examen. Un
 * écran qui dit « convoquer » sur ce bouton promet un acte qu'il ne fait pas.
 */
export const addExamStudents = (p) => call(EXAM + 'add_exam_students', p);

/** 🟢 `exam_mgmt.py:60` — `remove_exam_students(exam_schedule, students)`. ÉCRITURE. */
export const removeExamStudents = (p) => call(EXAM + 'remove_exam_students', p);

/**
 * MANDAT-33 (D-FRONT-SUCCES-MUET-01) : un second « Retirer » rend `not_listed` (le candidat n'était plus inscrit) ;
 * l'écran ne disait rien. La phrase de ce que le serveur n'a pas fait — '' quand tout a été fait.
 */
export function phraseRetraitCandidats(out, nom = (s) => s) {
  const absents = (out?.rows || []).filter((r) => r.status === 'not_listed').map((r) => nom(r.student));
  if (!absents.length) return '';
  return absents.length === 1
    ? `${absents[0]} ne figurait déjà plus parmi les candidats : rien n’a changé.`
    : `${absents.join(', ')} ne figuraient déjà plus parmi les candidats : rien n’a changé pour eux.`;
}

/**
 * Peupler la liste des candidats depuis un groupe.
 * 🟢 `exam_mgmt.py:66` — `populate_exam_students_from_group(exam_schedule,
 * student_group)`. ÉCRITURE — acte de masse, rapport ligne à ligne.
 */
/**
 * ⚠️ FORMES — le CONTRAT DE MASSE serveur, mappé pour le composant.
 * C-7 (MANDAT-10) : lignes serveur `{student, status, message}` → `{id, label, status: ok|ko, detail|reason}`.
 */
const POPULATE_OK = { added: 'Ajouté à la liste.', already_listed: 'Déjà candidat.' };
export function populateRowToLine(r) {
  const ok = r.status in POPULATE_OK;
  return {
    id: r.student, label: r.student_name || r.student, status: ok ? 'ok' : 'ko',
    detail: ok ? POPULATE_OK[r.status] : '',
    reason: ok ? '' : (r.message || (r.status === 'not_in_program'
      ? 'Aucune inscription au programme de l’épreuve.' : 'Ajout refusé.')),
  };
}
export const populateExamStudentsFromGroup = async (p) => {
  const d = await call(EXAM + 'populate_exam_students_from_group', p);
  return d && { ...d, ok: d.succeeded_count, ko: d.failed_count, retry_ids: d.retry_ids || [],
    lines: (d.rows || []).map(populateRowToLine) };
};

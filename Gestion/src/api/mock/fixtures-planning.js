/**
 * Grappe 5 · planning et examens — formes lues dans
 * `portal_app/services/academic/planning_mgmt.py`.
 *
 * ⚠️ TROIS CHOSES QUE LA LECTURE A APPRISES, et qu'aucune liste de noms n'aurait
 * dites :
 *
 * 1. LES DEUX STATUTS SONT DEUX CHAMPS INDÉPENDANTS. `custom_status` porte le
 *    cycle de la séance, `custom_planning_status` sa publication. « Une séance
 *    annulée reste publiée » n'est pas une convention d'écran : c'est la forme du
 *    modèle, et les fixtures la portent — la séance annulée d'ici est
 *    `custom_status: 'Annulé'` ET `custom_planning_status: 'Publié'`.
 *
 * 2. LA PROVENANCE EST DÉRIVÉE, JAMAIS STOCKÉE. `service_source_for_session()`
 *    la recalcule à chaque lecture, « même après remplacement : toujours vraie ».
 *    Ici aussi : elle se déduit de la table des lignes de service, pas d'un champ
 *    posé sur la séance.
 *
 * 3. UN TYPE D'ACTIVITÉ SANS ALLOCATION EST ABSENT du sommaire (`if allocated is
 *    None: continue`) — pas rendu à zéro. C'est la règle du lot 6 côté serveur :
 *    zéro heure prévue n'est pas un manque.
 */

const DAYS = [
  { key: 'mon', label: 'Lundi', dayNumber: 14, date: '2026-09-14' },
  { key: 'tue', label: 'Mardi', dayNumber: 15, date: '2026-09-15' },
  { key: 'wed', label: 'Mercredi', dayNumber: 16, date: '2026-09-16', today: true },
  { key: 'thu', label: 'Jeudi', dayNumber: 17, date: '2026-09-17' },
  { key: 'fri', label: 'Vendredi', dayNumber: 18, date: '2026-09-18' },
];

/**
 * LES LIGNES DE SERVICE VALIDÉES — la source de la proposition.
 *
 * ⚠️ Clé : module + TYPE D'ACTIVITÉ. C'est tout l'objet de l'amendement A2 du
 * lot 8 : la séance de travaux dirigés reçoit l'enseignant des travaux dirigés,
 * pas celui du cours magistral. Un seul enseignant par module aurait rendu le
 * bogue invisible dans le simulacre.
 */
const SERVICE_LINES = {
  'INF-204|CM': 'Pr. Léonard Hounkpatin',
  'INF-204|TD': 'M. Firmin Dossou',
  'RES-102|CM': 'M. Firmin Dossou',
  'RES-102|TP': 'M. Cyrille Adjovi',
  'MAT-118|CM': 'Pr. Célestine Ahouandjinou',
  'MAT-118|TD': 'Pr. Célestine Ahouandjinou',
  'MAT-121|TP': 'Pr. Célestine Ahouandjinou',
  'TRA-110|TD': 'Mme Estelle Lawson',
  'INF-207|TD': 'Pr. Bernard Soglo',
  'INF-201|PJ': 'Pr. Bernard Soglo',
};

/** `suggested_instructor_for(course, group, activity_type)`. */
export function suggestedInstructor(course, sessionType) {
  const found = SERVICE_LINES[course + '|' + sessionType];
  return found ? { instructor: found } : null;
}

/**
 * `service_source_for_session(course, group, instructor, session_type)` —
 * DÉRIVÉE. Trois issues, et elles ne se confondent pas :
 *   « répartition » — l'enseignant est celui de la ligne de service ;
 *   « choisi »      — quelqu'un d'autre a été désigné, la ligne existe ;
 *   null            — aucune ligne de service sur ce module et ce type.
 *
 * Le troisième cas n'est pas « choisi » : personne n'a été contourné. L'écran
 * doit les distinguer, sinon il accuse un planificateur d'un écart qui n'existe
 * pas.
 */
export function serviceSource(course, sessionType, instructor) {
  const expected = SERVICE_LINES[course + '|' + sessionType];
  if (!expected) return null;
  return expected === instructor ? 'répartition' : 'choisi';
}

/**
 * Les séances de la semaine.
 *
 * `custom_status` : Planifié · Confirmé · Réalisé · Annulé
 * `custom_planning_status` : Brouillon · Publié · Modifié
 */
const SESSIONS = [
  { name: 'CS-0001', day: 'mon', from_time: '08:00', to_time: '10:00',
    course: 'INF-204', course_name: 'Programmation objet', custom_session_type: 'CM',
    student_group: 'SG-L2GL-PROMO', room: 'Amphi B',
    instructor: 'Pr. Léonard Hounkpatin',
    custom_status: 'Confirmé', custom_planning_status: 'Publié' },
  { name: 'CS-0002', day: 'mon', from_time: '10:00', to_time: '12:00',
    course: 'INF-204', course_name: 'Programmation objet', custom_session_type: 'TD',
    student_group: 'SG-L2GL-A', room: 'Salle 12',
    instructor: 'M. Firmin Dossou',
    custom_status: 'Confirmé', custom_planning_status: 'Publié' },
  { name: 'CS-0003', day: 'mon', from_time: '14:00', to_time: '16:00',
    course: 'RES-102', course_name: 'Réseaux', custom_session_type: 'TP',
    student_group: 'SG-L2GL-RES', room: 'Labo 1',
    instructor: 'M. Cyrille Adjovi',
    // ⚠️ TP en BROUILLON, et sans préavis : les travaux pratiques sont sortis des
    // types d'épreuve, ils se publient comme un cours.
    custom_status: 'Planifié', custom_planning_status: 'Brouillon' },
  { name: 'CS-0004', day: 'tue', from_time: '08:00', to_time: '10:00',
    course: 'MAT-118', course_name: 'Probabilités', custom_session_type: 'CM',
    student_group: 'SG-L2GL-PROMO', room: 'Salle 7',
    instructor: 'Pr. Célestine Ahouandjinou',
    custom_status: 'Confirmé', custom_planning_status: 'Publié' },
  { name: 'CS-0005', day: 'tue', from_time: '14:00', to_time: '16:00',
    course: 'RES-102', course_name: 'Réseaux', custom_session_type: 'TP',
    student_group: 'SG-L2GL-RES', room: 'Labo 1',
    // ⚠️ Enseignante CHOISIE : la ligne de service nomme M. Adjovi. La provenance
    // est dérivée, donc ce cas se voit sans qu'aucun champ ne le déclare.
    instructor: 'Mme Estelle Lawson',
    custom_status: 'Confirmé', custom_planning_status: 'Publié' },
  { name: 'CS-0006', day: 'wed', from_time: '14:00', to_time: '16:00',
    course: 'TRA-110', course_name: 'Expression professionnelle', custom_session_type: 'TD',
    student_group: 'SG-L2GL-A', room: 'Salle 4',
    instructor: 'Mme Estelle Lawson',
    // ⚠️ MODIFIÉE après publication : les étudiants avaient déjà vu la séance.
    custom_status: 'Planifié', custom_planning_status: 'Modifié' },
  { name: 'CS-0007', day: 'thu', from_time: '08:00', to_time: '10:00',
    course: 'MAT-118', course_name: 'Probabilités', custom_session_type: 'Examen',
    student_group: 'SG-L2GL-PROMO', room: 'Amphi A',
    instructor: 'Pr. Célestine Ahouandjinou',
    custom_status: 'Confirmé', custom_planning_status: 'Publié',
    is_exam: true, exam_type: 'Écrit' },
  { name: 'CS-0008', day: 'thu', from_time: '16:00', to_time: '18:00',
    course: 'INF-207', course_name: 'Bases de données', custom_session_type: 'TD',
    student_group: 'SG-L2GL-A', room: 'Salle 4',
    instructor: 'Pr. Bernard Soglo',
    custom_status: 'Planifié', custom_planning_status: 'Brouillon' },
  { name: 'CS-0009', day: 'fri', from_time: '10:00', to_time: '12:00',
    course: 'MAT-121', course_name: 'Algèbre linéaire', custom_session_type: 'TP',
    student_group: 'SG-L2GL-RES', room: 'Labo 2',
    instructor: 'Pr. Célestine Ahouandjinou',
    custom_status: 'Réalisé', custom_planning_status: 'Publié' },
  { name: 'CS-0010', day: 'fri', from_time: '14:00', to_time: '16:00',
    course: 'INF-201', course_name: 'Projet intégrateur', custom_session_type: 'PJ',
    student_group: 'SG-L2GL-PROMO', room: 'Labo 2',
    instructor: 'Pr. Bernard Soglo',
    // ⚠️ ANNULÉE ET TOUJOURS PUBLIÉE — les deux champs le disent ensemble. C'est
    // le cas qui prouve que l'écran lit bien deux statuts et non un seul.
    custom_status: 'Annulé', custom_planning_status: 'Publié' },
  { name: 'CS-0011', day: 'wed', from_time: '08:00', to_time: '10:00',
    course: 'INF-204', course_name: 'Programmation objet', custom_session_type: 'CM',
    student_group: 'SG-L2GL-B', room: 'Amphi B',
    // ⚠️ AUCUNE ligne de service pour ce couple hors du groupe A : provenance
    // nulle, et ce n'est pas un contournement.
    instructor: 'M. Kossi Bio',
    custom_status: 'Planifié', custom_planning_status: 'Brouillon' },
  // ⚠️ UNE ÉPREUVE EN BROUILLON, à trois jours. Sans elle, la branche du préavis
  // ne s'ouvre JAMAIS : toutes les séances à publier étaient des cours et des TP,
  // la publication passait entièrement, et l'écran de succès partiel n'avait rien
  // à montrer. Le jeu d'essai doit produire le cas, pas seulement le permettre —
  // troisième fois que cette leçon mord, après le groupe au-delà de sa capacité.
  { name: 'CS-0012', day: 'wed', from_time: '10:00', to_time: '12:00',
    course: 'RES-102', course_name: 'Réseaux', custom_session_type: 'Examen',
    student_group: 'SG-L2GL-PROMO', room: 'Amphi A',
    instructor: 'M. Firmin Dossou',
    custom_status: 'Planifié', custom_planning_status: 'Brouillon',
    is_exam: true, exam_type: 'Pratique' },
];

// F3-FORMES : la fixture émet la FORME SERVEUR — schedule_date (jamais
// `day`, une clé d'affichage que l'adaptateur dérive) et la provenance par
// ligne (le serveur la rend désormais en liste).
const enrich = (s) => {
  const { day, is_exam, exam_type, ...serverShape } = s;
  return {
    ...serverShape,
    schedule_date: (DAYS.find((d) => d.key === s.day) || {}).date,
    instructor_service_source: serviceSource(s.course, s.custom_session_type, s.instructor),
  };
};

export function schedules(params = {}) {
  if (params.__empty) return [];
  let rows = SESSIONS;
  if (params.student_group) rows = rows.filter((s) => s.student_group === params.student_group);
  if (params.course) rows = rows.filter((s) => s.course === params.course);
  if (params.instructor) rows = rows.filter((s) => s.instructor === params.instructor);
  if (params.planning_status) rows = rows.filter((s) => s.custom_planning_status === params.planning_status);
  if (params.session_type) rows = rows.filter((s) => s.custom_session_type === params.session_type);
  if (params.status) rows = rows.filter((s) => s.custom_status === params.status);
  if (params.date_from) rows = rows.filter((s) => (s.schedule_date || DATE_OF_DAY[s.day]) >= params.date_from);
  if (params.date_to) rows = rows.filter((s) => (s.schedule_date || DATE_OF_DAY[s.day]) <= params.date_to);
  // Le décompte-avant-chargement, sous le MÊME périmètre — pas un second contrat.
  if (Number(params.count_only)) return { count: rows.length };
  return rows.map(enrich);
}

export function schedule(params = {}) {
  if (params.__empty) return null;
  const s = SESSIONS.find((x) => x.name === params.name);
  if (!s) {
    throw Object.assign(new Error('Séance introuvable : ' + params.name + '.'),
      { code: 'NOT_FOUND', status: 404 });
  }
  // MANDAT-12 (M2) : le motif d'une dérogation J-7 reste lisible ; et l'écran LIT si publier
  // maintenant exige la dérogation (le serveur l'établit, le front ne compte pas les jours).
  const j7Late = !!s.is_exam && ['mon', 'tue', 'wed'].includes(s.day);
  return {
    ...enrich(s), instructor_service_suggested: SERVICE_LINES[s.course + '|' + s.custom_session_type] || null, program: 'L2 Génie logiciel', custom_j7_override_reason: null,
    j7_derogations: J7_DEROGATIONS[s.name] || [],
    cancellation: s.custom_status === 'Annulé' ? { at: '2026-09-11 09:20:00', by_label: 'Félicité Ahoyo', reason: 'Salle indisponible : travaux de l’amphi.' } : null,   // S2 — MANDAT-41, lot 35
    j7_publication: s.custom_planning_status === 'Publié' ? null : { needs_derogation: j7Late, min_days: 7 },
  };
}

const J7_DEROGATIONS = {
  'CS-0007': [{ at: '2026-09-11 10:14:02', by: 'f.ahoyo@lanem.bj', by_label: 'Félicité Ahoyo', days_ahead: 6,
    reason: 'Report imposé : l’amphi A était réquisitionné la semaine prévue ; épreuve maintenue au jeudi 17.' }],
};

/** S-9 (MANDAT-12) — le simulacre de `list_schedule_options`. */
const ROOMS = [
  { name: 'Amphi A', room_name: 'Amphi A', room_number: 'A-001', seating_capacity: '220' },
  { name: 'Amphi B', room_name: 'Amphi B', room_number: 'B-001', seating_capacity: '160' },
  { name: 'Salle 4', room_name: 'Salle 4', room_number: 'C-104', seating_capacity: '40' },
  { name: 'Salle 7', room_name: 'Salle 7', room_number: 'C-107', seating_capacity: '40' },
  { name: 'Salle 12', room_name: 'Salle 12', room_number: 'C-212', seating_capacity: '36' },
  { name: 'Labo 1', room_name: 'Labo 1', room_number: 'L-001', seating_capacity: '24' },
];
const OPTION_INSTRUCTORS = [
  ['Pr. Léonard Hounkpatin', 'Permanent'], ['M. Firmin Dossou', 'Vacataire'], ['M. Cyrille Adjovi', 'Permanent'],
  ['Pr. Célestine Ahouandjinou', 'Permanent'], ['Mme Estelle Lawson', 'Vacataire'], ['Pr. Bernard Soglo', 'Permanent'],
];
const DATE_OF_DAY = { mon: '2026-09-14', tue: '2026-09-15', wed: '2026-09-16', thu: '2026-09-17', fri: '2026-09-18' };
/**
 * L'occupation est calculée sur les séances du simulacre, comme au serveur (même jour, non annulée,
 * intervalles qui se recouvrent) ; `exclude` retire la séance éditée (C2).
 */
function busyOn(field, params) {
  return new Set(SESSIONS.filter((s) => s.name !== params.exclude
    && DATE_OF_DAY[s.day] === params.schedule_date && s.custom_status !== 'Annulé'
    && s.from_time < params.to_time.slice(0, 5) && s.to_time > params.from_time.slice(0, 5))
    .map((s) => s[field]));
}
export function scheduleOptions(params = {}) {
  const slot = params.schedule_date && params.from_time && params.to_time;
  const busyRooms = slot ? busyOn('room', params) : null;
  const busyInstr = slot ? busyOn('instructor', params) : null;
  return {
    student_group: params.student_group,
    slot: slot ? { schedule_date: params.schedule_date, from_time: params.from_time, to_time: params.to_time } : null,
    group_busy: slot ? busyOn('student_group', params).has(params.student_group) : null,
    rooms: ROOMS.map((r) => ({ ...r, busy: busyRooms ? busyRooms.has(r.name) : null })),
    courses: [
      { course: 'INF-204', course_name: 'Programmation objet', module_code: 'INF-204', ue: 'UE-INF2',
        suggested: { CM: 'Pr. Léonard Hounkpatin', TD: 'M. Firmin Dossou', TP: null } },
      { course: 'RES-102', course_name: 'Réseaux', module_code: 'RES-102', ue: 'UE-RES1',
        suggested: { CM: 'M. Firmin Dossou', TD: null, TP: 'M. Cyrille Adjovi' } },
      { course: 'MAT-118', course_name: 'Probabilités', module_code: 'MAT-118', ue: 'UE-MAT2',
        suggested: { CM: 'Pr. Célestine Ahouandjinou', TD: 'Pr. Célestine Ahouandjinou', TP: null } },
    ],
    instructors: OPTION_INSTRUCTORS.map(([n, t]) => ({ instructor: n, instructor_name: n, instructor_type: t,
      busy: busyInstr ? busyInstr.has(n) : null })),
    session_types: ['CM', 'TD', 'TP', 'PJ', 'EXM', 'DS', 'CC'],
  };
}

/**
 * MANDAT-16 (G-E7, VERDICT-MANDAT-16-PC2A B3) — le simulacre de `list_exam_options(program)` : les modules de la
 * filière (code, nom), les salles (nom seul), les enseignants actifs (nom et identifiant seuls — ni type, ni
 * occupation : la maquette écrivait « (vacataire) », la borne B3 l'exclut).
 */
export function examOptions(params = {}) {
  return {
    program: params.program,
    courses: [
      { course: 'INF-204', course_name: 'Programmation objet', module_code: 'INF-204' },
      { course: 'RES-102', course_name: 'Réseaux', module_code: 'RES-102' },
      { course: 'MAT-118', course_name: 'Probabilités', module_code: 'MAT-118' },
    ],
    rooms: ROOMS.map((r) => ({ room: r.name, room_name: r.room_name })),
    instructors: OPTION_INSTRUCTORS.map(([n]) => ({ instructor: n, instructor_name: n })),
  };
}

/** La semaine, pour la grille temporelle. Les jours viennent d'ici, pas de l'écran. */
export function planningWeek(params = {}) {
  return {
    days: DAYS,
    hours: { from: 8, to: 18, step: 0.5 },
    items: schedules(params),
  };
}

/**
 * `get_module_planning_summary(course, student_group, academic_year, exclude)` — placé, prévu, reste, par type et par groupe.
 *
 * ⚠️ Les heures placées sont SOMMÉES sur les séances, jamais déclarées ; l'allocation plafonne chaque groupe (DEC-389).
 */
const TYPES_DE_GROUPE = { CM: ['Promotion', 'Section', 'Cohorte'], TD: ['TD'], TP: ['TP'] };
const GROUPES_PREVUS = { CM: 1, TD: 3, TP: 6 };
const typeDuGroupe = (g) => (/PROMO/.test(g) ? 'Promotion' : /RES|TP/.test(g) ? 'TP' : 'TD');
const ALLOCATIONS = {
  'INF-204': { CM: 24, TD: 36, TP: 24 },
  'RES-102': { CM: 20, TP: 32 },
  'MAT-118': { CM: 24, TD: 36 },
  'INF-207': { CM: 24, TD: 24 },
};

export function modulePlanningSummary(params = {}) {
  const course = params.course || 'INF-204';
  const alloc = ALLOCATIONS[course] || {};
  if (params.__empty) return { course, by_type: [], service: { expected_hours: 0, planned_hours: 0 }, group_plans: [] };
  const by_type = Object.entries(alloc).map(([type, allocated_hours]) => {
    const seances = SESSIONS.filter((s) => s.course === course && s.custom_session_type === type && s.custom_status !== 'Annulé' && s.name !== params.exclude);
    const part = (g) => {
      const placed_hours = seances.filter((s) => s.student_group === g).reduce((n, s) => n + hoursOf(s), 0);
      return { student_group: g, student_group_name: g, group_type: typeDuGroupe(g), allocated_hours, placed_hours, remaining_hours: Math.max(0, allocated_hours - placed_hours) };
    };
    const servis = [...new Set(seances.map((s) => s.student_group))];
    const expected_groups = GROUPES_PREVUS[type];
    const g = params.student_group;
    const planned_hours = g ? part(g).placed_hours : Math.max(0, ...servis.map((x) => part(x).placed_hours));
    return { session_type: type, allocated_hours, planned_hours, remaining_hours: allocated_hours - planned_hours, expected_groups, served_groups: servis.length,
      service_expected_hours: allocated_hours * Math.max(expected_groups, servis.length), service_planned_hours: seances.reduce((n, s) => n + hoursOf(s), 0), groups: servis.map(part),
      ...(g ? { group: { ...part(g), accepted_types: TYPES_DE_GROUPE[type], type_accepted: TYPES_DE_GROUPE[type].includes(typeDuGroupe(g)),
        extra: !servis.includes(g) && servis.length >= expected_groups } } : {}) };
  });
  return {
    course,
    course_name: (SESSIONS.find((s) => s.course === course) || {}).course_name || course,
    heures_totales: Object.values(alloc).reduce((a, b) => a + b, 0),
    by_type,
    service: { expected_hours: by_type.reduce((n, l) => n + l.service_expected_hours, 0), planned_hours: by_type.reduce((n, l) => n + l.service_planned_hours, 0) },
    group_plans: [],
  };
}

function hoursOf(s) {
  const [h1, m1] = s.from_time.split(':').map(Number);
  const [h2, m2] = s.to_time.split(':').map(Number);
  return (h2 * 60 + m2 - h1 * 60 - m1) / 60;
}

/**
 * `check_schedule_conflicts(...)` — LECTURE PURE, trois axes.
 *
 * ⚠️ Les axes SALLE et ENSEIGNANT sont volontairement cross-filière : « détecter
 * le conflit d'une ressource PARTAGÉE est l'objet même de la vue ». Une ligne
 * peut donc nommer une séance d'une filière que le lecteur ne voit pas.
 */
export function scheduleConflicts(params = {}) {
  const date = params.schedule_date || '2026-09-16';
  const from = params.from_time || '10:00';
  const to = params.to_time || '12:00';
  const overlaps = (s) => s.name !== params.exclude && s.schedule_date === date && s.custom_status !== 'Annulé'
    && s.from_time < to && s.to_time > from;
  const rows = SESSIONS.map(enrich).filter(overlaps);
  const conflicts = {};
  if (params.student_group) {
    conflicts.student_group = rows.filter((s) => s.student_group === params.student_group);
  }
  if (params.instructor) {
    conflicts.instructor = rows.filter((s) => s.instructor === params.instructor)
      .map((s) => ({ ...s, cross_program: s.student_group === 'SG-L2GL-B' }));
  }
  if (params.room) conflicts.room = rows.filter((s) => s.room === params.room);
  return {
    schedule_date: date, from_time: from, to_time: to,
    conflicts,
    has_conflicts: Object.values(conflicts).some((v) => v && v.length),
    holiday: date === '2026-11-01' ? 'Toussaint' : null,
  };
}

/**
 * `publish_schedules(schedules, override_reason)` — rapport de masse.
 *
 * ⚠️ LA GARDE DU PRÉAVIS MORD PAR SÉANCE, pas par lot : une ligne revient
 * `j7_derogation_required` tandis que les autres sont publiées. Succès partiel au
 * sens strict, et courant.
 *
 * ⚠️ `retry_ids` ne contient QUE les rejouables — « une dérogation peut être
 * accordée ; un introuvable restera introuvable ».
 */
export function publishReport(params = {}) {
  const names = params.schedules
    || SESSIONS.filter((s) => s.custom_planning_status === 'Brouillon').map((s) => s.name);
  const rows = names.map((name) => {
    const s = SESSIONS.find((x) => x.name === name);
    if (!s) return { schedule: name, status: 'not_found', message: 'Séance introuvable.' };
    if (s.custom_planning_status === 'Publié') return { schedule: name, status: 'already_published' };
    // Seule une ÉPREUVE tombe sous le préavis. Un TP n'y tombe plus.
    if (s.is_exam && !params.override_reason) {
      return {
        schedule: name, status: 'j7_derogation_required', min_days: 7,
        message: 'Une épreuve se publie au moins sept jours avant sa tenue. '
          + 'La dérogation exige un motif et le rôle Directeur des Études.',
      };
    }
    return { schedule: name, status: 'published', custom_portal_published: 1 };
  });
  const OK = new Set(['published', 'already_published']);
  const retryable = new Set(['j7_derogation_required']);
  // F3-FORMES : LE CONTRAT DE MASSE serveur (make_batch_report + rows compat).
  const succeeded = rows.filter((r) => OK.has(r.status));
  const failed = rows.filter((r) => !OK.has(r.status));
  return {
    total: rows.length,
    succeeded_count: succeeded.length,
    failed_count: failed.length,
    succeeded, failed,
    retry_ids: rows.filter((r) => retryable.has(r.status)).map((r) => r.schedule),
    rows,
  };
}

/** `get_instructor_day_load(instructor, day)`. */
export function instructorDayLoad(params = {}) {
  const rows = SESSIONS.map(enrich)
    .filter((s) => s.instructor === params.instructor && s.custom_status !== 'Annulé' && (!params.day || s.schedule_date === params.day));
  return {
    instructor: params.instructor,
    day: params.day || '2026-09-16',
    hours: rows.reduce((a, s) => a + hoursOf(s), 0),
    sessions: rows,
  };
}

/**
 * `list_tp_requalification_candidates(limit)` — LECTURE SEULE, geste de runbook.
 *
 * « TP est sorti des types d'épreuve — les séances TP qui étaient de VRAIES
 * épreuves ont perdu préavis et convocation : le système présente les INDICES. »
 * Le système ne requalifie rien seul.
 */
export function tpRequalification(params = {}) {
  const tp = SESSIONS.filter((s) => s.custom_session_type === 'TP').map((s, i) => ({ ...enrich(s),
    linked_exam_schedule: i ? null : 'EX-0043', custom_portal_published: s.custom_planning_status === 'Publié' ? 1 : 0 }))
    .map((s) => ({ ...s, hint_likely_exam: !!(s.linked_exam_schedule || s.custom_portal_published) }));
  const sans = [{ name: 'EX-0031', course: 'RES-102', program: 'L2 Génie logiciel', exam_type: 'DS', schedule_date: '2026-04-02' }];
  return { items: tp, // lu par scripts/audit.mjs
    note: 'LECTURE SEULE', tp_sessions: params.__empty ? [] : tp, tp_sessions_count: tp.length,
    exams_without_modality: params.__empty ? [] : sans, exams_without_modality_count: sans.length };
}

/** `list_exam_schedules(...)` — inscrire n'est pas convoquer. */
export function examSchedules(params = {}) {
  if (params.__empty) return [];
  return [
    { name: 'EX-0044', course: 'MAT-118', course_name: 'Probabilités',
      schedule_date: '2026-09-17', from_time: '08:00', to_time: '10:00',
      room: 'Amphi A', exam_type: 'Écrit', student_count: 44,
      custom_planning_status: 'Publié', custom_status: 'Confirmé' },
    // MANDAT-12 (C5) : l'épreuve de la grille (CS-0012, mercredi 16) figure aussi ici.
    { name: 'EX-0046', course: 'RES-102', course_name: 'Réseaux',
      schedule_date: '2026-09-16', from_time: '10:00', to_time: '12:00',
      room: 'Amphi A', exam_type: 'Pratique', student_count: 44,
      custom_planning_status: 'Brouillon', custom_status: 'Planifié' },
    { name: 'EX-0045', course: 'INF-204', course_name: 'Programmation objet',
      schedule_date: '2026-09-24', from_time: '08:00', to_time: '10:00',
      room: 'Amphi B', exam_type: 'Écrit', student_count: 0,
      // ⚠️ Zéro candidat ET en brouillon : la liste se compose avant publication,
      // et c'est la publication qui convoque.
      custom_planning_status: 'Brouillon', custom_status: 'Planifié' },
  ];
}

/**
 * S1 — MANDAT-39 : le simulacre du socle, aux formes de `portal_app.api.academic.socle`. Il garde ses lignes en mémoire
 * le temps de la page : une création se relit dans la liste. Noms fictifs.
 */
const refus = (message) => { throw Object.assign(new Error(message), { code: 'SERVER_ERROR', status: 417 }); };
const liste = (p, items, reste = {}) => (p.__empty ? { count: 0, items: [], ...reste } : { count: items.length, items: items.map((x) => ({ ...x })), ...reste });
let suite = 100;

const SALLES = [
  { name: 'HTL-ROOM-2026-00001', room_name: 'Amphi A', room_number: 'A-001', seating_capacity: 240, site: '11' },
  { name: 'HTL-ROOM-2026-00002', room_name: 'Laboratoire réseaux', room_number: 'B-102', seating_capacity: 32, site: '11' },
  { name: 'HTL-ROOM-2026-00003', room_name: 'Salle 204', room_number: null, seating_capacity: 48, site: null },
];
const SITES = [{ name: '11', site: 'Site 1' }, { name: '12', site: 'Site 2' }];
const salle = (s) => ({ ...s, site_name: (SITES.find((x) => x.name === s.site) || {}).site || null });
export const listRooms = (p) => liste(p, SALLES.map(salle), { sites: SITES });
export function createRoom(p) {
  if (SALLES.some((s) => s.room_name.toLowerCase() === String(p.room_name).toLowerCase())) refus('Une salle porte déjà le nom « ' + p.room_name + ' ».');
  const s = { name: 'HTL-ROOM-2026-' + String(suite++).padStart(5, '0'), room_name: p.room_name, room_number: p.room_number || null, seating_capacity: Number(p.seating_capacity), site: p.site || null };
  SALLES.push(s);
  return salle(s);
}
export function updateRoom(p) {
  const s = SALLES.find((x) => x.name === p.name) || refus('Salle introuvable : ' + p.name + '.');
  return salle(Object.assign(s, p.values));
}

const ETABLISSEMENT = 'Universite LaNEM';
const dep = (department_name, reste = {}) => ({ name: department_name + ' - ULN', department_name, company: ETABLISSEMENT, parent_department: null, parent_name: null, is_group: 0, disabled: 0, ...reste });
const DEPARTEMENTS = [
  dep('Sciences et technologies', { is_group: 1 }),
  dep('Informatique', { parent_department: 'Sciences et technologies - ULN', parent_name: 'Sciences et technologies' }),
  dep('Langues', { disabled: 1 }),
];
const parentDe = (d) => ({ ...d, parent_name: (DEPARTEMENTS.find((x) => x.name === d.parent_department) || {}).department_name || null });
export const listDepartments = (p) => liste(p, DEPARTEMENTS.map(parentDe), { company: ETABLISSEMENT });
export function createDepartment(p) {
  if (DEPARTEMENTS.some((d) => d.department_name === p.department_name)) refus('Un département porte déjà le nom « ' + p.department_name + ' ».');
  const d = dep(p.department_name, { parent_department: p.parent_department || null, is_group: p.is_group });
  DEPARTEMENTS.push(d);
  return parentDe(d);
}
export function updateDepartment(p) {
  const d = DEPARTEMENTS.find((x) => x.name === p.name) || refus('Département introuvable : ' + p.name + '.');
  return parentDe(Object.assign(d, p.values));
}

const PROFILS = [
  { profile: 'Scolarité', opens: ['Scolarité : inscriptions, notes, jurys, présences.'], by_program: false, warnings: [], warnings_with_program: [] },
  { profile: 'Formation', opens: ['Formation : maquettes de ses filières.'], by_program: true,
    warnings: [{ code: 'W-PORTEE-NULLE', message: 'PORTÉE NULLE : cette personne ne verra RIEN tant qu’aucune filière ne lui est liée.' }], warnings_with_program: [] },
  { profile: 'Direction des Études', opens: ['Direction des Études : validation des maquettes.'], by_program: false, warnings: [], warnings_with_program: [] },
];
const FILIERES = [{ name: 'Bachelor Administration', program_name: 'Bachelor Administration' }, { name: 'Bachelor Informatique', program_name: 'Bachelor Informatique' }];
const compte = (first_name, last_name, user, profile, reste = {}) => ({ user, full_name: first_name + ' ' + last_name, first_name, last_name, enabled: 1, profile, programs: [], needs_program: false, ever_connected: true, ...reste });
const COMPTES = [
  compte('Adjoa', 'Exemple', 'adjoa.exemple@example.com', 'Scolarité'),
  compte('Koffi', 'Modèle', 'koffi.modele@example.com', 'Formation', { programs: ['Bachelor Informatique'], ever_connected: false }),
  compte('Mawuli', 'Fictif', 'mawuli.fictif@example.com', null, { enabled: 0 }),
];
const leCompte = (user) => COMPTES.find((c) => c.user === user) || refus('Compte du personnel introuvable : ' + user + '.');
function poser(c, p) {
  const profil = PROFILS.find((x) => x.profile === p.profile) || refus('Profil inconnu : ' + p.profile + '.');
  return Object.assign(c, { profile: p.profile, programs: [...(p.programs || [])], needs_program: profil.by_program && !(p.programs || []).length });
}
export const listStaffAccounts = (p) => liste(p, COMPTES);
export const getStaffOptions = () => ({ profiles: PROFILS, programs: FILIERES });
export function createStaffAccount(p) {
  if (COMPTES.some((c) => c.user === p.email.toLowerCase())) refus('Un compte existe déjà pour l’adresse ' + p.email + '.');
  const c = poser(compte(p.first_name, p.last_name, p.email.toLowerCase(), null, { ever_connected: false }), p);
  COMPTES.push(c);
  return { ...c, invited: true };
}
export const applyStaffProfile = (p) => ({ ...poser(leCompte(p.user), p) });
export const resendInvitation = (p) => ({ ...leCompte(p.user), invited: true });
export const setStaffAccountEnabled = (p) => ({ ...Object.assign(leCompte(p.user), { enabled: p.enabled }) });

const ens = (first_name, last_name, email, instructor_type, department, reste = {}) => ({
  name: first_name + ' ' + last_name, instructor_name: first_name + ' ' + last_name, first_name, last_name, gender: 'Autre', email,
  date_of_birth: '1980-01-15', date_of_joining: '2024-09-01', instructor_type, department, is_active: 1, person: 'PERS-0000' + suite,
  employee: 'HR-EMP-' + suite++, user: email, account_enabled: 1, account_kept: false, ever_connected: true, complete: true,
  pin_status: null, pin_label: 'non posé', ...reste });
const ENSEIGNANTS = [
  ens('Sena', 'Exemple', 'sena.exemple@example.com', 'Permanent', 'Informatique - ULN', { pin_status: 'Active', pin_label: 'actif' }),
  ens('Yao', 'Modèle', 'yao.modele@example.com', 'Vacataire', null, { ever_connected: false }),
  ens('Efua', 'Fictive', 'efua.fictive@example.com', 'Permanent', 'Langues - ULN', { is_active: 0, account_enabled: 0 }),
];
const nomDuDepartement = (e) => ({ ...e, department_name: (DEPARTEMENTS.find((d) => d.name === e.department) || {}).department_name || null });
const lEnseignant = (name) => ENSEIGNANTS.find((e) => e.name === name) || refus('Enseignant introuvable : ' + name + '.');
export const listTeachers = (p) => liste(p, ENSEIGNANTS.map(nomDuDepartement), {
  types: ['Permanent', 'Vacataire'], genders: ['Féminin', 'Masculin', 'Autre'],
  departments: DEPARTEMENTS.filter((d) => !d.disabled).map(({ name, department_name }) => ({ name, department_name })) });
export function createTeacher(p) {
  if (ENSEIGNANTS.some((e) => e.email === p.email.toLowerCase())) refus('L’adresse ' + p.email + ' est déjà celle d’une personne ou d’un compte.');
  const e = ens(p.first_name, p.last_name, p.email.toLowerCase(), p.instructor_type, p.department || null, {
    gender: p.gender, date_of_birth: p.date_of_birth, date_of_joining: p.date_of_joining, ever_connected: false });
  ENSEIGNANTS.push(e);
  return { ...nomDuDepartement(e), invited: true };
}
const CONNUES = [
  { person: null, user: 'afi.responsable@example.com', email: 'afi.responsable@example.com', full_name: 'Afi Responsable', date_of_birth: null,
    situation: 'Personnel : Directeur des Études', missing: ['gender', 'date_of_birth', 'date_of_joining'], refusal: null },
  { person: 'PERS-00077', user: null, email: 'kodjo.diplome@example.com', full_name: 'Kodjo Diplômé', date_of_birth: '1998-04-12',
    situation: 'Ancien étudiant', missing: ['date_of_joining'], refusal: null },
  { person: 'PERS-00078', user: 'ama.etudiante@example.com', email: 'ama.etudiante@example.com', full_name: 'Ama Étudiante', date_of_birth: '2005-09-30',
    situation: 'Étudiant', missing: ['gender', 'date_of_joining'], refusal: 'Étudiant en cours de scolarité : un même compte n’est pas étudiant et enseignant à la fois.' },
];
const dejaEnseignant = (c) => (ENSEIGNANTS.some((e) => e.email === c.email) ? { ...c, situation: 'Enseignant', refusal: 'Déjà enseignant : « ' + c.full_name + ' ».' } : { ...c });
export function searchAttachablePeople(p) {
  const q = String(p.query || '').trim().toLowerCase();
  if (q.length < 3) refus('Trois caractères au moins.');
  return { items: CONNUES.filter((c) => [c.full_name, c.email, c.person].some((x) => String(x || '').toLowerCase().includes(q))).map(dejaEnseignant), truncated: false };
}
export function attachTeacher(p) {
  const c = dejaEnseignant(CONNUES.find((x) => (p.person ? x.person === p.person : x.user === p.user)) || refus('Personne introuvable.'));
  if (c.refusal) refus(c.refusal);
  const [prenom, nom] = c.full_name.split(' ');
  const e = ens(prenom, nom, c.email, p.instructor_type, p.department || null, {
    gender: p.gender || 'Autre', date_of_birth: p.date_of_birth || c.date_of_birth, date_of_joining: p.date_of_joining, ever_connected: !!c.user, account_kept: !!c.user, ...(c.person ? { person: c.person } : {}) });
  ENSEIGNANTS.push(e);
  return { ...nomDuDepartement(e), ...(c.user ? {} : { invited: true }) };
}
export function updateTeacher(p) {
  const e = Object.assign(lEnseignant(p.name), p.values);
  e.instructor_name = e.first_name + ' ' + e.last_name;
  return nomDuDepartement(e);
}
export const setTeacherActive = (p) => ({ ...nomDuDepartement(Object.assign(lEnseignant(p.name), { is_active: p.active }, lEnseignant(p.name).account_kept ? {} : { account_enabled: p.active })), upcoming_sessions: p.active ? 0 : 2 });
export const resendTeacherInvitation = (p) => ({ ...nomDuDepartement(lEnseignant(p.name)), invited: true });
// `teacher_pin.reset_pin` : le PIN ne vaut plus, l'enseignant en choisit un autre.
export function resetTeacherPin(p) {
  const e = lEnseignant(p.teacher);
  if (e.pin_status === 'Disabled') refus('Ce PIN est désactivé, et une réinitialisation ne le rallume pas.');
  Object.assign(e, { pin_status: 'Reset Required', pin_label: 'à redéfinir' });
  return { status: 'reset_required', teacher: e.name };
}

let ecole = { name: ETABLISSEMENT, company_name: ETABLISSEMENT, abbr: 'ULN', country: 'Benin', default_currency: 'XOF', phone_no: '+229 01 00 00 00 00',
  email: 'contact@example.com', website: null, tax_id: null, registration_details: null, date_of_establishment: null };
export const getSchool = (p) => (p.__empty ? { school: null, can_create: true, several: false } : { school: { ...ecole }, can_create: false, several: false });
export const updateSchool = (p) => { ecole = { ...ecole, ...p.values }; return { ...ecole }; };
export const createSchool = (p) => { ecole = { ...ecole, name: p.company_name, company_name: p.company_name, abbr: p.abbr.toUpperCase() }; return { ...ecole }; };

// Les séances de présence : datées du jour, pour que l'écran s'ouvre sur quelque chose. Un remplacement se relit.
const dansJours = (n) => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + n)).toISOString().slice(0, 10); };
const seance = (n, jour, start, end, course_name, instructor, status, reste = {}) => ({
  name: 'SEA-000' + n, session_id: 'SEA-000' + n, course: 'MOD-0' + n, course_name, course_schedule: null, student_group: 'L1 Informatique A',
  session_date: dansJours(jour), start, end, room: 'B-204', status, instructor, replacement: null, replacement_reason: null, replacement_by: null, replacement_at: null, ...reste });
const SEANCES = [
  seance(1, 0, '08:00', '10:00', 'Algorithmique', 'Sena Exemple', 'Open'),
  seance(2, 1, '10:00', '12:00', 'Bases de données', 'Yao Modèle', 'Planned'),
  seance(3, 1, '10:30', '12:30', 'Anglais', 'Sena Exemple', 'Planned', { student_group: 'L1 Informatique B' }),
  seance(4, 0, '13:00', '15:00', 'Réseaux', 'Yao Modèle', 'Closed'),
];
const seanceLue = (s) => ({ ...s, instructor_name: s.instructor, replacement_name: s.replacement, replaceable: ['Planned', 'Open'].includes(s.status) });
const laSeance = (name) => SEANCES.find((s) => s.name === name) || refus('Séance de présence introuvable.');
export function listAttendanceSessions(p) {
  if (p.date_to < p.date_from) refus('La date de fin précède la date de début.');
  const vues = SEANCES.filter((s) => s.session_date >= p.date_from && s.session_date <= p.date_to)
    .sort((a, b) => (a.session_date + a.start).localeCompare(b.session_date + b.start));
  return liste(p, vues.map(seanceLue), { date_from: p.date_from, date_to: p.date_to, truncated: false });
}
export function listReplacementCandidates(p) {
  const s = laSeance(p.attendance_session);
  const pris = new Set(SEANCES.filter((x) => x !== s && x.session_date === s.session_date && x.start < s.end && x.end > s.start).map((x) => x.replacement || x.instructor));
  return { session: seanceLue(s), items: ENSEIGNANTS.filter((e) => e.is_active && e.name !== s.instructor)
    .map((e) => ({ name: e.name, instructor_name: e.instructor_name, instructor_type: e.instructor_type, busy: pris.has(e.name) })) };
}
export function assignReplacementTeacher(p) {
  const s = laSeance(p.attendance_session);
  if (!seanceLue(s).replaceable) refus('Un remplaçant ne se désigne que sur une séance prévue ou ouverte.');
  if (p.replacement_instructor === s.instructor) refus('Le remplaçant est déjà le titulaire de cette séance.');
  Object.assign(s, { replacement: p.replacement_instructor, replacement_reason: p.reason || null });
  return { ok: true, attendance_session: s.name, replacement_instructor: s.replacement, session_version: 2, event_id: 'teacher-replacement-essai' };
}

// Le planning propose ; la création en retire la ligne et l'ajoute aux séances de présence.
const AU_PLANNING = [
  { name: 'EDU-CSH-0101', jour: 1, start: '14:00', end: '16:00', course_name: 'Algorithmique', instructor: 'Sena Exemple', student_group: 'L1 Informatique A', session_type: 'TD' },
  { name: 'EDU-CSH-0102', jour: 2, start: '08:00', end: '10:00', course_name: 'Réseaux', instructor: 'Yao Modèle', student_group: 'L1 Informatique B', session_type: 'CM' },
  { name: 'EDU-CSH-0103', jour: 2, start: '10:00', end: '12:00', course_name: 'Anglais', instructor: 'Yao Modèle', student_group: null, session_type: 'CM', refusal: 'cette séance n’a pas de groupe : personne à appeler.' },
];
export function listPlannedSessions(p) {
  const vues = AU_PLANNING.map((s) => ({ ...s, instructor_name: s.instructor, session_date: dansJours(s.jour), refusal: s.refusal || null }))
    .filter((s) => s.session_date >= p.date_from && s.session_date <= p.date_to);
  return liste(p, vues, { date_from: p.date_from, date_to: p.date_to, truncated: false });
}
export function createAttendanceSessions(p) {
  const choisies = (p.schedules || []).map((n) => AU_PLANNING.find((s) => s.name === n) || refus('Séance du planning introuvable : ' + n + '.'));
  if (!choisies.length) refus('Choisissez au moins une séance du planning.');
  for (const s of choisies) if (s.refusal) refus(s.refusal);
  const creees = choisies.map((s) => {
    AU_PLANNING.splice(AU_PLANNING.indexOf(s), 1);
    return seance(suite++, s.jour, s.start, s.end, s.course_name, s.instructor, 'Planned', { name: s.name, session_id: s.name, course_schedule: s.name, student_group: s.student_group });
  });
  SEANCES.push(...creees);
  return { count: creees.length, items: creees.map(seanceLue) };
}

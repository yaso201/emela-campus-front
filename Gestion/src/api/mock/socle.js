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
  employee: 'HR-EMP-' + suite++, user: email, account_enabled: 1, account_kept: false, ever_connected: true, complete: true, ...reste });
const ENSEIGNANTS = [
  ens('Sena', 'Exemple', 'sena.exemple@example.com', 'Permanent', 'Informatique - ULN'),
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

let ecole = { name: ETABLISSEMENT, company_name: ETABLISSEMENT, abbr: 'ULN', country: 'Benin', default_currency: 'XOF', phone_no: '+229 01 00 00 00 00',
  email: 'contact@example.com', website: null, tax_id: null, registration_details: null, date_of_establishment: null };
export const getSchool = (p) => (p.__empty ? { school: null, can_create: true, several: false } : { school: { ...ecole }, can_create: false, several: false });
export const updateSchool = (p) => { ecole = { ...ecole, ...p.values }; return { ...ecole }; };
export const createSchool = (p) => { ecole = { ...ecole, name: p.company_name, company_name: p.company_name, abbr: p.abbr.toUpperCase() }; return { ...ecole }; };

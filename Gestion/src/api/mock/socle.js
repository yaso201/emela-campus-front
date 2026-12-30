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

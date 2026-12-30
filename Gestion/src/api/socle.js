/**
 * S1 — MANDAT-39 · le SOCLE de l'école : salles, départements.
 *
 * Serveur : `portal_app.api.academic.socle`. Chaque écriture rend la ligne RELUE en base ; l'écran affiche celle-là,
 * jamais la saisie. Une modification n'envoie que les champs changés (`values`) : une valeur vidée part à `null`.
 */
import { call } from './client.js';

const SO = 'portal_app.api.academic.socle.';

/* ─── Salles [GA] ─────────────────────────────────────────────────────── */
export const listRooms = () => call(SO + 'list_rooms', {});
export const createRoom = (p) => call(SO + 'create_room', {
  room_name: p.room_name, seating_capacity: p.seating_capacity, room_number: p.room_number ?? null, site: p.site ?? null,
});
export const updateRoom = (p) => call(SO + 'update_room', { name: p.name, values: p.values });

/* ─── Départements [GA] ───────────────────────────────────────────────── */
export const listDepartments = () => call(SO + 'list_departments', {});
export const createDepartment = (p) => call(SO + 'create_department', {
  department_name: p.department_name, parent_department: p.parent_department ?? null, is_group: p.is_group ? 1 : 0,
});
export const updateDepartment = (p) => call(SO + 'update_department', { name: p.name, values: p.values });

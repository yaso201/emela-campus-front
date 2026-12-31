/** S1 — MANDAT-39, lot 24 — simulacre de `socle.list_attendance_scopes` et `update_attendance_scope`, à la forme du serveur. */
const groupe = (name, program, program_name, academic_year, disabled = 0) => ({ name, label: name, program, program_name, academic_year, disabled });
const GROUPES = [
  groupe('L1 Informatique A', 'LIC-INFO', 'Licence Informatique', '2026-2027'), groupe('L1 Informatique B', 'LIC-INFO', 'Licence Informatique', '2026-2027'),
  groupe('L2 Informatique', 'LIC-INFO', 'Licence Informatique', '2026-2027'), groupe('M1 Finance', 'MAS-FIN', 'Master Finance', '2026-2027'),
  groupe('L1 Informatique 2025', 'LIC-INFO', 'Licence Informatique', '2025-2026', 1),
];
const RESPONSABLES = [
  { user: 'ama.exemple@emela.test', full_name: 'Ama Exemple', sees_all: false, suivis: ['L1 Informatique A', 'L1 Informatique 2025'] },
  { user: 'kofi.modele@emela.test', full_name: 'Kofi Modèle', sees_all: false, suivis: [] },
  { user: 'sena.essai@emela.test', full_name: 'Sena Essai', sees_all: true, suivis: [] },
];
const lu = ({ suivis, ...r }) => ({ ...r, groups: GROUPES.filter((g) => suivis.includes(g.name)) });
const refus = (message) => { throw Object.assign(new Error(message), { code: 'SERVER_ERROR', status: 417 }); };

export const listAttendanceScopes = () => ({ count: RESPONSABLES.length, managers: RESPONSABLES.map(lu), groups: GROUPES.filter((g) => !g.disabled) });
export function updateAttendanceScope({ program_manager, add = [], remove = [] }) {
  const r = RESPONSABLES.find((x) => x.user === program_manager) || refus('Ce compte n’est pas celui d’un responsable de programme en activité.');
  if (!add.length && !remove.length) refus('Choisissez au moins un groupe à ajouter ou à retirer.');
  for (const n of add) if (GROUPES.find((g) => g.name === n)?.disabled !== 0) refus('Le groupe ' + n + ' est fermé : il n’a plus de présences à suivre.');
  r.suivis = [...new Set([...r.suivis, ...add])].filter((n) => !remove.includes(n));
  return lu(r);
}

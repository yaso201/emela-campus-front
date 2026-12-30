// S1 — MANDAT-40, lot 23 : les suspensions à la forme du serveur (`discipline.py`), avec la mémoire du geste.
let fermes = [
  { name: 'DIS-2026-031', student: 'ETU-23-0044', student_name: 'Aïcha Bello', period_start: '2026-01-05', period_end: '2026-01-18', reason: 'échue' },
  { name: 'DIS-2026-038', student: 'ETU-24-0077', period_start: '2026-02-02', period_end: '2026-03-02', appealed_on: '2026-02-10', reason: 'appel en cours (filet)' },
];
const actives = [{ name: 'DIS-2026-040', student: 'ETU-24-0164', student_name: 'Rachid Ouédraogo', status: 'Notifiée', period_start: '2026-09-01', period_end: '2026-09-29' }];

export const suspensionsActives = (p = {}) => ({ as_of: '2026-09-10', active: p.__empty ? [] : actives });
export const suspensionsARouvrir = (p = {}) => ({ as_of: '2026-09-10', needing_reactivation: p.__empty ? [] : fermes });
export function rouvrirAcces({ name }) {
  if (!fermes.some((s) => s.name === name)) throw Object.assign(new Error('Réactivation déjà effectuée.'), { status: 417 });
  fermes = fermes.filter((s) => s.name !== name);
  return { name, queued: true };
}

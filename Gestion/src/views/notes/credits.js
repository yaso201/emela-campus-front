/** Des crédits ECTS, écrits (E-41-19) : « 30 », « 4,5 ». Le référentiel porte des unités à demi-crédits ; rien ne s'arrondit. */
export function credits(v) {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : String(Math.round(n * 100) / 100).replace('.', ',');
}

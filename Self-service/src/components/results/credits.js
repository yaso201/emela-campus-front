// Des crédits ECTS, écrits (E-41-19) : « 30 », « 4,5 ». Le référentiel porte des unités à demi-crédits ; rien ne s'arrondit.
export function credits(v) {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Le calcul de la note d'UE (Art. 19.1), depuis les modules : « (9×3 + 9×1,5) / 4,5 = 9,00 /20 ». Le texte du serveur arrondit les
    coefficients à l'entier : une unité à demi-crédits s'y lisait « (9,0×3 + 9,0×2) / 4 ». Sans module noté, rien à détailler. */
export function calculDeLUe(modules, moyenne) {
  const notes = (modules || []).filter((m) => m.module_average !== null && m.module_average !== undefined && Number(m.coefficient));
  if (!notes.length || moyenne === null || moyenne === undefined) return '';
  const somme = notes.reduce((t, m) => t + Number(m.coefficient), 0);
  return `(${notes.map((m) => `${credits(m.module_average)}×${credits(m.coefficient)}`).join(' + ')}) / ${credits(somme)} = ${Number(moyenne).toFixed(2).replace('.', ',')} /20`;
}

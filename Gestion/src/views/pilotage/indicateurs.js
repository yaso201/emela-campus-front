// S2 — MANDAT-41, lot 10 (D21) : un chiffre se lit avec son unité, et avec ce qu'il compte.
const fr = (n, max = 1) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: max });

/** La valeur, dite. Sans chiffre, un tiret : « 0 » dirait que l'on a compté, et trouvé zéro. */
export function valeur(value, display) {
  if (display?.state !== 'value') return '—';
  const { unit } = display;
  if (unit === '%') return fr(value) + ' %';
  if (unit === '/20' || unit === '/5') return fr(value, 2) + ' / ' + unit.slice(1);
  if (unit === 'ecart/5') return (value > 0 ? '+' : value < 0 ? '−' : '') + fr(Math.abs(value), 2) + (Math.abs(value) >= 2 ? ' points' : ' point');
  return fr(value, 0);
}

/** Quelques noms du catalogue (D09 § 7) parlent la langue du système ; les autres se lisent tels quels. */
const NOMS = { 'IND-ADM-003': 'Taux de conversion des prospects en étudiants', 'IND-PLN-002': 'Séances tenues', 'IND-QP-003': 'Note : du milieu à la fin du module', 'IND-QP-005': 'Étudiants bloqués par une évaluation', 'IND-QP-006': 'Évolution de la note d’un semestre à l’autre' };
export const nomDe = (i) => NOMS[i.name] || i.kpi_name;

/** La famille montrée d'abord : la première qui a un chiffre. Une famille entière sans donnée le dit une fois, pas ligne par ligne. */
export const familleParDefaut = (items, categories) => categories.find((c) => items.some((i) => i.category === c && i.display.state === 'value')) || categories[0] || '';
export const muette = (items) => (items.length > 1 && items[0].display.state !== 'value' && items.every((i) => i.display.state === items[0].display.state && i.display.reading === items[0].display.reading) ? items[0].display.reading : '');

const PLAFONDS = { '%': 100, '/20': 20, '/5': 5 };
/** Des barres comparables entre elles : à l'échelle de l'unité si elle en a une, au plus grand sinon. */
export function barres(lignes, unit) {
  const plafond = PLAFONDS[unit] || Math.max(...lignes.map((l) => l.value), 0);
  return lignes.map((l) => ({ ...l, part: plafond ? Math.min(100, Math.max(0, (l.value / plafond) * 100)) : 0 }));
}
/** La ventilation garde l'ordre alphabétique : d'un mois à l'autre, chacun retrouve sa ligne. */
export const ventilation = (i) => barres([...i.display.breakdown].sort((a, b) => a.label.localeCompare(b.label, 'fr', { numeric: true })), i.display.unit)
  .map((l) => ({ ...l, dit: valeur(l.value, { state: 'value', unit: i.display.unit }) }));

/** Les semestres qui ont une valeur, du plus ancien au plus récent, et le nombre de ceux qui n'en ont pas. */
export function historique(rendu, semestres) {
  const noms = Object.fromEntries(semestres.map((t) => [t.id, t]));
  const lus = (rendu?.periods || []).filter((p) => p.display.state === 'value');
  const unit = lus[0]?.display.unit || '';
  return { unit, sans: (rendu?.periods || []).length - lus.length, lignes: barres(lus.map((p) => ({ cle: p.period, label: noms[p.period]?.label || p.period,
    annee: noms[p.period]?.academic_year || '', debut: noms[p.period]?.start || '', value: p.value, dit: valeur(p.value, p.display), lecture: p.display.reading })), unit)
    .sort((a, b) => String(a.debut).localeCompare(String(b.debut)) || a.label.localeCompare(b.label, 'fr')) };
}

const PLAFOND_SEMESTRES = 40;
export const semestresALire = (terms) => [...terms].sort((a, b) => String(b.start || '').localeCompare(String(a.start || ''))).slice(0, PLAFOND_SEMESTRES).map((t) => t.id);

/** « Calculés le 31 décembre à 04:10. » La plus ancienne date parle pour toutes : elle ne promet rien de trop frais. */
export function fraicheur(items) {
  const dates = items.map((i) => i.last_computed_at).filter(Boolean).sort();
  if (!dates.length) return 'Pas encore calculés.';
  const d = new Date(String(dates[0]).replace(' ', 'T'));
  return 'Calculés le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    + (dates.length < items.length ? ', sauf ceux qui le disent.' : '.');
}

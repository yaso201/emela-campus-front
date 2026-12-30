// S1 — MANDAT-40, lot 21 : la configuration des stages, gardée en mémoire. La première filière lue l'a déjà.
const DEFAUTS = { weight_report: 40, weight_oral: 40, weight_company: 20, min_grade: 12, cap_threshold_1_pct: 10, cap_threshold_2_pct: 20,
  cap_threshold_3_pct: 33, tutor_validation_days: 3 };
const posees = {};
let premiere = null;
let version = 0;

export function lireStages({ program }) {
  if (!premiere) { premiere = program; posees[program] = { name: program, modified: 'v0', ...DEFAUTS }; }
  const config = posees[program] || null;
  return { program, configured: !!config, can_read: true, can_write: true, config: config && { ...config }, defaults: { ...DEFAUTS } };
}
export function poserStages({ program, values }) {
  version += 1;
  posees[program] = { ...DEFAUTS, ...posees[program], ...values, name: program, modified: 'v' + version };
  return { name: program, modified: posees[program].modified };
}

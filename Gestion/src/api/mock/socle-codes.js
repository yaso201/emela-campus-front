/** S1 — MANDAT-39, lot 19 — simulacre de `structure_reconciliation`, aux formes du serveur. */
const maintenant = (h) => { const d = new Date(Date.now() - h * 36e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', ' '); };
let suite = 12;
const rapport = (source, status, h, divergences = []) => ({
  name: 'RRR-' + String(++suite).padStart(4, '0'), run_at: maintenant(h), triggered_by: 'scheduler', source, status, campus_codes_count: 9,
  remote_codes_count: status === 'Source non configurée' ? 0 : 9, alert_sent: divergences.length ? 1 : 0, error_detail: null, divergences });
const ECARTS = [
  { divergence_type: 'manquant_distant', program_code: 'LIS-2026', detail: 'Code actif côté campus, absent côté admission.' },
  { divergence_type: 'inconnu_campus', program_code: 'LGC-2024', detail: 'Code présent côté admission, inconnu du campus (source de vérité).' }];
const RAPPORTS = [rapport('site', 'Source non configurée', 9), rapport('admission', 'Divergent', 9, ECARTS)];
export const getReconciliationReports = (p) => RAPPORTS.slice(0, Number(p.limit) || 5).map((r) => ({ ...r }));
export function runReconciliation() {
  const neufs = [rapport('admission', 'Divergent', 0, ECARTS), rapport('site', 'Source non configurée', 0)];
  for (const r of neufs) RAPPORTS.unshift(r);
  return neufs.map((r) => ({ name: r.name, source: r.source, status: r.status, divergences: r.divergences, alert_sent: false }));
}

/** S1 — MANDAT-39, lot 23 — simulacre d'`attendance_infra.get_attendance_infra_readiness`, à la forme du serveur. */
const PAS = 183;
const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const cle = (client_code, client_name, age, sync, identites) => ({ name: client_code, client_name, client_code, token_hint: '—', token_fingerprint: '—',
  token_last_rotated_on: age === null ? null : jour(-age) + ' 09:00:00', days_since_rotation: age, next_rotation_due_on: age === null ? null : jour(PAS - age),
  rotation_status: age === null || age > PAS ? 'overdue' : 'ok', allow_attendance_identity_export: identites, allow_attendance_sync: sync, rate_limit_per_minute: 60 });
export const getAttendanceInfraReadiness = () => ({
  api_rotation_interval_days: PAS,
  api_clients: [cle('boitier-amphi-a', 'Boîtier de l’amphi A', 41, 1, 1), cle('boitier-amphi-b', 'Boîtier de l’amphi B', 201, 1, 1), cle('boitier-labo', 'Boîtier du laboratoire', null, 1, 0)],
  captive_portal: { status: 'procedure_required', field_validation_required: true, reserve: 'Configuration réseau physique hors code à valider avant pilote réel.', checklist: [
    { key: 'network_isolation', label: 'Isolation réseau', owner: 'Equipe IT / RSSI', required_evidence: 'Règles firewall empêchant l’accès hors services attendance requis.' },
    { key: 'ntp_local', label: 'NTP local', owner: 'Equipe IT', required_evidence: 'Serveur local synchronisé et dérive contrôlée.' }] },
});

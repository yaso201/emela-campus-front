/** S1 — MANDAT-39, lot 17 — simulacre de `notifications_admin`, aux formes du serveur. */
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const ilYA = (h) => { const d = new Date(Date.now() - h * 36e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', ' '); };
const ECHECS = [
  { name: 'ILOG-2026-00041', object_type: 'notification_send_failure', source_doctype: 'Portal Notification', source_name: 'PN-1', error_message: 'canal email: error (messagerie muette)', timestamp: ilYA(2), attempt_count: 1, replay_reference: null },
  { name: 'ILOG-2026-00038', object_type: 'notification_send_failure', source_doctype: 'Portal Notification', source_name: 'PN-2', error_message: 'canal sms: error (numéro refusé)', timestamp: ilYA(26), attempt_count: 2, replay_reference: null, tenace: true },
  { name: 'ILOG-2026-00035', object_type: 'notification_no_recipient', source_doctype: 'Reorientation Request', source_name: 'REOR-1', error_message: 'Aucun compte User pour notifier (student=ETU-0004)', timestamp: ilYA(50), attempt_count: 1, replay_reference: null },
];
export const listFailedNotifications = () => ECHECS.map(({ tenace, ...l }) => ({ ...l }));
export function replayNotification(p) {
  const l = ECHECS.find((x) => x.name === p.log_name) || refus('Seul un échec de notification (Rejeté) se rejoue.');
  l.attempt_count++;
  if (!l.tenace) ECHECS.splice(ECHECS.indexOf(l), 1);
  return { log: l.name, replayed: l.source_name, attempts: l.attempt_count, status: l.tenace ? 'Rejeté' : 'Traité avec succès' };
}

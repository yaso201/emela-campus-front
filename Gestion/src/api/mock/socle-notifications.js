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

/** S2 — MANDAT-41 (Q-41-14) : les rappels des tâches de nuit, aux formes de `rappels.list_sent_reminders`. */
const jours = (n) => ilYA(n * 24).slice(0, 10);
const RAPPELS = [
  { name: 'AEN-3', kind: 'acces', student: 'ETU-2024-00031', student_name: 'Awa Sossa', stage: 60, sent_on: jours(1), outcome: 'notifié' },
  { name: 'AEN-2', kind: 'acces', student: 'ETU-2024-00031', student_name: 'Awa Sossa', stage: 90, sent_on: jours(1), outcome: 'rattrapé sans envoi' },
  { name: 'ANL-7', kind: 'fin-conge', student: 'ETU-2025-00012', student_name: 'Koffi Dossou', stage: 'J-10', sent_on: jours(3), outcome: 'notifié' },
  { name: 'ANL-6', kind: 'preavis-demission', student: 'ETU-2025-00040', student_name: 'Mariam Bio', stage: 'J-3', sent_on: jours(8), outcome: 'notifié' },
  { name: 'ANL-5', kind: 'suspension-echue-moodle', student: 'ETU-2025-00018', student_name: 'Jules Agossou', stage: 'detection', sent_on: jours(12), outcome: 'notifié' },
  { name: 'AEN-1', kind: 'acces', student: 'ETU-2023-00007', student_name: 'Reine Gnonlonfin', stage: 30, sent_on: jours(20), outcome: 'sans destinataire' },
];
export const listSentReminders = (p) => {
  const q = String(p?.query || '').trim().toLowerCase();
  return { items: RAPPELS.filter((r) => !q || (r.student + ' ' + r.student_name).toLowerCase().includes(q)).map((r) => ({ ...r })), truncated: false };
};

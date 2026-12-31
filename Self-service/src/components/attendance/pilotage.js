// S2 — MANDAT-42, lot 5 (DEC-396) — les mots des pages de pilotage des présences. Le serveur parle en codes anglais
// (`Open`, `many_devices_same_student`) ; ici, et nulle part ailleurs, ils deviennent des mots.

const STATUTS = {
  Open: 'Ouverte', Escalated: 'Escaladée', 'Warning Issued': 'Avertissement donné', 'False Positive': 'Faux positif',
  Closed: 'Clôturée', Resolved: 'Résolue', Ignored: 'Ignorée', Replayed: 'Rejouée',
};
const GRAVITES = { Info: 'Information', Warning: 'À surveiller', Critical: 'Critique' };
const REJEUX = {
  'Configuration Missing': 'Serveur local non configuré', Requested: 'Rejeu demandé', Failed: 'Rejeu échoué',
  'No Events': 'Rien à rejouer',
};
const SIGNAUX = {
  many_devices_same_student: 'Plusieurs appareils pour un étudiant',
  new_device_for_student: 'Nouvel appareil pour un étudiant',
  shared_device_many_students: 'Un appareil pour plusieurs étudiants',
  early_signature_statistical: 'Signatures groupées dès l’ouverture',
  late_window_ratio: 'Signatures groupées en fin de séance',
  missing_handwritten_signature: 'Signature manuscrite absente',
  double_signature_same_session: 'Deux signatures pour une séance',
  out_of_window_signature: 'Signature hors de la séance',
  overlapping_sessions: 'Présent à deux séances en même temps',
  abnormal_manual_corrections: 'Beaucoup de corrections à la main',
  repeated_late_openings: 'Appels ouverts en retard, plusieurs fois',
  recurrent_paper_mode: 'Présences papier répétées',
};
const ECARTS = {
  planning_conflict: 'La séance ne suit plus le planning',
  missing_closure_event: 'Séance fermée sans trace de fermeture',
  session_missing_consolidation: 'Séance fermée, aucune présence enregistrée',
  missing_student_attendance: 'Présence signée, jamais enregistrée',
  status_event_mismatch: 'Présence signée, mais noté absent',
  duplicate_presence_event: 'Présence signée deux fois',
  missing_source_event: 'Présence sans sa trace d’origine',
};
const PRESENCES = { Present: 'Présent', Absent: 'Absent', Leave: 'Absence justifiée' };
const DETAILS = {
  students: 'Étudiants', session_ids: 'Séances', event_time: 'Heure', total: 'Signatures', early: 'Dès l’ouverture',
  late: 'En fin de séance', correction_count: 'Corrections', count: 'Appareils', threshold: 'Seuil',
  late_opening_delay_minutes: 'Retard toléré (min)', row_status: 'Enregistré', status: 'Séance',
};
const SEANCES = { Closed: 'fermée', Consolidated: 'enregistrée', 'To Review': 'à revoir', Open: 'ouverte', Planned: 'prévue' };

const lire = (table) => (code) => table[code] || String(code || '').replaceAll('_', ' ');
export const libelleStatut = lire(STATUTS);
export const libelleGravite = lire(GRAVITES);
export const libelleRejeu = lire(REJEUX);
export const libelleSignal = lire(SIGNAUX);
export const libelleEcart = lire(ECARTS);

export function couleurStatut(statut) {
  if (statut === 'Open') return 'open';
  if (statut === 'Escalated' || statut === 'Warning Issued') return 'compensated';
  if (['False Positive', 'Resolved', 'Replayed'].includes(statut)) return 'validated';
  return ['Closed', 'Ignored'].includes(statut) ? 'closed' : 'pending';
}

export function couleurGravite(gravite) {
  return { Critical: 'failed', Warning: 'compensated' }[gravite] || 'pending';
}

export function pluriel(nombre, un, plusieurs) {
  const n = Number(nombre || 0);
  return `${n.toLocaleString('fr-FR')} ${n >= 2 ? plusieurs : un}`;
}

export function ditMoment(valeur) {
  if (!valeur) return '—';
  const d = new Date(String(valeur).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/** Les faits d'une revue ou d'une anomalie, en clair. Les identifiants techniques (événements, empreintes) se comptent, ils ne se lisent pas. */
export function ditDetails(details) {
  const faits = [];
  for (const [cle, valeur] of Object.entries(details || {})) {
    const nom = DETAILS[cle];
    if (cle === 'event_ids') faits.push(pluriel(valeur?.length, 'trace', 'traces'));
    else if (cle === 'previous_fingerprints') faits.push(pluriel(valeur?.length, 'appareil déjà connu', 'appareils déjà connus'));
    else if (!nom || valeur === null || valeur === '') continue;
    else if (Array.isArray(valeur)) faits.push(`${nom} : ${valeur.slice(0, 3).join(', ')}${valeur.length > 3 ? `, et ${valeur.length - 3} de plus` : ''}`);
    else if (cle === 'event_time') faits.push(`${nom} : ${ditMoment(valeur)}`);
    else if (cle === 'row_status') faits.push(`${nom} : ${PRESENCES[valeur] || valeur}`);
    else if (cle === 'status') faits.push(`${nom} ${SEANCES[valeur] || valeur}`);
    else faits.push(`${nom} : ${valeur}`);
  }
  return faits.join(' · ') || 'Pas d’autre précision';
}

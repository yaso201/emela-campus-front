// Self-service/src/components/attendance/format.js — les dates et heures des pages de présences, en fr-FR.
// Aucun délai n'est CALCULÉ ici : les jours restants et les échéances viennent du serveur ; ce module ne fait qu'écrire.

function asDate(value) {
  if (!value) return null;
  const text = String(value);
  return new Date(text.length === 10 ? `${text}T12:00:00` : text.replace(' ', 'T'));
}

export function formatDay(value, { year = false } = {}) {
  const d = asDate(value);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}),
  }).format(d);
}

export function formatShortDate(value) {
  const d = asDate(value);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

export function formatHour(value) {
  if (!value) return '';
  const [h, m] = String(value).split(':');
  return m && m !== '00' ? `${Number(h)} h ${m}` : `${Number(h)} h`;
}

export function formatSlot(fromTime, toTime) {
  if (!fromTime) return '';
  return toTime ? `${formatHour(fromTime)}–${formatHour(toTime)}` : formatHour(fromTime);
}

export function formatPeriod(fromDate, toDate) {
  if (!fromDate) return '—';
  if (!toDate || toDate === fromDate) return formatDay(fromDate);
  return `du ${formatDay(fromDate)} au ${formatDay(toDate)}`;
}

/**
 * L'adresse d'une pièce, seulement si c'est un fichier privé du site (MANDAT-18, revue M5) ; sinon `null`, et la page
 * n'en fait pas un lien. Le serveur filtre déjà (`attachment_link.url`) ; la page ne s'y fie pas seule.
 */
export function lienDePiece(url) {
  return typeof url === 'string' && url.startsWith('/private/files/') ? url : null;
}

/**
 * S2 — MANDAT-42, lot 4 : l'adresse qui TÉLÉCHARGE un fichier privé. `/private/files/…` renvoie l'enseignant et l'étudiant
 * à l'accueil (`portal_confinement`) ; `download_file` passe, et vérifie le même droit sur le fichier.
 */
export function telechargement(url) {
  return lienDePiece(url) ? `/api/method/download_file?file_url=${encodeURIComponent(url)}` : null;
}

/** Le statut d'une demande, en visuel de `StatusBadge` ; le LIBELLÉ vient du serveur (`status_label`). */
export function requestVisual(status) {
  if (status === 'Approuvée') return 'validated';
  if (status === 'Rejetée') return 'rejected';
  if (status === 'Annulée' || status === 'Expirée') return 'withdrawn';
  if (status === 'En revue') return 'in-review';
  return 'pending';
}

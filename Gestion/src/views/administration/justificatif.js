/** S1 — MANDAT-39, lot 15 — l'écran « Justificatifs d'absence » : ce qu'il montre, sans calculer un délai ni un droit. */
import { jourLu } from './presence.js';

export const FILTRES = [
  { key: 'to_decide', label: 'À décider' },
  { key: 'pending', label: 'Sans justificatif' },
  { key: 'Approuvée', label: 'Acceptées' },
  { key: 'Rejetée', label: 'Refusées' },
  { key: 'all', label: 'Toutes' },
];
export const PLAFOND = 200;
/** « Sans justificatif » est une liste à part de la même réponse : le statut demandé au serveur reste la file à décider. */
export const parametres = (filtre) => ({ status: filtre === 'pending' ? 'to_decide' : filtre, limit: PLAFOND });

const PASTILLES = {
  Brouillon: 'brouillon', Soumise: 'a_decider', 'En revue': 'a_decider', 'Approuvée': 'valide', 'Rejetée': 'renvoyee',
  'Annulée': 'echue', 'Expirée': 'echue',
};
export const pastille = (d) => ({ status: PASTILLES[d.status] || 'brouillon', label: d.status_label || d.status });

export function sousTitre(filtre, n) {
  if (n === null) return 'Les demandes des étudiants, et les absences qui attendent une pièce.';
  const quoi = filtre === 'pending' ? 'absence' : 'demande';
  if (!n) return 'Aucune ' + quoi + ' dans cette liste.';
  return n >= PLAFOND ? 'Les ' + n + ' ' + quoi + 's les plus récentes.' : n + ' ' + quoi + (n > 1 ? 's.' : '.');
}
export const vide = (filtre) => ({
  to_decide: ['Rien à décider', 'Les demandes des étudiants arrivent ici.'],
  pending: ['Aucune absence en attente', 'Chaque absence constatée a sa demande, ou son délai est passé.'],
}[filtre] || ['Aucune demande', 'Changez de liste pour en voir d’autres.']);

/** « À décider » : le compte du serveur. « Sans justificatif » : les lignes de la liste — la carte du serveur compte aussi les
 *  absences dont la demande est en cours. */
export function compteDe(d, cle) {
  if (!d) return null;
  if (cle !== 'pending') return (d.summary_cards || []).find((c) => c.key === cle)?.value ?? null;
  return d.pending_absences.length >= PLAFOND ? PLAFOND + ' et plus' : d.pending_absences.length;
}
/** Le numéro, le groupe, et le statut académique quand ce n'est pas celui d'un étudiant actif. */
export const quiEst = (d) => [d.student, d.student_group, d.academic_status && d.academic_status !== 'ACT' ? d.academic_status_label : null].filter(Boolean).join(' · ');

/** Une pièce n'est un lien que si le serveur en donne l'adresse. */
export const piece = (d) => d.attachment_link || null;

export function echeance(a) {
  if (!a.deadline_date) return 'sans échéance connue';
  return a.expired ? 'délai passé le ' + jourLu(a.deadline_date) : 'à justifier avant le ' + jourLu(a.deadline_date);
}
export const absenceLue = (a) => a.student_name + ', absence du ' + jourLu(a.date);

/** Les demandes de l'étudiant, sans celle qu'on décide ni les brouillons jamais déposés. */
export const autresDemandes = (lignes, name) => (lignes || []).filter((x) => x.name !== name && x.status !== 'Brouillon' && x.status !== 'Annulée');
export const periode = (d) => (d.from_date === d.to_date ? jourLu(d.from_date) : 'du ' + jourLu(d.from_date) + ' au ' + jourLu(d.to_date));
export function resume(autres) {
  if (!autres.length) return 'Aucune.';
  const n = (s) => autres.filter((x) => x.status === s).length;
  return autres.length + (autres.length > 1 ? ' demandes' : ' demande') + ', dont ' + n('Approuvée') + ' acceptée(s) et ' + n('Rejetée') + ' refusée(s).';
}

/** Ce qu'il manque au dépôt ; vide quand il peut partir. `absence` : un justificatif ; sinon une absence prévue. */
export function manque(form, absence) {
  if (!absence && !form.student) return 'Choisissez l’étudiant.';
  if (!absence && (!form.from_date || !form.to_date)) return 'Donnez les deux dates.';
  if (!absence && form.to_date < form.from_date) return '« Au » précède « Du ».';
  if (!form.reason.trim()) return 'Écrivez le motif.';
  if (absence && !form.file) return 'Joignez la pièce.';
  return '';
}

/**
 * Déposer pour un étudiant : la pièce, le brouillon, puis le dépôt. Un dépôt refusé annule son brouillon : l'étudiant ne doit
 * pas trouver une demande à moitié faite dans son espace. L'erreur dite reste celle du dépôt.
 */
export async function deposer(api, form, absence) {
  if (form.file && !(form.envoyee && form.envoyee.file === form.file)) {
    form.envoyee = { file: form.file, url: (await api.uploadFile(form.file)).file_url };
  }
  const brouillon = await api.createJustification({
    student: absence ? absence.student : form.student.student,
    justification_type: absence ? 'Post Absence' : 'Preventive',
    from_date: absence ? absence.date : form.from_date, to_date: absence ? absence.date : form.to_date,
    reason: form.reason.trim(), linked_attendance: absence ? absence.name : null,
    attachment: form.file ? form.envoyee.url : null,
  });
  let rendu;
  try {
    rendu = await api.submitJustification(brouillon.name);
  } catch (e) {
    try { await api.cancelJustification(brouillon.name); } catch {
      e.message = (e.message || 'Le dépôt est refusé.') + ' Le brouillon ' + brouillon.name + ' reste à annuler (liste « Toutes »).';
    }
    throw e;
  }
  if (rendu.status !== 'Soumise') throw new Error(rendu.message || 'Le dépôt n’a pas abouti.');
  return rendu.name;
}

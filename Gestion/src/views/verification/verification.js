/** S2 — MANDAT-42, lot 3 (DEC-390, V5) — ce que l'écran « Vérifications » dit. */
export const jour = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
export const heure = (d) => (d ? `${jour(d)} à ${String(d).slice(11, 16)}` : '—');
export const MOTIF_MIN = 5;

/** L'échéance d'une question, et si elle est passée. */
export const delai = (r) => (r.statut !== 'À traiter' ? `${r.statut}, le ${jour(r.traite_le)}` : r.en_retard ? `En retard : réponse attendue le ${jour(r.echeance)}` : `À répondre avant le ${jour(r.echeance)}`);

/** Ce qui résume la liste ouverte. */
export function bilan(revues) {
  const retard = revues.filter((r) => r.en_retard).length;
  if (!revues.length) return { variant: 'success', lead: 'Rien à vérifier.', text: 'Aucun vérificateur n’attend de réponse.' };
  return { variant: retard ? 'warning' : 'info', lead: `${revues.length} question${revues.length > 1 ? 's' : ''} en attente.`, text: retard ? `${retard} en retard.` : 'Aucune en retard.' };
}

/** L'état de la pièce au registre, à lire avant de répondre. */
export function etatPiece(d) {
  if (!d.etat.active) return { variant: 'error', lead: d.etat.remplacee ? 'Pièce remplacée.' : 'Pièce révoquée.', text: d.etat.revoquee_le ? `Le ${jour(d.etat.revoquee_le)}.` : 'Elle n’est plus valable.' };
  if (!d.piece.integre) return { variant: 'error', lead: 'Registre incohérent.', text: 'La pièce a changé depuis son émission : prévenez l’administration avant de répondre.' };
  if (d.etat.specimen) return { variant: 'warning', lead: 'SPÉCIMEN sans valeur.', text: 'Cette pièce est un essai. Votre réponse le dira aussi au vérificateur.' };
  return { variant: 'success', lead: 'Pièce valable.', text: 'Son contenu est celui de l’émission.' };
}

export const lignes = (d) => [['Pièce', d.etat.type_label], ['Date d’émission', jour(d.etat.date)], ['Nom', d.piece.nom], ['Matricule', d.piece.matricule], ['Filière', d.piece.filiere],
  ['Niveau', d.piece.niveau], ['Période', d.piece.periode]].filter((l) => l[1]);

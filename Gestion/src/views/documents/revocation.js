// S1 — MANDAT-40, lot 28 : ce que l'écran dit de la pièce d'une demande (`issued_status` du serveur). Rien sans pièce connue.
const date = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');

export function lirePiece(demande) {
  if (demande?.issued_status === 'Révoqué') {
    return { revoquee: true, le: date(demande.revoked_on), motif: demande.revocation_reason || 'Aucun motif enregistré.' };
  }
  return demande?.issued_status === 'Active' && demande.document_uuid ? { revoquee: false } : null;
}

// S1 — MANDAT-40, lot 28 : la révocation à la forme du serveur (`academic_documents.revoke_document`), avec sa mémoire.
const revoquees = new Map();
const refuser = (m) => { throw Object.assign(new Error(m), { status: 417 }); };

export const avecPieces = (lu) => ({ ...lu, items: lu.items.map((r) => {
  const motif = revoquees.get(r.document_uuid);
  return { ...r, issued_status: r.issued_document ? (motif ? 'Révoqué' : 'Active') : null, revoked_on: motif ? '2026-09-10' : null,
    revocation_reason: motif || null, status_label: motif ? 'Émise, puis révoquée' : r.status_label };
}) });
export function revoquerPiece({ document_uuid, reason }) {
  if (!(reason || '').trim()) refuser('Une révocation se motive : dites pourquoi ce document ne vaut plus.');
  if (revoquees.has(document_uuid)) refuser('Document actif introuvable pour cette UUID.');
  revoquees.set(document_uuid, reason.trim());
  return { name: 'AID-2026-00131', status: 'Révoqué' };
}

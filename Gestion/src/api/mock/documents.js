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

// S1 — MANDAT-40, lot 31 : les documents d'un étudiant, et l'attestation (`ETU-23-0091` : sans inscription validée).
const uuid = '9b0e5d7c-2a41-4f6e-8c3b-71d2e0a4f915';
const pieces = [{ student: 'ETU-24-0164', name: 'AID-2026-00131', document_type: 'releve_annuel', doc_label: 'Relevé de notes annuel',
  issue_date: '2026-09-03', document_uuid: uuid, verification_code: 'LNM-4H2P-9XQ7', academic_year: '2025-2026', academic_term: null }];
export const documentsDe = ({ student_id }) => pieces.filter((x) => x.student === student_id).map((x) => {
  const motif = revoquees.get(x.document_uuid);
  return { ...x, status: motif ? 'Révoqué' : 'Active', revocable: !motif, revoked_on: motif ? '2026-09-10' : null, revocation_reason: motif || null };
}).reverse();
export function delivrer({ student_id }) {
  if (student_id === 'ETU-23-0091') refuser("Aucune inscription validée : il n'y a rien à attester. Inscrivez d'abord l'étudiant.");
  const deja = pieces.find((x) => x.student === student_id && x.document_type === 'attestation_scolarite' && !revoquees.has(x.document_uuid));
  if (deja) return { ...deja, status: 'already_exists' };
  const n = 140 + pieces.length;
  pieces.push({ student: student_id, name: 'AID-2026-00' + n, document_type: 'attestation_scolarite', doc_label: 'Attestation de scolarité',
    issue_date: '2026-09-10', document_uuid: 'maquette-' + n, verification_code: 'LNM-7K' + n, academic_year: '2026-2027', academic_term: null });
  return { ...pieces.at(-1), status: 'issued' };
}

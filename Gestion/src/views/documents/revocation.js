import { lienPdf } from '../../api/documents.js';

// S1 — MANDAT-40, lot 28 : ce que l'écran dit de la pièce d'une demande (`issued_status` du serveur). Rien sans pièce connue.
const date = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');

export function lirePiece(demande) {
  if (demande?.issued_status === 'Révoqué') {
    return { revoquee: true, le: date(demande.revoked_on), motif: demande.revocation_reason || 'Aucun motif enregistré.' };
  }
  return demande?.issued_status === 'Active' && demande.document_uuid ? { revoquee: false } : null;
}

// S1 — MANDAT-40, lot 31 : les documents d'un étudiant (`get_my_documents`), tels que la fenêtre les montre.
export const lireDocuments = (rows, student_name) => (rows || []).map((r) => {
  const revoquee = r.status === 'Révoqué';
  return {
    name: r.name,
    titre: [r.doc_label || r.document_type, r.academic_term || r.academic_year].filter(Boolean).join(' · '),
    detail: [`${r.document_number || r.name}, du ${date(r.issue_date)}`, r.specimen && 'spécimen, sans valeur', r.signatory_name && 'signé par ' + r.signatory_name, revoquee ? `révoqué le ${date(r.revoked_on)} : ${r.revocation_reason || 'aucun motif enregistré'}`
      : r.verification_code && 'code ' + r.verification_code].filter(Boolean).join(' · '),
    revoquee,
    pdf: r.document_uuid ? lienPdf(r.document_uuid) : null,
    revocable: !!r.revocable && !!r.document_uuid,
    demande: { name: r.name, student_name, issued_document: r.name, document_uuid: r.document_uuid, issued_status: r.status },
  };
});

export const resultatDeDelivrance = (out, nom) => (out.status === 'already_exists'
  ? `${nom} a déjà le certificat ${out.document_number || out.name}, du ${date(out.issue_date)}${out.signatory_name ? ', signé par ' + out.signatory_name : ''} : il vaut toujours. Code ${out.verification_code}.`
  : `Certificat ${out.document_number || out.name} délivré à ${nom}. Code de vérification : ${out.verification_code}.`);

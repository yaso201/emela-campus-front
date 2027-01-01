// diplomation — les mots de « Ma diplomation » (S1, MANDAT-40, lot 19, T4-30). Le serveur ne rend que des dossiers décidés.
const DECISION = { 'Diplômé': 'Diplôme attribué', 'Émis': 'Diplôme attribué', 'Ajourné': 'Décision ajournée', 'Non-attribué': 'Diplôme non attribué' };

// S2 — MANDAT-41, lot 6 (Q-40-22) : une pièce révoquée le dit, avec le motif de la Direction.
const revoquee = (le, motif) => (le ? { revoqueeLe: le, motif: motif || '' } : {});

// S2 — MANDAT-41, lot 11 : la pièce a son numéro et son PDF. Une pièce émise avant n'a que son numéro au registre.
const PDF = '/api/method/portal_app.api.academic.academic_documents.get_document_pdf?document_uuid=';
const piece = (r, c, nom) => ({
  nom, numero: r[c + '_number'] || r[c + '_document'], code: r[c + '_code'], le: r[c + '_issued_on'], specimen: !!r[c + '_specimen'],
  // Une pièce révoquée ne se propose plus à l'impression : le fichier, lui, ne dirait pas qu'elle ne vaut plus.
  pdf: r[c + '_document_uuid'] && !r[c + '_revoked_on'] ? PDF + encodeURIComponent(r[c + '_document_uuid']) : null, ...revoquee(r[c + '_revoked_on'], r[c + '_revocation_reason']),
});

/** Une ligne de `get_my_graduation` → ce que la page affiche. Un document non émis garde sa place : l'étudiant sait qu'il viendra. */
export function lireDiplomation(r) {
  const attribue = r.status === 'Diplômé' || r.status === 'Émis';
  return {
    cle: r.name, filiere: r.program_label || r.program, decision: DECISION[r.status] || r.status, le: r.decided_on,
    mention: [r.mention && `Mention ${r.mention}`, r.felicitations && 'Félicitations du jury'].filter(Boolean).join(' · '),
    delai: r.status === 'Ajourné' ? r.adjournment_deadline : null,
    motif: r.decision_reason || '',   // S2 — MANDAT-41, lot 31 : rendu pour un ajournement ou un refus seulement
    recours: r.status === 'Non-attribué',
    documents: attribue ? [piece(r, 'attestation', 'Attestation de réussite'), piece(r, 'diploma', 'Diplôme')] : [],
  };
}

// diplomation — les mots de « Ma diplomation » (S1, MANDAT-40, lot 19, T4-30). Le serveur ne rend que des dossiers décidés.
const DECISION = { 'Diplômé': 'Diplôme attribué', 'Émis': 'Diplôme attribué', 'Ajourné': 'Décision ajournée', 'Non-attribué': 'Diplôme non attribué' };

// S2 — MANDAT-41, lot 6 (Q-40-22) : une pièce révoquée le dit, avec le motif de la Direction.
const revoquee = (le, motif) => (le ? { revoqueeLe: le, motif: motif || '' } : {});

/** Une ligne de `get_my_graduation` → ce que la page affiche. Un document non émis garde sa place : l'étudiant sait qu'il viendra. */
export function lireDiplomation(r) {
  const attribue = r.status === 'Diplômé' || r.status === 'Émis';
  return {
    cle: r.name, filiere: r.program_label || r.program, decision: DECISION[r.status] || r.status, le: r.decided_on,
    mention: [r.mention && `Mention ${r.mention}`, r.felicitations && 'Félicitations du jury'].filter(Boolean).join(' · '),
    delai: r.status === 'Ajourné' ? r.adjournment_deadline : null,
    recours: r.status === 'Non-attribué',
    documents: attribue ? [
      { nom: 'Attestation de réussite', numero: r.attestation_document, code: r.attestation_code, le: r.attestation_issued_on, ...revoquee(r.attestation_revoked_on, r.attestation_revocation_reason) },
      { nom: 'Diplôme', numero: r.diploma_document, code: r.diploma_code, le: r.diploma_issued_on, ...revoquee(r.diploma_revoked_on, r.diploma_revocation_reason) },
    ] : [],
  };
}

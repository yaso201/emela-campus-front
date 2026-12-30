// S1 — MANDAT-40, lot 19 : les actes de diplomation, mis en mots. Le serveur dit lesquels reviennent au lecteur
// (`available_acts`) ; ici, seulement comment ils se nomment et ce qu'ils demandent.
import {
  attestNationalExam, awardFelicitations, decideGraduation, issueGraduationDocument, openGraduationJury,
  presentEligibility, reopenAfterAdjournment,
} from '../../api/graduation.js';

export const SIEGES = ["Présidence (directeur de l'institution)", 'Directeur des Études', 'Responsable de formation'];

/** Le document à émettre : l'attestation d'abord, le diplôme ensuite (Art. 47). */
export const prochainDocument = (d) => (!(d.documents || [])[0]?.registry
  ? { type: 'attestation_reussite', nom: 'l’attestation de réussite' } : { type: 'diplome', nom: 'le diplôme' });

export const ACTES = {
  present_eligibility: {
    label: () => 'Présenter l’éligibilité',
    texte: (d) => 'Le serveur calcule les conditions de l’article 45 et garde ce constat. Il sera recalculé quand le jury décidera.'
      + (d.available_acts.includes('attest_national_exam')
        ? ' L’attestation d’examens nationaux n’est pas saisie : le dossier sera présenté non éligible sur ce point.' : ''),
    jouer: (d) => presentEligibility({ name: d.name }), fait: () => 'Éligibilité présentée. La Direction peut ouvrir le jury.' },
  attest_national_exam: {
    label: () => 'Attester les examens nationaux',
    texte: () => 'Vous attestez que l’étudiant a réussi les examens nationaux. Votre nom et la date du jour sont gardés au dossier.',
    jouer: (d) => attestNationalExam({ name: d.name }), fait: () => 'Examens nationaux attestés.' },
  open_graduation_jury: {
    label: () => 'Ouvrir le jury', texte: () => 'La composition s’écrit à l’ouverture et ne se change plus ensuite.',
    jouer: (d, v) => openGraduationJury({ name: d.name, jury_members: v.sieges.map((s) => ({ seat: s.seat, member_user: s.user })) }),
    fait: () => 'Jury ouvert. Il peut décider.' },
  decide_graduation: {
    label: () => 'Enregistrer la décision',
    texte: () => 'Le constat est recalculé à l’enregistrement. La décision est notifiée à l’étudiant.',
    jouer: (d, v) => decideGraduation({ name: d.name, decision: v.decision, decision_reason: v.motif.trim() || null,
      adjournment_deadline: v.delai || null }),
    fait: (d, r) => 'Décision enregistrée : ' + r.status + (r.mention ? ', mention ' + r.mention : '') + '.' },
  reopen_after_adjournment: {
    label: () => 'Rouvrir devant le jury', texte: () => 'Le constat est refait et le dossier revient devant le même jury.',
    jouer: (d) => reopenAfterAdjournment({ name: d.name }), fait: () => 'Dossier de nouveau au jury.' },
  issue_graduation_document: {
    label: (d) => 'Émettre ' + prochainDocument(d).nom,
    texte: () => 'Un numéro est pris au registre. Il ne se réattribue jamais. L’étudiant est prévenu.',
    jouer: (d) => issueGraduationDocument({ name: d.name, doc_type: prochainDocument(d).type }),
    fait: (d, r) => 'Document émis au registre sous le numéro ' + r.issued + '.' },
  award_felicitations: {
    label: () => 'Attribuer les félicitations',
    texte: (d) => 'La moyenne ' + (d.annual_average >= 18 ? 'atteint' : 'n’atteint pas') + ' 18. Le système ne sait pas si le parcours est sans '
      + 'redoublement : le jury le vérifie.',
    jouer: (d) => awardFelicitations({ name: d.name }), fait: () => 'Félicitations du jury attribuées.' },
};

/** Le motif est dû si l'issue l'exige, ou pour diplômer un dossier non éligible (indulgence, Art. 46). */
export const motifDu = (issue, d) => !!issue && (issue.needs_reason || (issue.decision === 'Diplômé' && !d.eligible));

/** Ce qui manque avant d'enregistrer, en une phrase ; vide si l'acte peut partir. */
export function manque(acte, d, v, issues) {
  if (acte === 'open_graduation_jury') return v.sieges.every((s) => s.user) ? '' : 'Chaque siège doit être tenu.';
  if (acte !== 'decide_graduation') return '';
  const issue = issues.find((o) => o.decision === v.decision);
  if (!issue) return 'Choisissez la décision du jury.';
  if (motifDu(issue, d) && !v.motif.trim()) return 'Le motif est obligatoire.';
  return issue.needs_deadline && !v.delai ? 'Fixez le délai du complément.' : '';
}

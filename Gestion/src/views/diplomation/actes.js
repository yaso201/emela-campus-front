// S1 — MANDAT-40, lot 19 : les actes de diplomation, mis en mots. Le serveur dit lesquels reviennent au lecteur
// (`available_acts`) ; ici, seulement comment ils se nomment et ce qu'ils demandent.
import {
  attestNationalExam, awardFelicitations, decideGraduation, issueGraduationDocument, openGraduationJury,
  presentEligibility, reopenAfterAdjournment, revokeGraduationDocument,
} from '../../api/graduation.js';
import { issueGraduationMinutes } from '../../api/jury.js';
import { enSeance, manqueALaSeance } from '../../components/jury/sieges.js';

const membres = (v) => v.rangs.map((r) => ({ seat: r.seat, member_user: r.user }));

/** Le document à émettre : l'attestation d'abord, le diplôme ensuite (Art. 47). Une pièce révoquée est à refaire (S2 — MANDAT-41, lot 6). */
const aFaire = (p) => !p?.registry || !!p.revoked_on;
export const prochainDocument = (d) => (aFaire((d.documents || [])[0])
  ? { type: 'attestation_reussite', nom: 'l’attestation de réussite' } : { type: 'diplome', nom: 'le diplôme' });

export const ACTES = {
  present_eligibility: {
    label: () => 'Présenter l’éligibilité',
    texte: (d) => 'Le serveur calcule les conditions de l’article 45 et garde ce constat. Il sera recalculé quand le jury décidera.'
      + (d.available_acts.includes('attest_national_exam')
        ? ' L’attestation d’examens nationaux n’est pas saisie : le dossier sera présenté non éligible sur ce point.' : ''),
    jouer: (d) => presentEligibility({ name: d.name }), fait: () => 'Éligibilité présentée. Le directeur peut ouvrir le jury.' },
  attest_national_exam: {
    label: () => 'Attester les examens nationaux',
    texte: () => 'Vous attestez que l’étudiant a réussi les examens nationaux. Votre nom et la date du jour sont gardés au dossier.',
    jouer: (d) => attestNationalExam({ name: d.name }), fait: () => 'Examens nationaux attestés.' },
  open_graduation_jury: {
    label: () => 'Ouvrir le jury', texte: () => 'Vous présidez ce jury. Sa composition s’écrit à l’ouverture et ne se change plus ensuite.',
    jouer: (d, v) => openGraduationJury({ name: d.name, jury_members: membres(v) }),
    fait: () => 'Jury ouvert. Il peut décider.' },
  decide_graduation: {
    label: () => 'Enregistrer la décision',
    texte: (d) => 'Le constat est recalculé à l’enregistrement. La décision est notifiée à l’étudiant.'
      + (d.representative ? ' ' + d.representative.person + ' peut l’enregistrer aussi, au nom du président.' : ''),
    jouer: (d, v) => decideGraduation({ name: d.name, decision: v.decision, decision_reason: v.motif.trim() || null,
      adjournment_deadline: v.delai || null }),
    fait: (d, r) => 'Décision enregistrée : ' + r.status + (r.mention ? ', mention ' + r.mention : '') + '.' },
  reopen_after_adjournment: {
    label: () => 'Rouvrir devant le jury',
    texte: (d) => 'Le constat est refait et le dossier revient au jury. C’est une séance neuve : vérifiez qui siège. '
      + (d.minutes ? 'Son procès-verbal sera distinct du premier.'
        : 'La première séance n’a pas de procès-verbal, sa forme attend sa validation : sa décision et son motif restent au journal du dossier.'),
    jouer: (d, v) => reopenAfterAdjournment({ name: d.name, jury_members: membres(v) }), fait: () => 'Dossier de nouveau au jury.' },
  issue_graduation_minutes: {
    label: () => 'Établir le procès-verbal',
    texte: (d) => 'Il réunit les dossiers décidés le même jour par le même jury. Ensuite, les félicitations ne s’ajoutent plus.'
      + (d.status === 'Ajourné' ? ' Le dossier pourra ensuite revenir devant le jury.' : ''),
    jouer: (d, v) => issueGraduationMinutes({ name: d.name, ...enSeance(v.seance) }),
    fait: (d, r) => 'Procès-verbal ' + r.document_number + ' établi pour ' + r.dossiers + (r.dossiers > 1 ? ' dossiers.' : ' dossier.') },
  issue_graduation_document: {
    label: (d) => 'Émettre ' + prochainDocument(d).nom,
    texte: () => 'La pièce prend un numéro, qui ne se réattribue jamais. L’étudiant est prévenu et la trouve dans sa page Documents.',
    jouer: (d, v) => issueGraduationDocument({ name: d.name, doc_type: prochainDocument(d).type, signatory: v.signature.signatory, on_behalf_of: v.signature.on_behalf_of }),
    fait: (d, r) => 'Document ' + r.document_number + ' émis' + (r.specimen ? ', en spécimen sans valeur' : '') + '. L’étudiant en est averti.' },
  // S2 — MANDAT-41, lot 6 (DEC-394, Q-40-22) : l'écran demande laquelle des pièces en vigueur, et pourquoi.
  revoke_graduation_document: {
    label: (d, v) => { const p = v?.piece && enVigueur(d).find((x) => x.type === v.piece); return p ? 'Révoquer : ' + p.kind.toLowerCase() : 'Révoquer un document'; },
    texte: () => 'Le document reste au registre et sa vérification publique le dira révoqué. La décision du jury et le statut de l’étudiant ne changent pas. '
      + 'Vous pourrez l’émettre de nouveau, sous un autre numéro.',
    jouer: (d, v) => revokeGraduationDocument({ name: d.name, doc_type: v.piece, reason: v.motif.trim() }),
    fait: (d, r) => 'Le document ' + ((d.documents || []).find((p) => p.registry === r.revoked)?.number || r.revoked) + ' est révoqué. L’étudiant en est averti.' },
  award_felicitations: {
    label: () => 'Attribuer les félicitations',
    texte: (d) => 'La moyenne ' + (d.annual_average >= 18 ? 'atteint' : 'n’atteint pas') + ' 18. Le système ne sait pas si le parcours est sans '
      + 'redoublement : le jury le vérifie.',
    jouer: (d) => awardFelicitations({ name: d.name }), fait: () => 'Félicitations du jury attribuées.' },
};

/** Le motif est dû si l'issue l'exige, ou pour diplômer un dossier non éligible (indulgence, Art. 46). */
export const motifDu = (issue, d) => !!issue && (issue.needs_reason || (issue.decision === 'Diplômé' && !d.eligible));

/** Les pièces en vigueur, que l'acte de révocation propose. */
export const enVigueur = (d) => (d.documents || []).filter((p) => p.registry && !p.revoked_on);

/** Les deux actes qui composent un jury. */
export const COMPOSE = ['open_graduation_jury', 'reopen_after_adjournment'];

/** Ce qui manque avant d'enregistrer, en une phrase ; vide si l'acte peut partir. */
export function manque(acte, d, v, issues) {
  if (acte === 'open_graduation_jury' || acte === 'reopen_after_adjournment') return v.manque;
  if (acte === 'issue_graduation_minutes') return v.seance && !v.bloque ? manqueALaSeance(d.jury.members, v.seance) : v.bloque || 'La séance se lit encore.';
  if (acte === 'revoke_graduation_document') return !v.piece ? 'Choisissez le document.' : v.motif.trim() ? '' : 'Le motif est obligatoire.';
  if (acte === 'issue_graduation_document') return v.signature?.pret ? '' : 'Dites qui signe la pièce.';   // S2 — MANDAT-41, lot 11 (DEC-395)
  if (acte !== 'decide_graduation') return '';
  const issue = issues.find((o) => o.decision === v.decision);
  if (!issue) return 'Choisissez la décision du jury.';
  if (motifDu(issue, d) && !v.motif.trim()) return 'Le motif est obligatoire.';
  return issue.needs_deadline && !v.delai ? 'Fixez le délai du complément.' : '';
}

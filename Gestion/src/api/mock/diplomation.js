// S1 — MANDAT-40, lot 19 : la diplomation simulée avec sa mémoire. Les lignes viennent de `fixtures-fin-de-cycle.js` ; un acte
// change la ligne, et la relecture le montre. Les règles copiées ici sont celles que l'écran doit savoir afficher en refus.
import { denied } from '../client.js';
import { graduationDossiers, mentionOf } from './fixtures-fin-de-cycle.js';
import { PERSONNES } from './jury.js';
import { signature } from './signataires.js';

let lignes = null;
const base = () => { lignes = lignes || structuredClone(graduationDossiers({}).dossiers); return lignes; };
const AUJOURDHUI = '2027-07-29';
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
export const trouver = (name) => base().find((d) => d.name === name) || refus('Dossier de diplomation introuvable : ' + name + '.');
const exiger = (roles, permis, m) => { if (!roles.some((r) => permis.includes(r))) throw denied(m); };
const INSTRUCTION = ['Education Manager', 'Gestionnaire académique'];

function actes(d, roles) {
  // S2 — MANDAT-41, lot 5 (DEC-392) : le directeur préside ; son représentant n'agit qu'une fois le jury ouvert.
  const directeur = roles.includes('Director');
  const preside = directeur || (!!d.representative && roles.includes('Directeur des Études'));
  const emet = roles.some((r) => ['Direction', 'Director'].includes(r));
  const examen = d.status === 'Brouillon' ? d.program.startsWith('L') && !d.atteste
    : (d.conditions || []).some((c) => c.label.startsWith('Examens nationaux') && !c.met);
  return [
    d.status === 'Brouillon' && roles.includes('Education Manager') && 'present_eligibility',
    d.status === 'Présenté' && directeur && 'open_graduation_jury',
    d.status === 'En jury' && preside && 'decide_graduation',
    d.status === 'En jury' && directeur && 'designate_representative',
    d.decision && preside && !d.minutes && 'issue_graduation_minutes',
    d.status === 'Ajourné' && directeur && d.minutes && 'reopen_after_adjournment',
    (d.status === 'Diplômé' || (d.status === 'Émis' && d.documents.some((x) => x.revoked_on))) && emet && 'issue_graduation_document',
    ['Diplômé', 'Émis'].includes(d.status) && emet && d.documents.some((x) => x.registry && !x.revoked_on) && 'revoke_graduation_document',
    ['Diplômé', 'Émis'].includes(d.status) && preside && !d.felicitations && !d.minutes && 'award_felicitations',
    examen && !['Diplômé', 'Émis', 'Non-attribué'].includes(d.status) && roles.some((r) => INSTRUCTION.includes(r)) && 'attest_national_exam',
  ].filter(Boolean);
}

export function lister(p, roles) {
  const src = graduationDossiers(p);
  if (p.__empty) return { ...src, can_create: roles.some((r) => INSTRUCTION.includes(r)) };
  const l = base().filter((d) => !p.status || d.status === p.status).map((d) => ({ ...d, available_acts: actes(d, roles) }));
  return { ...src, dossiers: l, count: base().length, eligible: base().filter((d) => d.presented && d.eligibility_met).length,
    decided: base().filter((d) => d.decision).length, can_create: roles.some((r) => INSTRUCTION.includes(r)) };
}

const statut = (d, status, status_label, plus = {}) => Object.assign(d, { status, status_label, ...plus });
export const ecrire = {
  create_graduation_dossier(p, roles) {
    exiger(roles, INSTRUCTION, 'Le dossier de diplomation est instruit par l’EM/GA.');
    const deja = base().find((d) => d.student === p.student_id && d.status !== 'Non-attribué');
    if (deja) refus('Cet étudiant a déjà un dossier de diplomation dans cette filière : ' + deja.name + ' (' + deja.status + '). Reprenez-le.');
    const name = 'GRAD-2027-000' + (41 + base().length);
    base().unshift({ ...structuredClone(base().find((d) => d.status === 'Brouillon') || base()[0]), name, student: p.student_id, student_name: p.student_id,
      status: 'Brouillon', status_label: 'Brouillon · éligibilité à présenter', presented: false, conditions: [], documents: [], atteste: false });
    return { name, status: 'Brouillon' };
  },
  attest_national_exam(p) {
    const d = trouver(p.name);
    d.atteste = true;
    d.conditions = d.conditions.map((c) => (c.label.startsWith('Examens') ? { ...c, met: true, value: 'Attestés le 29/07/2027' } : c));
    return { name: d.name, national_exam_attested: true };
  },
  present_eligibility(p) {
    const d = trouver(p.name);
    const met = !!d.atteste;
    statut(d, 'Présenté', 'Présenté ' + (met ? 'éligible' : 'non éligible') + ' · jury à ouvrir', { presented: true, eligible: met, eligibility_met: met,
      eligibility_as_of: AUJOURDHUI, annual_average: 13.4, conditions: [
        { label: 'Crédits du cursus acquis', value: '180 / 180', met: true, note: null },
        { label: 'Examens nationaux (Art. 45.1)', value: met ? 'Attestés' : 'Non attestés', met, note: null }] });
    return { name: d.name, status: d.status, eligibility_met: met, credits: '180/180' };
  },
  open_graduation_jury(p) {
    const d = trouver(p.name);
    const membres = JSON.parse(p.jury_members);
    if (membres.length < 3) refus('Art. 46 — le jury n’est pas complet.');
    statut(d, 'En jury', 'Au jury · ' + (d.eligible ? 'éligible' : 'non éligible'),
      { jury: { opened: true, members: membres.map((m) => ({ seat: m.seat, user: m.member_user, person: PERSONNES[m.member_user] || m.member_user })) } });
    return { name: d.name, status: d.status };
  },
  representer(p, r) { trouver(p.name).representative = r.representative ? { user: r.representative, person: r.representative_name, quality: r.quality } : null; return r; },
  decide_graduation(p) {
    const d = trouver(p.name);
    if (p.adjournment_deadline && p.adjournment_deadline < AUJOURDHUI) refus('Le délai du complément est déjà passé : choisissez une date à venir.');
    const diplome = p.decision === 'Diplômé';
    statut(d, p.decision, { 'Diplômé': 'Diplômé · émission à suivre', 'Ajourné': 'Ajourné · nouvelle présentation' }[p.decision] || 'Non attribué', {
      decision: p.decision, decided_on: AUJOURDHUI, decided_by_name: 'R. Dossou-Yovo', decision_reason: p.decision_reason || null,
      adjournment_deadline: p.adjournment_deadline || null, mention: diplome ? mentionOf(d.annual_average) : null,
      documents: diplome ? [{ kind: 'Attestation de réussite', type: 'attestation_reussite', due: '15 jours après la décision', registry: null },
        { kind: 'Diplôme', type: 'diplome', due: '3 mois, après l’attestation', registry: null }] : [] });
    return { name: d.name, status: d.status, mention: d.mention };
  },
  reopen_after_adjournment(p) {
    const d = trouver(p.name);
    if (!d.minutes) refus('Établissez d’abord le procès-verbal de la première séance.');
    const membres = JSON.parse(p.jury_members || '[]').map((m) => ({ seat: m.seat, user: m.member_user, person: PERSONNES[m.member_user] || m.member_user }));
    statut(d, 'En jury', 'Au jury · ' + (d.eligible ? 'éligible' : 'non éligible'), { decision: null, minutes: null, representative: null,
      ...(membres.length ? { jury: { opened: true, members: membres } } : {}) });
    return { name: d.name, status: d.status };
  },
  award_felicitations(p) {
    return Object.assign(trouver(p.name), { felicitations: true, felicitations_note: 'Acte du jury (Art. 49.1), le 29/07/2027.' });
  },
  issue_graduation_document(p) {
    const d = trouver(p.name);
    const i = p.doc_type === 'diplome' ? 1 : 0;
    const refait = d.documents[i].registry ? 10 : 0;
    d.documents[i] = { ...d.documents[i], registry: 'ADOC-2027-000' + (60 + i + refait), code: 'K7R2M9XA', issued_on: AUJOURDHUI, revoked_on: null, revocation_reason: null,
      number: (i ? 'DL' : 'AR') + '-2627-S000' + (33 + refait), specimen: true, document_uuid: 'simulacre-' + p.doc_type };
    if (i) statut(d, 'Émis', 'Diplômé · diplôme émis');
    return { name: d.name, issued: d.documents[i].registry, type: p.doc_type, status: d.status, document_number: d.documents[i].number, specimen: true, document_uuid: d.documents[i].document_uuid,
      ...signature(p) };
  },  // S2 — MANDAT-41, lot 6 (Q-40-22).
  revoke_graduation_document(p, roles) {
    exiger(roles, ['Direction', 'Director'], 'Art. 47 — un diplôme se révoque par qui l’émet : la Direction ou le directeur.');
    if (!String(p.reason || '').trim()) refus('Une révocation se motive : dites pourquoi ce document ne vaut plus.');
    const piece = trouver(p.name).documents.find((x) => x.type === p.doc_type && x.registry && !x.revoked_on) || refus('Aucun document de ce type n’est en vigueur sur ce dossier.');
    Object.assign(piece, { revoked_on: AUJOURDHUI, revocation_reason: p.reason.trim() });
    return { name: p.name, revoked: piece.registry, type: p.doc_type };
  },
};

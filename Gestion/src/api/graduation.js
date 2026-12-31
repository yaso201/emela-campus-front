/**
 * Grappe 10 · la diplomation.
 *
 * S1 — MANDAT-40, lot 19 : les actes ont leur écran (`views/diplomation/`). S2 — MANDAT-41, lot 8 : un dossier se
 * relit seul à son ouverture (`get_graduation_dossier`), sous la forme de la liste.
 *
 * ⚠️ QUATRE RÈGLES DU DOMAINE, toutes trahissables par un écran :
 *
 *   — L'ÉLIGIBILITÉ EST PRÉSENTÉE, JAMAIS DÉCIDÉE (Art. 45). Le jury reste
 *     souverain : il peut attribuer sur un dossier non éligible, par indulgence
 *     motivée. `eligible: false` est une pièce au dossier, pas un refus ;
 *   — LA MENTION EST UN DÉRIVÉ IMPOSÉ (Art. 49) : bornes exactes, aucun arrondi,
 *     absente sous 10,00. L'écran l'affiche, il ne la saisit jamais ;
 *   — L'ATTESTATION D'EXAMENS NATIONAUX EST UN INPUT TRACÉ, jamais un calcul. Elle
 *     ne se déduit d'aucune note : sans elle, la condition n'est pas remplie ;
 *   — LE CONSTAT EST RECALCULÉ AU MOMENT DE L'ACTE. Un constat affiché la veille
 *     n'engage pas la décision du lendemain.
 *
 * ⚠️ ET LE RENDU DES PARCHEMINS EST DIFFÉRÉ (`D-TEMPLATE-DIPLOME-01`) : l'acte au
 * registre et le NUMÉRO font foi. L'écran d'émission montre le numéro et le code de
 * vérification — pas un PDF. Promettre un document téléchargeable serait promettre
 * ce qui n'existe pas.
 */
import { call } from './client.js';

const GR = 'portal_app.api.academic.graduation.';

/* ─── Lectures ─────────────────────────────────────────────────────────── */

/**
 * 🟢 `list_graduation_dossiers(status?)` — staff. MANDAT-16 (X5, D-FRONT-DIPLOMATION-LECTURE-01) : le
 * serveur rend `dossiers` (ce que chaque dossier GARDE, les comptes avec leur nom, le jury DU dossier),
 * les décomptes, les issues et la règle du jury. L'écran lisait `items` sans adaptateur : il restait vide
 * en mode branché. L'adaptateur ne calcule rien : il range, et traduit le statut en pastille.
 */
const PILL = {
  Brouillon: 'a_instruire', 'Diplômé': 'valide', 'Émis': 'valide',
  'Ajourné': 'incomplete', 'Non-attribué': 'renvoyee',
};
const OUTCOME_KEY = { 'Diplômé': 'diplome', 'Ajourné': 'ajourne', 'Non-attribué': 'non_attribue' };

const avecPastille = (r) => ({ ...r, pill: PILL[r.status] || (r.eligible ? 'a_decider' : 'non_eligible') });

export function adaptGraduationList(d) {
  const src = d || {};
  return {
    ...src,
    items: (src.dossiers || []).map(avecPastille),
    outcomes: (src.outcomes || []).map((o) => ({ ...o, key: OUTCOME_KEY[o.decision] || o.decision })),
  };
}

// La borne du serveur : au-delà de 200 dossiers, l'écran dit combien manquent (`count`).
export const listGraduationDossiers = async (p) =>
  adaptGraduationList(await call('portal_app.api.academic.graduation.list_graduation_dossiers',
    { status: p && p.status, limit: 200 }));

export const getGraduationDossier = async (p) => avecPastille(await call(GR + 'get_graduation_dossier', { name: p.name }));

/* ─── Instruction ──────────────────────────────────────────────────────── */

/** 🟢 `graduation.create_graduation_dossier(student_id, program)` — EM, GA. ÉCRITURE. Sans filière : celle de l'étudiant. Un second dossier est refusé. */
export const createGraduationDossier = (p) => call(GR + 'create_graduation_dossier', { student_id: p.student_id, program: p.filiere });

/** 🟢 `graduation.attest_national_exam(name)` — EM, GA. ÉCRITURE. Une donnée saisie et tracée, jamais un calcul. */
export const attestNationalExam = (p) => call(GR + 'attest_national_exam', { name: p.name });

/** 🟢 `graduation.present_eligibility(name)` — EM. ÉCRITURE. Présenter n'est pas décider (Art. 45). */
export const presentEligibility = (p) => call(GR + 'present_eligibility', { name: p.name });

/* ─── Jury et décision ─────────────────────────────────────────────────── */

/** 🟢 `graduation.open_graduation_jury(name, jury_members)` — Director, qui préside (DEC-392). ÉCRITURE. `[{ seat, member_user }]` ; la composition (Art. 46) se vérifie au serveur. */
export const openGraduationJury = (p) => call(GR + 'open_graduation_jury', { name: p.name, jury_members: JSON.stringify(p.jury_members) });

/** 🟢 `graduation.decide_graduation(name, decision, decision_reason, adjournment_deadline)` — le président du jury ou son représentant. ÉCRITURE. Le constat est recalculé à l'acte. */
export const decideGraduation = (p) => call(GR + 'decide_graduation',
  { name: p.name, decision: p.decision, decision_reason: p.decision_reason, adjournment_deadline: p.adjournment_deadline });

/** 🟢 `graduation.revoke_graduation_document(name, doc_type, reason)` — qui émet (Direction, Director). ÉCRITURE. La pièce reste au registre ; elle s'émet de nouveau sous un autre numéro (S2 — MANDAT-41, lot 6, Q-40-22). */
export const revokeGraduationDocument = (p) => call(GR + 'revoke_graduation_document', { name: p.name, doc_type: p.doc_type, reason: p.reason });

/** 🟢 `graduation.reopen_after_adjournment(name, jury_members)` — Director. ÉCRITURE. Le dossier ajourné revient devant un jury, que l'on recompose. */
export const reopenAfterAdjournment = (p) => call(GR + 'reopen_after_adjournment', { name: p.name, jury_members: JSON.stringify(p.jury_members) });

/** 🟢 `graduation.award_felicitations(name)` — la présidence du jury. ÉCRITURE. Un acte du jury (Art. 49.1), jamais un seuil atteint. */
export const awardFelicitations = (p) => call(GR + 'award_felicitations', { name: p.name });

/** 🟢 `graduation.issue_graduation_document(name, doc_type)` — Direction, Director. ÉCRITURE. L'attestation, puis le diplôme ; un numéro n'est jamais réattribué. */
export const issueGraduationDocument = (p) => call(GR + 'issue_graduation_document', { name: p.name, doc_type: p.doc_type });

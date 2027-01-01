/**
 * MANDAT-16 (L4-E, E4) · les reliquats d'UE — passage avec reliquats (Art. 33.3), passage conditionnel (Art. 33.4),
 * session supplémentaire (Art. 30.2). DEC-370 : la scolarité (GA) prescrit après le jury ; le responsable de la
 * scolarité (EM) saisit le résultat ; la direction (DE ou Direction) le valide, jamais la personne qui l'a saisi ;
 * l'échéance passée, la direction prononce la conséquence par un acte.
 *
 * L'écran ne garde aucune machine : chaque reliquat porte `available_acts` (et `blocked_acts`, avec la phrase de la
 * garde), rendus par le serveur pour le lecteur.
 */
import { call, uploadFile } from './client.js';

const U = 'portal_app.api.academic.ue_debt.';

export const listDebts = (p) => call(U + 'list_debts', { academic_year: p && p.year, status: p && p.status });
/** S2 — MANDAT-41, lot 8 : un reliquat seul, sous la forme de la liste. */
export const getDebt = (p) => call(U + 'get_debt', { name: p.name });
export const listDebtCandidates = (p) => call(U + 'list_debt_candidates', { deliberation: p.deliberation });
// Revue du lot 7 : les jurys CLOS qui portent un PRE ou un PCO, sous la garde des lectures des reliquats — la liste
// générique des délibérations (`deliberation.list_deliberations`) n'est pas ouverte au gestionnaire académique.
export const listDebtDeliberations = (p) => call(U + 'list_debt_deliberations', { academic_year: p && p.year });
export const prescribeDebt = (p) => call(U + 'prescribe_debt', p);
export const withdrawDebt = (p) => call(U + 'withdraw_debt', p);
export const recordDebtResult = (p) => call(U + 'record_debt_result', p);
export const validateDebtResult = (p) => call(U + 'validate_debt_result', p);
export const returnDebtResult = (p) => call(U + 'return_debt_result', p);
export const pronounceDebtConsequence = (p) => call(U + 'pronounce_debt_consequence', p);

/**
 * La pièce justificative se DÉPOSE avant la saisie (deux temps, patron Frappe) : le dépôt rend l'adresse du fichier,
 * privé ; la saisie la porte (`evidence`). Le serveur refuse une adresse qu'il ne connaît pas.
 */
export const uploadEvidence = async (file) => {
  const f = await uploadFile(file);
  return f && f.file_url;
};

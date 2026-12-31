/**
 * Grappe 9 · les demandes de documents.
 *
 * 🟢 LECTURE DE FILE APPARIÉE (stabilisation §4) sur document_requests ;
 * le détail et les actes restent MARQUÉS ROUGES par bloc — nommés au handoff.
 * L'avertissement d'origine (« Cherché `document_request`, `transcript`,
 * `attestation`, `verification_code` dans la surface d'appel : aucune
 * correspondance. Les noms sont formés par analogie et nommés dans
 * `handoff-gestion/releve-grappes-8-11.md`.
 *
 * ⚠️ TROIS EXIGENCES QUI VIENNENT DE LA CONCEPTION, pas de l'écran :
 *
 *   — le CATALOGUE est restreint au sous-ensemble demandable, et il dit pourquoi
 *     un type n'en fait pas partie. Le diplôme et l'attestation de réussite sont
 *     émis par la diplomation : `requestable: false` n'est pas un droit manquant ;
 *   — AUCUN EXEMPLAIRE. Il n'y a rien à compter ni à retirer : un document porte
 *     un code de vérification publique et se télécharge autant de fois que
 *     nécessaire ;
 *   — le CODE NAÎT DE L'ÉMISSION. Le serveur doit rendre `verification_code: null`
 *     avant l'acte. Le pré-calculer le ferait lire comme une pièce du dossier, et
 *     un agent l'aurait communiqué avant qu'il n'existe.
 */
import { call } from './client.js';

/**
 * 🟢 Apparié — document_requests.list_document_requests(status).
 *
 * ⚠️ Le retour porte `issuable` ET `blocked_reason` par demande. C'est ce que
 * l'étudiant ne pouvait pas voir : l'état de délibération sur lequel repose
 * l'émission. Un `issuable` seul obligerait l'agent à chercher ailleurs pourquoi.
 */
/** 🟢 Apparié (stabilisation §4) — document_requests.list_document_requests(status). */
export const listDocumentRequests = (p) =>
  call('portal_app.api.academic.document_requests.list_document_requests',
    { status: p && p.status });

/** 🔴 M (RF-G-01 S-1, ACCEPTÉ pour BACK-G-01) — la lecture unitaire staff d'une
 *  demande n'existe pas au serveur (seules la liste et la vue étudiante existent).
 *  Clé nue conservée à dessein : le simulacre la sert, le branchement attendra
 *  la fonction. */
export const getDocumentRequest = (p) => call('get_document_request', p);

/**
 * S2 — MANDAT-41, lot 4 : `fulfill_document_request(name, signatory, on_behalf_of)` ; le retour porte le numéro et le code.
 * 🟢 Traduit RF-G-01 : l'acte serveur est `fulfill_document_request(name)` — EM.
 * Rend {request, status: 'Émise', issued_document}. ⚠️ Arbitrage A3 : le code de
 * vérification NAÎT de l'émission et MANQUE au retour (S-3 accepté, BACK-G-01) —
 * l'écran affiche le code s'il est présent, sinon « code de vérification non
 * disponible », jamais un champ vide silencieux.
 */
export const emitDocument = (p) =>
  call('portal_app.api.academic.document_requests.fulfill_document_request', p);

/**
 * 🟢 MANDAT-14 (G-M4, Q10) — `refuse_document_request(name, *, refusal_category, refusal_reason)` : la catégorie
 * vient du vocabulaire du SERVEUR (`refusal_categories` de la liste : clé, libellé, reformulable, exemples) ;
 * le motif est obligatoire (« Un refus SE MOTIVE »).
 *
 * ⚠️ La distinction voyage jusqu'au serveur : « prématurée » dit à l'étudiant qu'il pourra reformuler,
 * « irrecevable » dit que non. Les confondre laisse quelqu'un attendre indéfiniment, ou renoncer à tort.
 */
export const refuseDocumentRequest = (p) =>
  call('portal_app.api.academic.document_requests.refuse_document_request',
    { name: p && p.name, refusal_category: p && p.refusal_category, refusal_reason: p && p.refusal_reason });

// S1 — MANDAT-40, lot 28 (T4-09).
/** 🟢 `academic_documents.revoke_document(document_uuid, reason)`. ÉCRITURE. Le motif est obligatoire ; la scolarité seule, et
 *  jamais sur un diplôme ni une attestation de réussite (Art. 47). */
export const revokeDocument = (p) =>
  call('portal_app.api.academic.academic_documents.revoke_document', { document_uuid: p.document_uuid, reason: p.reason });

// S1 — MANDAT-40, lot 31 (T4-05).
/** 🟢 `academic_documents.get_my_documents(student_id)`. Les documents officiels d'un étudiant ; la scolarité lit ceux de tous. */
export const listStudentDocuments = (p) =>
  call('portal_app.api.academic.academic_documents.get_my_documents', { student_id: p.student_id });

/** 🟢 `academic_documents.issue_document(student_id, document_type, signatory, on_behalf_of)`. ÉCRITURE. Le certificat de scolarité ; une
 *  pièce valable de la même année est rendue telle quelle (`already_exists`). S2 — MANDAT-41, lot 4 : signé par la personne choisie. */
export const issueCertificate = (p) =>
  call('portal_app.api.academic.academic_documents.issue_document', { student_id: p.student_id, document_type: 'attestation_scolarite',
    signatory: p.signatory ?? null, on_behalf_of: p.on_behalf_of ?? null });

// S2 — MANDAT-41, lot 4 (DEC-395).
/** 🟢 `documents.signatories.get_issuance_options(document_type)`. Qui peut signer cette pièce aujourd'hui, celui par défaut, les délégués,
 *  et si elle sort en spécimen. */
export const getIssuanceOptions = (p) =>
  call('portal_app.api.documents.signatories.get_issuance_options', { document_type: p.document_type });

/** 🟢 `documents.signatories.list_signatories()`. La liste des signataires, avec leur état du jour et les pièces sans signataire par défaut. */
export const listSignatories = () => call('portal_app.api.documents.signatories.list_signatories', {});

/** 🟢 `documents.signatories.save_signatory(values, name)`. ÉCRITURE. Le Directeur seul ; aucune pièce déjà émise ne change. */
export const saveSignatory = (p) => call('portal_app.api.documents.signatories.save_signatory', { values: p.values, name: p.name ?? null });

/** 🟢 `academic_documents.get_document_pdf(document_uuid)`. Un fichier : le navigateur l'ouvre, `call` ne le lit pas. */
export const lienPdf = (uuid) => '/api/method/portal_app.api.academic.academic_documents.get_document_pdf?document_uuid=' + encodeURIComponent(uuid);

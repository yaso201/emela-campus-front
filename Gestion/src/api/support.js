/** S2 — MANDAT-41, lot 6 (DEC-394, Q-39-19) — les demandes de support, pour les services qui y répondent.
 *  Serveur : `portal_app.api.helpdesk.file_support`. Chacun ne lit que les demandes de ses services (annuaire). */
import { call } from './client.js';

const FS = 'portal_app.api.helpdesk.file_support.';

export const listSupportQueue = (p = {}) => call(FS + 'list_support_queue', { view: p.view || 'a_traiter' });
export const getSupportItem = (p) => call(FS + 'get_support_item', { name: p.name });
/** ÉCRITURE. La demande passe « En cours ». */
export const takeSupportRequest = (p) => call(FS + 'take_support_request', { name: p.name });
/** ÉCRITURE. La réponse part au demandeur, qui en est averti. */
export const answerSupportRequest = (p) => call(FS + 'answer_support_request', { name: p.name, response: p.response });
/** ÉCRITURE. Un autre service la reçoit ; le mot reste entre services. */
export const transferSupportRequest = (p) => call(FS + 'transfer_support_request', { name: p.name, service: p.service, note: p.note });

/* Lot 7 (D27) — l'annuaire : quels services on peut contacter, qui y répond, sous quel délai. L'administration technique le règle.
 * Serveur : `portal_app.api.helpdesk.annuaire_support`. */
const AS = 'portal_app.api.helpdesk.annuaire_support.';
export const getSupportDirectory = () => call(AS + 'get_support_directory', {});
/** ÉCRITURE. Crée un service (sans `name`) ou règle un service ; la fiche s'écrit entière. */
export const saveSupportService = (p) => call(AS + 'save_support_service', { values: p.values, name: p.name, seen_modified: p.seen_modified });

/** S2 — MANDAT-42, lot 3 (DEC-390, V5 et V6) — les questions des vérificateurs [responsable de la scolarité, gestionnaire].
 *  Serveur : `portal_app.api.external.verification_reviews`. */
import { call } from './client.js';

const VR = 'portal_app.api.external.verification_reviews.';

export const listReviews = (p = {}) => call(VR + 'list_reviews', { closed: p.closed ? 1 : 0 });
export const getReview = (p) => call(VR + 'get_review', { name: p.name });
export const answerReview = (p) => call(VR + 'answer_review', { name: p.name, conforme: p.conforme ? 1 : 0, motif: p.motif });

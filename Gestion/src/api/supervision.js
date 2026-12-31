/** S2 — MANDAT-42, lot 1 (DEC-397) — la supervision des intégrations [System Manager].
 *  Serveur : `portal_app.api.integrations.supervision`. Une relance rend le flux relu, avec le passage qu'elle a écrit. */
import { call } from './client.js';

const SUP = 'portal_app.api.integrations.supervision.';

export const getSupervision = () => call(SUP + 'get_supervision', {});
export const getSupervisionFlux = (p) => call(SUP + 'get_supervision_flux', { cle: p.cle });
export const relancerFlux = (p) => call(SUP + 'relancer_flux', { cle: p.cle, reference: p.reference ?? null });

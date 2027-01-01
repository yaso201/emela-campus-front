/** S2 — MANDAT-42, lot 6 (D28) — les systèmes autorisés, leur clé, et les accès aux boîtiers sans réseau [System Manager].
 *  Serveur : `portal_app.api.external.clients`. Une clé, un secret ou un code ne sort que dans la réponse de l'acte qui le crée. */
import { call } from './client.js';

const ACCES = 'portal_app.api.external.clients.';

export const getExternalClients = () => call(ACCES + 'get_external_clients', {});
export const createExternalClient = (p) => call(ACCES + 'create_external_client', { nom: p.nom, code: p.code, droits: p.droits, source: p.source, filiere: p.filiere, limite: p.limite });
export const changeExternalClientKey = (p) => call(ACCES + 'change_external_client_key', { code: p.code, motif: p.motif });
export const setExternalClientActive = (p) => call(ACCES + 'set_external_client_active', { code: p.code, actif: p.actif, motif: p.motif });
export const getOfflineAccess = () => call(ACCES + 'get_offline_access', {});
export const grantOfflineAccess = (p) => call(ACCES + 'grant_offline_access', { genre: p.genre, sujet: p.sujet, boitier: p.boitier, renouveler: p.renouveler ?? 0 });
export const revokeOfflineAccess = (p) => call(ACCES + 'revoke_offline_access', { genre: p.genre, name: p.name });

/** S2 — MANDAT-42, lot 7 (D29). Des fichiers, sous la même garde : le navigateur les ouvre, `call` ne les lit pas. */
export const lienDocumentation = '/api/method/portal_app.external.openapi.swagger_ui.serve';
export const lienFichierOpenApi = '/api/method/portal_app.external.openapi.swagger_ui.spec';

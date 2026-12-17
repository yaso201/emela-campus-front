// Self-service/src/utils/refus.js — LE DÉCODAGE COMMUN des refus du serveur, hors présences (MANDAT-24, E5).
//
// Un refus se dit en UNE PHRASE française : jamais `_server_messages` brut, jamais `exc` ni `exception` (la trace
// Python), jamais un JSON, jamais « HTTP 500 » ni le « Failed to fetch » du navigateur.
//
// La règle est celle des pages de présences (`components/attendance/api.js`, MANDAT-18), lue et non modifiée : les
// mêmes phrases, les mêmes types, le même filtre « technique ». Deux écarts seulement, et voulus :
//   - le 5xx a une phrase GÉNÉRIQUE (celle des présences nomme « le service des présences ») ;
//   - un appelant peut donner sa phrase pour un statut (`overrides`) : le 401 de `update_password` est un refus métier
//     (« Incorrect password », `frappe/auth.py`), pas une session expirée.
// `tests/l4i-erreurs.mjs` prouve que les deux décodeurs rendent la même phrase sur une grille de réponses de Frappe.
//
// Trois entrées pour les appelants :
//   - `fetchWithRefusal(url, init)` : le `fetch` du navigateur ; son échec (le réseau, avant toute réponse) devient un
//     `Refus` qui porte la phrase du réseau. La détection tient à la place de l'échec, jamais à son texte (« Failed to
//     fetch », « Load failed », « NetworkError… » selon le navigateur).
//   - `refusFromResponse(response, overrides)` : la réponse refusée, lue une fois (un corps non JSON vaut `{}`).
//   - `refusFromPayload(status, payload, overrides)` : quand l'appelant a déjà lu le corps ; `isRefusalPayload(payload)`
//     dit si un corps rendu en 2xx porte malgré tout une exception.

export const PHRASES = {
  401: 'Votre session a expiré : reconnectez-vous pour continuer.',
  403: 'Votre compte n’a pas le droit de faire cette action.',
  404: 'Cette action n’existe pas sur le serveur.',
  429: 'Trop de tentatives en peu de temps : réessayez dans quelques minutes.',
  500: 'Le service est momentanément indisponible : réessayez plus tard.',
  reseau: 'Le serveur ne répond pas : vérifiez votre connexion, puis réessayez.',
  // Un autre refus (400, 409, 413, 417…) sans phrase du serveur : il n'est pas un défaut de droit (403).
  refus: 'Le serveur a refusé cette action : vérifiez la saisie, puis réessayez.',
  // Audit G4 (B4) : un 2xx au corps illisible (la page d'un portail captif ou d'un mandataire) : rien ne dit que l'action
  // a abouti.
  illisible: 'La réponse du serveur n’a pas pu être lue : rien ne confirme que l’action a abouti. Rechargez la page pour vérifier.',
};

// Les refus de Frappe dont le message est anglais, ou nomme un type de document, se disent selon leur type.
const PAR_TYPE = {
  DoesNotExistError: 'Ce que vous cherchez n’existe pas ou plus : rechargez la page, puis réessayez.',
  TimestampMismatchError: 'Ce document a changé depuis son ouverture : rechargez la page, puis refaites l’action.',
  DuplicateEntryError: 'Cet élément existe déjà : rechargez la page pour le voir.',
  CSRFTokenError: 'Votre session a changé : rechargez la page, puis refaites l’action.',
};
// Un refus de droit garde la phrase française du serveur ; ses messages anglais connus prennent la nôtre (403).
const DROIT_ANGLAIS = /^(Not permitted|Insufficient Permission|No permission|You do not have enough permissions)/i;

const TECHNIQUE = /Traceback|frappe\.exceptions|Exception:|File "|\{.*"exc/;

/** Un refus du serveur, porté par sa phrase. `category` garde le classement de `useFrappeCall` (auth, forbidden). */
export class Refus extends Error {
  constructor(sentence, { status = 0, kind = 'refus' } = {}) {
    super(sentence);
    this.name = 'Refus';
    this.status = status;
    this.kind = kind;
    this.category = kind === 'reseau' ? 'network'
      : status === 401 ? 'auth'
        : status === 403 ? 'forbidden'
          : 'error';
  }
}

function sansBalises(text) {
  return String(text)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function messagesDuServeur(payload) {
  const raw = payload?._server_messages;
  if (!raw) return [];
  let list = raw;
  try {
    if (typeof list === 'string') list = JSON.parse(list);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      try {
        const parsed = typeof item === 'string' ? JSON.parse(item) : item;
        return typeof parsed === 'string' ? parsed : parsed?.message;
      } catch {
        return item;
      }
    })
    .filter((m) => typeof m === 'string' && m.trim())
    .map(sansBalises);
}

/** La phrase d'un refus, à partir du statut HTTP et du corps rendu par Frappe. Jamais vide, jamais technique. */
export function refusalSentence(status, payload, overrides = {}) {
  if (overrides && typeof overrides[status] === 'string') return overrides[status];
  if (status === 429) return PHRASES[429];
  if (status === 401) return PHRASES[401];
  if (PAR_TYPE[payload?.exc_type]) return PAR_TYPE[payload.exc_type];
  const uniques = [...new Set(messagesDuServeur(payload))]
    .filter((m) => !TECHNIQUE.test(m))
    .filter((m) => !(payload?.exc_type === 'PermissionError' && DROIT_ANGLAIS.test(m)));
  if (!uniques.length && payload?.exc_type === 'PermissionError') return PHRASES[403];
  if (uniques.length) return uniques.join(' ');
  if (status >= 500) return PHRASES[500];
  return PHRASES[status] || PHRASES.refus;
}

/** Un corps rendu en 2xx qui porte malgré tout une exception de Frappe. */
export function isRefusalPayload(payload) {
  return Boolean(payload && typeof payload === 'object' && (payload.exc || payload.exc_type || payload.exception));
}

/** Le refus d'un corps déjà lu. */
export function refusFromPayload(status, payload, overrides = {}) {
  return new Refus(refusalSentence(status, payload, overrides), { status });
}

/**
 * Le corps d'une réponse, lu une fois : un JSON, ou `{}` pour un échec (la page HTML d'un 502 ne s'affiche jamais : la
 * phrase vient du statut). Un SUCCÈS illisible (2xx, corps vide ou non JSON, hors 204) lève un `Refus` : il ne passe
 * jamais pour un succès (audit G4, B4).
 */
export async function readPayload(response) {
  const illisible = () => {
    if (response.ok && response.status !== 204) {
      throw new Refus(PHRASES.illisible, { status: response.status });
    }
    return {};
  };
  let text = '';
  try {
    text = await response.text();
  } catch {
    return illisible();
  }
  if (!text) return illisible();
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : illisible();
  } catch {
    return illisible();
  }
}

/** Le refus d'une réponse non `ok`. Rend l'erreur (l'appelant la lève : `throw await refusFromResponse(…)`). */
export async function refusFromResponse(response, overrides = {}) {
  return refusFromPayload(response.status, await readPayload(response), overrides);
}

/** Le `fetch` du navigateur ; l'échec du réseau, avant toute réponse, devient un `Refus` qui porte sa phrase. */
export async function fetchWithRefusal(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    throw new Refus(PHRASES.reseau, { kind: 'reseau' });
  }
}

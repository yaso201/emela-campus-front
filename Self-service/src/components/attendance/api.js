// Self-service/src/components/attendance/api.js — L'APPELANT UNIQUE des pages de présences (MANDAT-18, E4).
//
// Un refus du serveur se dit en UNE PHRASE française : jamais `_server_messages` brut, jamais `exc`, jamais un JSON.
// Décodé ici : `_server_messages` (une liste JSON de messages JSON, Frappe), le corps d'une exception, 401 (session),
// 403 (droit), 417 (refus métier), 429 (trop de tentatives : le message du cadre est en anglais, la phrase est la nôtre),
// 5xx et l'absence de réseau. Les pages de présences et `TeacherPinForm.vue` l'emploient toutes ;
// `tests/l4f-refus.mjs` refuse une page de présences qui afficherait autre chose.

export class AttendanceRefusal extends Error {
  constructor(sentence, { status = 0, kind = 'refus' } = {}) {
    super(sentence);
    this.name = 'AttendanceRefusal';
    this.status = status;
    this.kind = kind;
  }
}

const SENTENCES = {
  401: 'Votre session a expiré : reconnectez-vous pour continuer.',
  403: 'Votre compte n’a pas le droit de faire cette action.',
  404: 'Cette action n’existe pas sur le serveur.',
  429: 'Trop de tentatives en peu de temps : réessayez dans quelques minutes.',
  500: 'Le service des présences est momentanément indisponible : réessayez plus tard.',
  reseau: 'Le serveur ne répond pas : vérifiez votre connexion, puis réessayez.',
  // Un autre refus (400, 409, 413…) sans phrase du serveur : il n'est pas un défaut de droit (403).
  refus: 'Le serveur a refusé cette action : vérifiez la saisie, puis réessayez.',
};

// Revue AC-19 = CR-15 (bas) : les refus de Frappe dont le message est anglais, ou nomme un type de document
// (« Attendance Session ATT-… introuvable »), se disent par une phrase à nous, selon leur type (`exc_type`).
const PAR_TYPE = {
  DoesNotExistError: 'Ce que vous cherchez n’existe pas ou plus : rechargez la page, puis réessayez.',
  TimestampMismatchError: 'Ce document a changé depuis son ouverture : rechargez la page, puis refaites l’action.',
  DuplicateEntryError: 'Cet élément existe déjà : rechargez la page pour le voir.',
  CSRFTokenError: 'Votre session a changé : rechargez la page, puis refaites l’action.',
};
// Un refus de droit garde la phrase française du serveur ; ses messages anglais connus prennent la nôtre (403).
const DROIT_ANGLAIS = /^(Not permitted|Insufficient Permission|No permission|You do not have enough permissions)/i;

const TECHNIQUE = /Traceback|frappe\.exceptions|Exception:|File "|\{.*"exc/;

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

// MANDAT-28 (D-PRESENCE-FINITIONS-ECRAN-01, AC-23) : la phrase du 401 propose de se reconnecter. L'appelant signale
// la session expirée par un événement de la fenêtre ; la porte des pages de présences (`AttendancePageGate.vue`)
// l'écoute et montre « Se reconnecter », qui ramène à la page ouverte après la connexion (la convention de
// `composables/useAuth.js`, `reconnect`).
export const SESSION_EXPIREE = 'lanem:presences-session-expiree';

/** Vrai quand la phrase est celle d'une session expirée (401). */
export function estSessionExpiree(phrase) {
  return phrase === SENTENCES[401];
}

/**
 * La porte montre « Se reconnecter » : un appel a signalé la session expirée pendant qu'elle était montée
 * (`signalee`), ou les droits des présences ont été refusés par un 401 avant qu'elle le soit. Le routeur attend ces
 * droits avant de charger la porte, et son événement part alors sans personne pour l'entendre (revue G5, lot front 1).
 */
export function sessionExpireeALaPorte(acces, signalee = false) {
  return !!signalee || (acces?.status === 'error' && estSessionExpiree(acces?.error));
}

/** L'adresse de la connexion, qui ramène ensuite à la page ouverte. */
export function adresseDeReconnexion(loc = globalThis.window?.location) {
  const ici = loc ? `${loc.pathname || ''}${loc.search || ''}${loc.hash || ''}` || '/' : '/';
  return `/emela/login?redirect-to=${encodeURIComponent(ici)}`;
}

function signalerSessionExpiree() {
  const fenetre = globalThis.window;
  if (typeof fenetre?.dispatchEvent !== 'function' || typeof globalThis.CustomEvent !== 'function') return;
  fenetre.dispatchEvent(new globalThis.CustomEvent(SESSION_EXPIREE));
}

/** La phrase d'un refus, à partir du statut HTTP et du corps rendu par Frappe. Jamais vide, jamais technique. */
export function refusalSentence(status, payload) {
  if (status === 429) return SENTENCES[429];
  if (status === 401) return SENTENCES[401];
  if (PAR_TYPE[payload?.exc_type]) return PAR_TYPE[payload.exc_type];
  const uniques = [...new Set(messagesDuServeur(payload))]
    .filter((m) => !TECHNIQUE.test(m))
    .filter((m) => !(payload?.exc_type === 'PermissionError' && DROIT_ANGLAIS.test(m)));
  if (!uniques.length && payload?.exc_type === 'PermissionError') return SENTENCES[403];
  if (uniques.length) return uniques.join(' ');
  if (status >= 500) return SENTENCES[500];
  return SENTENCES[status] || SENTENCES.refus;
}

function corps(params) {
  const form = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (typeof value === 'object') {
      form.append(key, JSON.stringify(value));
      return;
    }
    if (String(value).trim() === '') return;
    form.append(key, value);
  });
  return form.toString();
}

/** Appelle `/api/method/<method>` ; rend `message`, ou lève un `AttendanceRefusal` qui porte la phrase. */
export async function callAttendanceApi(method, params = {}) {
  let response;
  try {
    response = await fetch(`/api/method/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Frappe-CSRF-Token': window.csrf_token || '',
        Accept: 'application/json',
      },
      body: corps(params),
      credentials: 'same-origin',
    });
  } catch {
    throw new AttendanceRefusal(SENTENCES.reseau, { kind: 'reseau' });
  }
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = {};
    }
  }
  if (!response.ok) {
    if (response.status === 401) signalerSessionExpiree();
    throw new AttendanceRefusal(refusalSentence(response.status, payload), {
      status: response.status, kind: response.status === 401 ? 'session' : 'refus',
    });
  }
  return Object.prototype.hasOwnProperty.call(payload, 'message') ? payload.message : null;
}

/**
 * Dépose une pièce PRIVÉE (justificatif, scan papier) et rend son adresse `/private/files/…`.
 * `attachTo` ({ doctype, docname }), facultatif : la pièce est aussi jointe à ce document (le scan d'une feuille
 * papier à sa séance, lisible au Desk).
 */
export async function uploadPrivateFile(file, attachTo = {}) {
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('is_private', '1');
  if (attachTo.doctype && attachTo.docname) {
    form.append('doctype', attachTo.doctype);
    form.append('docname', attachTo.docname);
  }
  let response;
  try {
    response = await fetch('/api/method/upload_file', {
      method: 'POST',
      headers: { 'X-Frappe-CSRF-Token': window.csrf_token || '', Accept: 'application/json' },
      body: form,
      credentials: 'same-origin',
    });
  } catch {
    throw new AttendanceRefusal(SENTENCES.reseau, { kind: 'reseau' });
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.message?.file_url) {
    // MANDAT-28 (revue G5, lot entier) : un dépôt refusé par un 401 le signale aussi à la porte (AC-23).
    if (response.status === 401) signalerSessionExpiree();
    throw new AttendanceRefusal(refusalSentence(response.status || 500, payload), {
      status: response.status, kind: response.status === 401 ? 'session' : 'refus',
    });
  }
  return { file_url: payload.message.file_url, file_name: payload.message.file_name || file.name };
}

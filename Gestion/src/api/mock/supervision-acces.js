/** S2 — MANDAT-42, lot 6 — simulacre de `portal_app.api.external.clients`, à la forme du serveur, avec sa mémoire. Aucune vraie clé. */
const ilYA = (j) => new Date(Date.now() - j * 864e5).toISOString().slice(0, 19).replace('T', ' ');
const DROITS = [
  ['allow_attendance_sync', 'Lire le planning, envoyer les présences'],
  ['allow_attendance_identity_export', 'Lire la liste des étudiants et des enseignants, pour les présences'],
  ['allow_catalog_read', 'Lire les filières, les niveaux et les cours'],
  ['allow_student_read', 'Lire les étudiants'],
  ['allow_enrollment_read', 'Lire les inscriptions'],
  ['allow_isep_export', 'Lire l’export ISEP'],
  ['allow_personal_data', 'Lire aussi le nom et la date de naissance d’une personne qui l’accepte'],
  ['allow_identity_inbound', 'Envoyer des identités'],
].map(([cle, libelle]) => ({ cle, libelle }));
const SOURCES = [{ cle: 'benin_hr', libelle: 'La gestion (personnel)' }, { cle: 'admission', libelle: 'L’admission (étudiants)' }];
const FILIERES = [{ name: 'LIS', program_name: 'Licence Informatique et Systèmes' }, { name: 'PRE', program_name: 'Cycle préparatoire' }];
const fiche = (nom, code, droits, plus = {}) => ({ code, nom, actif: 1, indice: '…demo', cle_du: ilYA(20), a_changer: 0, limite: 60, droits, filiere: null, source: null, dernier_appel: ilYA(0.1), echecs: 0, ...plus });

const CLIENTS = [
  fiche('Boîtier du bâtiment A', 'boitier-a', [DROITS[0].libelle, DROITS[1].libelle], { cle_du: ilYA(200), a_changer: 1 }),
  fiche('Gestion du personnel', 'gestion-personnel', [DROITS[7].libelle], { source: SOURCES[0].libelle, echecs: 2 }),
  fiche('Portail de l’ISEP', 'portail-isep', [DROITS[5].libelle], { actif: 0, filiere: 'PRE', dernier_appel: null }),
];
const ACCES = [
  { name: 'AOC-1', genre: 'personne', sujet: 'surveillance@example.com', nom: 'Rachidatou Exemple', boitier: 'boitier-a', actif: 1, expire: 0, expire_le: null, depuis: ilYA(12) },
  { name: 'TOP-1', genre: 'enseignant', sujet: 'ENS-0001', nom: 'Awa Exemple', boitier: 'boitier-a', actif: 0, expire: 0, expire_le: null, depuis: ilYA(90) },
];
const ENSEIGNANTS = [{ code: 'ENS-0001', nom: 'Awa Exemple' }, { code: 'ENS-0002', nom: 'Bio Exemple' }];

let n = 0;
const neuf = (quoi) => `${quoi}-de-demonstration-${++n}`;
const lire = (code) => { const c = CLIENTS.find((x) => x.code === code); if (!c) throw new Error('Ce système n’existe pas.'); return c; };
const exige = (v, message) => { if (!String(v || '').trim()) throw new Error(message); };

export const getExternalClients = () => ({ clients: CLIENTS.map((c) => ({ ...c })), droits: DROITS, sources: SOURCES, filieres: FILIERES, age_max: 183 });
export function createExternalClient({ nom, code, droits, source, filiere, limite }) {
  if (CLIENTS.some((c) => c.code === code)) throw new Error(`Le code « ${code} » est déjà pris.`);
  const c = fiche(nom, code, DROITS.filter((d) => droits.includes(d.cle)).map((d) => d.libelle), { cle_du: ilYA(0), dernier_appel: null, limite, filiere,
    source: SOURCES.find((s) => s.cle === source)?.libelle || null });
  CLIENTS.push(c);
  return { ...c, cle: neuf('cle') };
}
export function changeExternalClientKey({ code, motif }) {
  exige(motif, 'Dites pourquoi la clé change.');
  return { ...Object.assign(lire(code), { cle_du: ilYA(0), a_changer: 0 }), cle: neuf('cle') };
}
export function setExternalClientActive({ code, actif, motif }) {
  exige(motif, 'Dites pourquoi.');
  return { ...Object.assign(lire(code), { actif }) };
}
export const getOfflineAccess = () => ({ acces: ACCES.map((a) => ({ ...a })).sort((a, b) => b.actif - a.actif), enseignants: ENSEIGNANTS, boitiers: ['boitier-a', 'boitier-b'] });
export function grantOfflineAccess({ genre, sujet, boitier, renouveler }) {
  let a = ACCES.find((x) => x.genre === genre && x.sujet === sujet && x.boitier === boitier);
  if (a && !renouveler) throw new Error('Cette personne a déjà un accès à ce boîtier : renouvelez-le.');
  if (!a) { a = { name: 'ACC-' + (ACCES.length + 1), genre, sujet, nom: ENSEIGNANTS.find((e) => e.code === sujet)?.nom || sujet, boitier }; ACCES.push(a); }
  Object.assign(a, { actif: 1, expire: 0, expire_le: null, depuis: ilYA(0) });
  return { name: a.name, genre, boitier, secret: genre === 'personne' ? neuf('secret') : '000000' };
}
export function revokeOfflineAccess({ genre, name }) {
  const a = ACCES.find((x) => x.genre === genre && x.name === name);
  if (!a) throw new Error('Cet accès n’existe pas.');
  a.actif = 0;
  return { name, actif: 0 };
}

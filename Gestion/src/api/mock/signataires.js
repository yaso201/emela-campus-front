/** S2 — MANDAT-41, lot 4 — simulacre de `portal_app.api.documents.signatories`, à la forme du serveur, avec sa mémoire. */
const JOUR = '2026-09-10';
const TITRES = { attestation_scolarite: 'Certificat de scolarité', releve_officiel_semestriel: 'Relevé de notes semestriel', releve_annuel: 'Relevé de notes annuel',
  attestation_reussite: 'Attestation de réussite', diplome: 'Diplôme', supplement_diplome: 'Supplément au diplôme' };
const refuser = (m, status = 417) => { throw Object.assign(new Error(m), { status, code: status === 403 ? 'PERMISSION_DENIED' : undefined }); };
const pieces = (types, defauts = []) => types.map((t) => ({ document_type: t, is_default: defauts.includes(t) }));
const liste = [
  { name: 'SIG-00001', person_name: 'Dossa SPÉCIMEN', quality: 'Le Directeur', valid_from: '2026-01-01', valid_until: null, can_sign_by_delegation: false,
    document_types: pieces(Object.keys(TITRES), ['attestation_reussite', 'diplome']), signed: 14 },
  { name: 'SIG-00002', person_name: 'Akouavi SPÉCIMEN', quality: 'La Responsable de la scolarité', valid_from: '2026-01-01', valid_until: null, can_sign_by_delegation: false,
    document_types: pieces(['attestation_scolarite', 'releve_officiel_semestriel', 'releve_annuel'], ['attestation_scolarite', 'releve_officiel_semestriel', 'releve_annuel']), signed: 212 },
  { name: 'SIG-00003', person_name: 'Bio SPÉCIMEN', quality: 'Le Directeur des études', valid_from: '2026-01-01', valid_until: null, can_sign_by_delegation: true, document_types: [], signed: 3 },
  { name: 'SIG-00004', person_name: 'Firmin SPÉCIMEN', quality: 'Le Responsable de la scolarité', valid_from: '2024-09-01', valid_until: '2025-12-31', can_sign_by_delegation: false,
    document_types: pieces(['attestation_scolarite']), signed: 480 },
];
const etat = (s) => (s.valid_from > JOUR ? 'a_venir' : s.valid_until && s.valid_until < JOUR ? 'termine' : 'actif');
const actifs = () => liste.filter((s) => etat(s) === 'actif');
const defaut = (s, t) => s.document_types.some((d) => d.document_type === t && d.is_default);

export const lister = (roles) => ({ signatories: liste.map((s) => ({ ...s, state: etat(s) })).sort((a, b) => a.person_name.localeCompare(b.person_name)),
  types: Object.entries(TITRES).map(([value, label]) => ({ value, label })), can_edit: roles.includes('Director'),
  without_default: Object.keys(TITRES).filter((t) => !actifs().some((s) => defaut(s, t))) });

export function enregistrer({ values, name }, roles) {
  if (!roles.includes('Director')) refuser('Le Directeur tient la liste des signataires.', 403);
  if (!/^(Le |La |L['’])\S/.test(values.quality || '')) refuser('Écrivez la qualité avec son article, telle qu’elle s’imprime : « Le Directeur », « La Directrice des études ».');
  if (!values.document_types.length && !values.can_sign_by_delegation) refuser('Choisissez au moins une pièce que cette personne signe, ou autorisez-la à signer par délégation.');
  for (const d of values.document_types.filter((x) => x.is_default)) {
    const autre = actifs().find((s) => s.name !== name && defaut(s, d.document_type));
    if (autre) refuser(`${autre.person_name} est déjà le signataire par défaut de « ${TITRES[d.document_type]} » sur cette période : retirez-lui d’abord ce rôle, ou finissez sa période.`);
  }
  const s = liste.find((x) => x.name === name) || liste[liste.push({ name: 'SIG-0000' + (liste.length + 1), signed: 0 }) - 1];
  Object.assign(s, values, { valid_until: values.valid_until || null, can_sign_by_delegation: !!values.can_sign_by_delegation });
  return { name: s.name };
}

const dire = ({ name, person_name, quality }) => ({ name, person_name, quality });
export function choix({ document_type: t }) {
  const titulaires = liste.filter((s) => s.document_types.some((d) => d.document_type === t));
  const presents = titulaires.filter((s) => etat(s) === 'actif');
  return { document_type: t, label: TITRES[t], issuable: true, blocked_reason: null, specimen: true, signatories: presents.map((s) => ({ ...dire(s), is_default: defaut(s, t) })),
    default: presents.find((s) => defaut(s, t))?.name || null, delegates: actifs().filter((s) => s.can_sign_by_delegation).map(dire),
    on_behalf_of: [...new Map(titulaires.filter((s) => etat(s) !== 'a_venir').map((s) => [s.quality, dire(s)])).values()] };
}
export const signature = ({ signatory, on_behalf_of }) => {
  const s = liste.find((x) => x.name === signatory) || {}, pour = liste.find((x) => x.name === on_behalf_of);
  const bas = (q) => q[0].toLowerCase() + q.slice(1);
  return { signatory_name: s.person_name, signatory_quality: pour ? `Pour ${bas(pour.quality)} et par délégation, ${bas(s.quality)}` : s.quality };
};

// S2 — MANDAT-41, lot 4 (DEC-395) : ce que l'écran dit d'un signataire, et ce qui part au serveur. Les règles sont au serveur.
const date = (iso) => new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
export const enMinuscule = (qualite) => (qualite || '').slice(0, 1).toLowerCase() + (qualite || '').slice(1);
export const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

const ETATS = { actif: ['valide', 'Signe'], a_venir: ['propose', 'À venir'], termine: ['echue', 'Terminé'] };
export function lireSignataires(lu) {
  const titre = Object.fromEntries((lu?.types || []).map((t) => [t.value, t.label]));
  return (lu?.signatories || []).map((s) => ({ ...s, pill: ETATS[s.state][0], etat: ETATS[s.state][1],
    pieces: s.document_types.map((d) => ({ titre: titre[d.document_type] || d.document_type, defaut: d.is_default })),
    periode: s.valid_until ? `du ${date(s.valid_from)} au ${date(s.valid_until)}` : `depuis le ${date(s.valid_from)}` }));
}

/** Le formulaire : une ligne par pièce, « signe » et « par défaut ». Sans signataire, une fiche vierge datée d'aujourd'hui. */
export function saisieDe(types, s, jour) {
  const sien = Object.fromEntries((s?.document_types || []).map((d) => [d.document_type, d]));
  return { person_name: s?.person_name || '', quality: s?.quality || '', valid_from: s?.valid_from || jour, valid_until: s?.valid_until || '',
    can_sign_by_delegation: !!s?.can_sign_by_delegation, pieces: types.map((t) => ({ ...t, signe: !!sien[t.value], defaut: !!sien[t.value]?.is_default })) };
}
export const valeursDe = (f) => ({ person_name: f.person_name.trim(), quality: f.quality.trim(), valid_from: f.valid_from, valid_until: f.valid_until || null,
  can_sign_by_delegation: f.can_sign_by_delegation ? 1 : 0, document_types: f.pieces.filter((p) => p.signe).map((p) => ({ document_type: p.value, is_default: p.defaut ? 1 : 0 })) });

/** Le choix à l'émission : une valeur « t:SIG-1 » signe en son nom, « d:SIG-3 » par délégation, au nom de `pour`. */
/** Personne à proposer : ni signataire de la pièce, ni délégué pouvant signer au nom de quelqu'un. */
export const sansPersonne = (o) => !o.signatories.length && !(o.on_behalf_of.length && o.delegates.length);
export const choixParDefaut = (o) => (o.default ? 't:' + o.default : o.signatories.length === 1 ? 't:' + o.signatories[0].name : '');
export const auNomDe = (o, valeur) => o.on_behalf_of.filter((s) => s.name !== valeur.slice(2));
export function lireChoix(o, valeur, pour) {
  const personne = o.issuable && [...o.signatories, ...o.delegates].find((s) => s.name === valeur.slice(2));
  if (!personne) return { pret: !!o.specimen && sansPersonne(o), signatory: null, on_behalf_of: null, dit: '' };
  if (valeur[0] === 't') return { pret: true, signatory: personne.name, on_behalf_of: null, dit: `${personne.quality}, ${personne.person_name}` };
  const titulaire = auNomDe(o, valeur).find((s) => s.name === pour);
  return { pret: !!titulaire, signatory: personne.name, on_behalf_of: titulaire?.name || null,
    dit: titulaire ? `Pour ${enMinuscule(titulaire.quality)} et par délégation, ${enMinuscule(personne.quality)}, ${personne.person_name}` : '' };
}

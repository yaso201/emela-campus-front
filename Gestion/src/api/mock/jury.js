// S2 — MANDAT-41, lot 5 (DEC-392) : le jury simulé. Une seule délibération, avec sa mémoire ; les personnes sont fictives. Les règles copiées
// ici sont celles que l'écran doit savoir afficher en refus.
import { denied } from '../client.js';

export const PERSONNES = { 'direction@lanem.bj': 'R. Dossou-Yovo', 'e.gbaguidi@lanem.bj': 'Étienne Gbaguidi', 'm.lawson@lanem.bj': 'Marie Lawson',
  'k.dossou@lanem.bj': 'Kodjo Dossou', 'a.hounsou@lanem.bj': 'A. Hounsou' };
const gens = (...u) => u.map((user) => ({ user, person: PERSONNES[user] }));
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const PRESIDENT = 'direction@lanem.bj';

const etat = { status: 'En cours', membres: [['Président', PRESIDENT], ['Directeur des Études', 'e.gbaguidi@lanem.bj'], ['Responsable de formation', 'm.lawson@lanem.bj'],
  ['Secrétariat pédagogique', 'k.dossou@lanem.bj']], representant: null, pv: null };

export function options(p) {
  const presidence = p.kind === 'graduation' ? "Présidence (directeur de l'institution)" : 'Président';
  const seats = [{ seat: presidence, required: true, single: true, people: gens(PRESIDENT) },
    { seat: 'Directeur des Études', required: true, single: true, people: gens('e.gbaguidi@lanem.bj') },
    { seat: 'Responsable de formation', required: true, single: false, people: gens('m.lawson@lanem.bj') },
    ...(p.kind === 'graduation' ? [] : [{ seat: 'Secrétariat pédagogique', required: true, single: false, people: gens('k.dossou@lanem.bj') }]),
    { seat: 'Membre', required: false, single: false, people: gens('a.hounsou@lanem.bj', 'm.lawson@lanem.bj') }];
  return { seats, article: p.kind === 'graduation' ? 'Art. 46.1' : 'Art. 31.3',
    representatives: [{ user: 'e.gbaguidi@lanem.bj', person: PERSONNES['e.gbaguidi@lanem.bj'], quality: 'le Directeur des études' },
      { user: PRESIDENT, person: PERSONNES[PRESIDENT], quality: 'le Directeur' }] };
}

const president = () => etat.membres.find(([siege]) => siege === 'Président')?.[1] || PRESIDENT;

/** Ce que le tableau de la délibération dit du jury, à ce lecteur. */
export function duTableau(roles) {
  const preside = roles.includes('Director') || (!!etat.representant && roles.includes('Directeur des Études'));
  const ouvert = etat.status !== 'Clôturée';
  return { status: etat.status,
    jury: { members: etat.membres.map(([seat, user]) => ({ seat, user, person: PERSONNES[user] || user })), missing: [], article: 'Art. 31.3',
      president: { user: president(), person: PERSONNES[president()] || president() }, representative: etat.representant, presides: preside, can_designate: ouvert && roles.includes('Director') },
    can_close: ouvert && preside, close_blocked: null, can_compose: ouvert && roles.some((r) => ['Education Manager', 'Gestionnaire académique'].includes(r)),
    session: { date: '2027-07-28', location: 'Cotonou', observations: null }, minutes: etat.pv, minutes_blocked: null, can_issue_minutes: false };
}

export function composer(p) {
  const avant = president();
  etat.membres = JSON.parse(p.jury_members).map((m) => [m.member_role, m.user]);
  if (president() !== avant) etat.representant = null;      // la délégation part avec le président
  return { name: p.deliberation, jury_members: etat.membres.length, representative: etat.representant?.user || null };
}

const pv = (prefixe) => ({ name: 'PVJ-2027-00001', document_number: 'SPECIMEN-' + prefixe + '-2027-0001', version: 1, specimen: true, issue_date: '2027-07-28',
  verification_code: 'K7R2M9XA', signatory_name: PERSONNES[PRESIDENT], signatory_quality: 'Le Directeur, président du jury' });

export function designer(p, roles) {
  if (!roles.includes('Director')) throw denied('Le président du jury désigne lui-même son représentant, pour ce jury (DEC-392).');
  const r = p.representative ? { user: p.representative, person: PERSONNES[p.representative], quality: p.quality, designated_on: '2027-07-20' } : null;
  if (p.kind === 'deliberation') etat.representant = r;
  return { name: p.name, representative: r?.user || null, representative_name: r?.person || null, quality: r?.quality || null };
}

export function clore(p, qui = president()) {
  const presences = JSON.parse(p.attendance || '{}');
  if (p.session_date && p.session_date > '2027-07-29') refus('Cette délibération est datée d’un jour à venir : elle ne se clôt pas avant sa séance.');
  if (p.session_start && p.session_end && p.session_end <= p.session_start) refus('La séance se lève après son ouverture : corrigez les heures.');
  if (presences[qui] && presences[qui] !== 'Présent(e)') refus('Vous ne pouvez pas clore une séance où vous vous dites absent(e).');
  const sans = etat.membres.find(([, u]) => !presences[u]);
  if (sans) refus('Dites qui siégeait : la présence de ' + PERSONNES[sans[1]] + ' manque. Le procès-verbal l’imprime.');
  etat.status = 'Clôturée';
  etat.pv = pv('PV-JP');
  return { name: p.name, status: etat.status, pv_attachment: '/mock/pv.md', minutes: etat.pv.name };
}

export const etablir = () => { etat.pv = pv('PV-JP'); return etat.pv; };
export const seance = (p, d) => ({ program_label: d?.program_label || '', session_date: '2027-07-29', dossiers: [{ name: p.name, student_name: d?.student_name || p.name, decision: d?.decision || d?.status }],
  still_open: 0, jury: null, blocked_reason: null });
export const etablirDiplome = (p, d) => { const r = pv('PV-JD'); if (d) d.minutes = r; return { ...r, dossiers: 1 }; };

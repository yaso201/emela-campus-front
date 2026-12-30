/**
 * S1 — MANDAT-40, lot 4 · le simulacre des sites, partenaires et choix de parcours, gardé le temps de la page. Les phrases de
 * refus sont celles de `structure_ref_referentiel.py` et du modèle `Choix Parcours`. Personnes fictives.
 */
const refus = (message) => Object.assign(new Error(message), { code: 'VALIDATION', status: 417 });
let version = 0;
const dater = (d) => Object.assign(d, { modified: '2026-12-30 10:00:' + String(version += 1).padStart(2, '0') });

const sites = [
  dater({ name: '11', code: '11', pays: 'Bénin', site: 'Site 1', actif: 1, par_defaut: 1 }),
  dater({ name: '12', code: '12', pays: 'Bénin', site: 'Site 2', actif: 0, par_defaut: 0 }),
];
const partenaires = [dater({ name: 'ESI', code: 'ESI', nom: 'École Supérieure d’Informatique et d’Intelligence Artificielle (ESIIA)', pays: null })];

const lister = (liste) => (p) => (p?.__empty ? [] : structuredClone(liste));
function creer(liste, vide, v) {
  const code = String(v.code || '').toUpperCase();
  if (liste.some((x) => x.name === code)) throw refus('Le code « ' + code + ' » est déjà pris.');
  liste.push(dater({ ...vide, ...v, code, name: code }));
  liste.sort((a, b) => a.code.localeCompare(b.code));
  return { name: code };
}
const ceder = (nom) => sites.forEach((s) => { if (s.name !== nom) s.par_defaut = 0; });

export const listerSites = lister(sites);
export const listerPartenaires = lister(partenaires);
export function creerSite({ values }) {
  const rendu = creer(sites, { site: null, actif: 0, par_defaut: 0 }, values);
  if (values.par_defaut) ceder(rendu.name);
  return rendu;
}
export function modifierSite({ site, values }) {
  const s = sites.find((x) => x.name === site);
  if (s.par_defaut && values.par_defaut === 0) throw refus('Le site ' + s.code + ' est celui des nouveaux matricules : il en faut toujours un. Ouvrez le site qui le remplace et cochez « Site par défaut ».');
  dater(Object.assign(s, values));
  if (s.par_defaut) ceder(s.name);
  return { name: s.name };
}
export const creerPartenaire = ({ values }) => creer(partenaires, { pays: null }, values);
export function modifierPartenaire({ partner, values }) {
  dater(Object.assign(partenaires.find((x) => x.name === partner), values));
  return { name: partner };
}

const option = (parcours, label, course_ue = null) => ({ key: parcours + '|' + (course_ue || ''), parcours, course_ue, label, ues: [label] });
const POOLS = [
  { key: '2026-2027 (S4)|Orientation', label: 'Orientation', academic_term: '2026-2027 (S4)', to_choose: 1, automatic: false, unmarked: false,
    start_date: '2027-02-15', levels: ['LIS-L2'], options: [option('LIS-OPT-A', 'Génie logiciel'), option('LIS-OPT-B', 'Systèmes et réseaux'), option('LIS-OPT-C', 'Données')] },
  { key: '2026-2027 (S5)|Libre', label: 'UE libres', academic_term: '2026-2027 (S5)', to_choose: 2, automatic: false, unmarked: false,
    start_date: '2026-09-01', levels: ['LIS-L3'], options: [option('LIS-LIBRE', 'Droit du numérique', 'LIS-S5-07'),
      option('LIS-LIBRE', 'Économie', 'LIS-S5-08'), option('LIS-LIBRE', 'Langue vivante 2', 'LIS-S5-09')] },
  { key: '2026-2027 (S6)|Bloc', label: 'Bloc de spécialité', academic_term: '2026-2027 (S6)', to_choose: 2, automatic: false, unmarked: true,
    start_date: '2027-02-15', levels: ['LIS-L3'], options: [] },
];
const etudiant = (student, student_name, niveau, plus = {}) => ({ student, student_name, academic_level: 'LIS-L' + niveau,
  academic_level_label: 'Licence ' + niveau, choice: null, notes: null, modified: null, options: [], closed: null, ...plus });
const prise = (pool, i, frozen) => ({ ...POOLS[pool].options[i], fixed_from: POOLS[pool].start_date, frozen });
const etudiants = [
  etudiant('ETU-25-0133', 'Marie Kponou', 2),
  etudiant('ETU-24-0087', 'Aristide Houngbo', 3, { choice: 'CHX-2026-00001', modified: '2026-09-02 09:00:00', notes: 'Vœu du 20 juin',
    options: [prise(1, 0, true), prise(1, 1, true)] }),
  etudiant('ETU-25-0121', 'Marius Kpossou', 2, { choice: 'CHX-2026-00002', modified: '2026-12-01 09:00:00', options: [prise(0, 1, false)] }),
  etudiant('ETU-25-0140', 'Prisca Dossou', 2, { closed: 'Il suit maintenant la filière Licence RC.' }),
];
const reste = (e) => POOLS.filter((p) => !e.closed && !p.unmarked && p.levels.includes(e.academic_level)
  && p.options.filter((o) => e.options.some((x) => x.key === o.key)).length < p.to_choose).map((p) => p.key);

export function listerChoix(p) {
  return structuredClone({ program: p.program, academic_year: p.academic_year, pools: p.__empty ? [] : POOLS,
    students: p.__empty ? [] : etudiants.map((e) => ({ ...e, pending: reste(e) })) });
}
function enregistrer(e, p) {
  for (const pool of POOLS) {
    const n = p.options.filter((o) => pool.options.some((x) => x.key === o.parcours + '|' + (o.course_ue || ''))).length;
    if (n && n !== pool.to_choose) throw refus('Le pool « ' + pool.label + ' » demande ' + pool.to_choose + ' option(s) : ' + n + ' retenue(s).');
  }
  e.options = p.options.map((o) => ({ ...POOLS.flatMap((x) => x.options).find((x) => x.key === o.parcours + '|' + (o.course_ue || '')),
    fixed_from: o.fixed_from, frozen: o.fixed_from <= '2026-12-30' }));
  e.notes = p.notes || null;
  dater(e);
  return { name: e.choice };
}
export function poserChoix(p) {
  const e = etudiants.find((x) => x.student === p.student);
  if (!p.options.length) throw refus('Choisissez au moins une option.');
  const rendu = enregistrer(e, p);
  e.choice ||= 'CHX-MOCK-' + p.student;
  return { ...rendu, name: e.choice };
}
export const changerChoix = (p) => enregistrer(etudiants.find((x) => x.choice === p.choice), p);

/**
 * S1 — MANDAT-40 · le simulacre des MODIFICATIONS de structure.
 *
 * Il GARDE ce qu'on lui envoie, le temps de la page : les écrans relisent après chaque enregistrement et disent ce que le
 * serveur rend (`views/structure/saisie.js`) ; un écho sans mémoire ferait dire à la relecture « le serveur n'a pas
 * gardé ». Les phrases de refus sont celles de `structure_ref.py`.
 */
const refus = (message) => Object.assign(new Error(message), { code: 'VALIDATION', status: 417 });

const ues = {};       // nom d'origine → { name, ue_name }
const modules = {};   // nom d'origine → valeurs gardées, `name` compris
const annees = {};    // nom → dates
const semestres = {}; // nom → dates

const origine = (table, nom) => Object.keys(table).find((k) => table[k].name === nom) || nom;
const nomRendu = (table, nom) => table[nom]?.name || nom;

/** Le nom d'origine d'une unité : les fixtures (détail, usage aval) ne connaissent que lui. */
export const ueDOrigine = (nom) => origine(ues, nom);
export const moduleDOrigine = (nom) => origine(modules, nom);

export function moduleGarde(m) {
  const g = modules[m.course || m.name];
  if (!g) return m;
  const { name, course_name, ...reste } = g;
  return { ...m, ...reste, name, course_name, ...(m.course ? { course: name } : {}) };
}
export function ueGardee(u) {
  const g = ues[u.name];
  return { ...u, ...(g ? { name: g.name, ue_code: g.ue_code || u.ue_code, ue_name: g.ue_name, validation_status: 'Brouillon' } : {}),
    ...(u.modules ? { modules: u.modules.map((m) => ({ ...moduleGarde(m), custom_ue: nomRendu(ues, u.name) })) } : {}) };
}
export const arbreGarde = (d) => d && ({ ...d, terms: (d.terms || []).map((t) => ({ ...t, ues: (t.ues || []).map(ueGardee) })) });

/** `update_ue` : renomme quand le code change, refuse quand l'unité sert déjà. */
export function modifierUe(p, sertDeja) {
  const cle = ueDOrigine(p.ue);
  const v = p.values || {};
  if (v.ue_code && sertDeja(cle)) {
    throw refus('Le code de l’UE « ' + p.ue + ' » ne change plus : elle porte un usage aval — inscription(s). (DEC-290 — UE)');
  }
  ues[cle] = { name: v.ue_code || p.ue, ue_code: v.ue_code || ues[cle]?.ue_code, ue_name: v.ue_name };
  return { name: ues[cle].name, validation_status: 'Brouillon' };
}

/** `update_module` : renomme quand l'intitulé change. */
export function modifierModule(p, modified) {
  const cle = moduleDOrigine(p.course);
  const v = p.values || {};
  modules[cle] = { ...(modules[cle] || {}), ...v, name: v.course_name || p.course };
  return { name: modules[cle].name, modified };
}

export function calendrierGarde(d) {
  return { ...d, years: (d.years || []).map((y) => ({ ...y, ...(annees[y.name] || {}),
    terms: y.terms.map((t) => ({ ...t, ...(semestres[t.name] || {}) })) })) };
}
export function modifierAnnee(p, calendrier) {
  const y = calendrierGarde(calendrier).years.find((a) => a.name === p.name);
  if (!y) throw refus('Année académique « ' + p.name + ' » introuvable.');
  const v = { ...y, ...p.values };
  const dehors = y.terms.filter((t) => t.term_start_date < v.year_start_date || t.term_end_date > v.year_end_date);
  if (dehors.length) {
    throw refus('Ces dates laisseraient hors de l\'année : ' + dehors.map((t) => t.term_name).join(', ')
      + '. Modifiez d\'abord ces semestres.');
  }
  annees[p.name] = { year_start_date: v.year_start_date, year_end_date: v.year_end_date };
  return { name: p.name };
}
export function modifierSemestre(p) {
  semestres[p.name] = { ...(semestres[p.name] || {}), ...p.values };
  return { name: p.name };
}

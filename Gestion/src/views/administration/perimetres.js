/** S1 — MANDAT-39, lot 24 : les groupes d'un responsable de programme, en mots. */
const n = (k, un, des) => (k === 1 ? '1 ' + un : k + ' ' + des);

export const groupeLu = (g) => [g.program_name || 'filière non renseignée', g.academic_year].filter(Boolean).join(' · ');

/** Sans groupe, le serveur refuse toute la page des présences ; un autre rôle peut au contraire tout montrer. */
export function etatDe(m) {
  if (m.sees_all) return { status: 'valide', label: 'Voit tous les groupes' };
  if (!m.groups.length) return { status: 'incomplete', label: 'Aucun groupe' };
  return { status: 'valide', label: n(m.groups.length, 'groupe suivi', 'groupes suivis') };
}

export function bilan(d) {
  if (!d) return '';
  const sans = d.managers.filter((m) => !m.sees_all && !m.groups.length).length;
  return n(d.managers.length, 'responsable de programme', 'responsables de programme')
    + (sans ? ', dont ' + sans + ' sans aucun groupe' : '');
}

/** Ceux qu'il suit d'abord, fermés compris (pour les retirer), puis les autres groupes ouverts. */
export function proposables(m, ouverts) {
  const siens = new Set(m.groups.map((g) => g.name));
  return [...m.groups, ...ouverts.filter((g) => !siens.has(g.name))];
}

const plat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function filtrer(groupes, texte) {
  const mots = plat(texte).split(/\s+/).filter(Boolean);
  return groupes.filter((g) => { const dans = plat([g.label, g.program_name, g.academic_year].join(' ')); return mots.every((mot) => dans.includes(mot)); });
}

export function changements(m, choisis) {
  const avant = new Set(m.groups.map((g) => g.name)); const apres = new Set(choisis);
  return { add: [...apres].filter((x) => !avant.has(x)), remove: [...avant].filter((x) => !apres.has(x)) };
}
export const phraseChangements = ({ add, remove }) => [add.length && n(add.length, 'groupe ajouté', 'groupes ajoutés'), remove.length && n(remove.length, 'groupe retiré', 'groupes retirés')]
  .filter(Boolean).join(', ') || 'Aucun changement.';

/** Le succès dit ce que le serveur a relu. */
export const phraseFait = (m) => (m.groups.length
  ? m.full_name + ' suit maintenant ' + n(m.groups.length, 'groupe', 'groupes') + ' : ' + m.groups.map((g) => g.label).join(', ') + '.'
  : m.full_name + ' ne suit plus aucun groupe' + (m.sees_all ? '.' : ' : les présences lui sont fermées.'));

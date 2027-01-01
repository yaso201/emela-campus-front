/**
 * S2 — MANDAT-41, lot 26 : ce qui manque avant le jury. Le serveur nomme, pour chaque étudiant, les modules suivis dont la moyenne n'est
 * pas validée (`missing_grades`), et les inscrits que le tableau ne montre pas. Le calcul n'agrège que les moyennes validées : sans cette
 * phrase, une unité se lisait « validée » sur la moitié de ses modules.
 */
const MONTRES = 6;

const nommer = (gens) => {
  const noms = gens.map((g) => g.student_name + (g.academic_status && g.academic_status !== 'ACT' ? ` (${g.academic_status_label})` : ''));
  const reste = noms.length - MONTRES;
  return reste > 0 ? `${noms.slice(0, MONTRES).join(', ')} et ${reste} ${reste > 1 ? 'autres' : 'autre'}` : noms.join(', ');
};

/** Sous le nom d'un étudiant : les moyennes qui lui manquent, nommées ; null quand il ne lui en manque aucune. */
export const direLesManques = (r) => (r.missing_grades?.length ? `Moyenne à valider : ${r.missing_grades.join(', ')}.` : null);

/** Au-dessus du tableau : combien d'étudiants n'ont pas toutes leurs moyennes ; null quand rien ne manque. */
export function bilanDesManques(rows) {
  const n = (rows || []).filter((r) => r.missing_grades?.length).length;
  if (!n) return null;
  return {
    lead: n > 1 ? `${n} étudiants n’ont pas toutes leurs moyennes validées.` : 'Un étudiant n’a pas toutes ses moyennes validées.',
    text: `Le calcul ne compte que les moyennes validées : ${n > 1 ? 'leurs' : 'ses'} crédits et ${n > 1 ? 'leur' : 'sa'} moyenne de semestre `
      + `ne sont pas complets. Ce qui manque est nommé sous ${n > 1 ? 'chaque nom' : 'son nom'}.`,
  };
}

/** Les inscrits du niveau que le tableau ne montre pas ; null quand il les montre tous. `suite` : la conséquence, au singulier puis au pluriel. */
export function bilanDesAbsents(gens, suite) {
  if (!gens?.length) return null;
  const n = gens.length;
  return { lead: n > 1 ? `${n} inscrits de ce niveau ne sont pas dans ce tableau.` : 'Un inscrit de ce niveau n’est pas dans ce tableau.',
    text: `${nommer(gens)}. ${suite[n > 1 ? 1 : 0]}` };
}

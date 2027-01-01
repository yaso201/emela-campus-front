// S2 — MANDAT-41, lot 22 : le motif gardé en trace, et lu par la personne concernée, est la PHRASE du choix, jamais sa clé
// (« absence_titulaire — … »). Seul le début du libellé compte : « Autre — à préciser » se garde « Autre ».
export function motifEnClair(groupes, choix, precision) {
  const libelle = groupes.flatMap((g) => g.options).find((o) => o.value === choix)?.label || choix || '';
  return [libelle.split(' — ')[0], precision].filter(Boolean).join(' : ');
}

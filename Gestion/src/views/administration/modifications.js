/**
 * Ce qu'une modification envoie : les champs CHANGÉS, et eux seuls.
 *
 * `CharpenteForm` n'émet pas un champ laissé vide. Pour une création, c'est juste ; pour une modification, vider un
 * champ serait perdu en silence. Ici, un champ qui avait une valeur et n'en a plus part à `null`.
 * Rend `null` quand rien n'a changé : l'écran le dit et n'appelle pas le serveur.
 */
const vide = (v) => v === null || v === undefined || v === '';
const nu = (v) => (typeof v === 'boolean' ? Number(v) : v); // une case à cocher part en 0 ou 1, la forme du serveur
const egal = (a, b) => (vide(a) && vide(b)) || String(a) === String(b);

export function modifications(champs, avant, saisie) {
  const out = {};
  for (const { key } of champs) {
    const apres = vide(saisie[key]) ? null : nu(saisie[key]);
    if (!egal(nu(avant[key]), apres)) out[key] = apres;
  }
  return Object.keys(out).length ? out : null;
}

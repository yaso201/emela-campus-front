// S2 — MANDAT-42, lot 29 (A-42-65, E-42-27) : « Filtrer l'arbre… » de la maquette.
const simple = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Les nœuds dont le code ou l'intitulé contient le texte, avec leurs ancêtres (où l'on est) et leurs descendants (les
 * modules d'une unité trouvée). Sans texte, l'arbre entier, tel quel.
 */
export function filtrerArbre(noeuds, texte) {
  const cherche = simple(texte);
  if (!cherche) return noeuds;
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  const lignee = (n) => { const out = []; for (let p = parId.get(n.parent); p; p = parId.get(p.parent)) out.push(p.id); return out; };
  const trouves = new Set(noeuds.filter((n) => simple(`${n.code || ''} ${n.label || ''}`).includes(cherche)).map((n) => n.id));
  const gardes = new Set(trouves);
  for (const n of noeuds) {
    const ancetres = lignee(n);
    if (trouves.has(n.id)) ancetres.forEach((a) => gardes.add(a));
    else if (ancetres.some((a) => trouves.has(a))) gardes.add(n.id);
  }
  return noeuds.filter((n) => gardes.has(n.id));
}

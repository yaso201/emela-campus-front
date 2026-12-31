// S2 — MANDAT-41, lot 4 : une pièce du moteur est faite de pages A4 à taille fixe ; l'aperçu les met à la largeur de l'écran.
const COTE = { portrait: [794, 1122], paysage: [1123, 794] };
const ENTRE_PAGES = 18; // la marge que la feuille d'écran pose sous chaque page (`famille-1.css`)

/** Le format et le nombre de pages, ou `null` pour un document d'avant le moteur (il n'a pas de pages). */
export function pagesDe(html) {
  const pages = String(html || '').match(/<section class="pg[^"]*"/g);
  if (!pages) return null;
  const [largeur, hauteur] = /\bpay\b/.test(pages[0]) ? COTE.paysage : COTE.portrait;
  return { largeur, hauteur: (hauteur + ENTRE_PAGES) * pages.length };
}

export const echelle = (place, largeur) => (place > 0 ? Math.min(1, place / largeur) : 1);

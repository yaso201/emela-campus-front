// S1 — MANDAT-40, lot 44 : une date du serveur (« 2026-12-31 03:40:12.809217 ») en clair (« 31 décembre 2026 »). Un texte déjà
// écrit en français passe tel quel ; rien rend une chaîne vide, à l'appelant de taire sa phrase.
export function enClair(iso) {
  const m = /^\d{4}-\d{2}-\d{2}/.exec(String(iso ?? ''));
  return m ? new Date(m[0] + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')
    : iso || '';
}

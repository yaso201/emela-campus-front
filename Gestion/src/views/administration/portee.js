/** S1 — MANDAT-39, lot 18 — le détail des rôles d'une personne : l'assemblage, jamais la phrase. */

/** La portée : la phrase du serveur, les filières liées, et celles qui dorment sous un cumul. */
export function portee(r) {
  if (!r) return 'inconnue.';
  const liste = (titre, l) => ((l || []).length ? ' ' + titre + ' : ' + l.join(', ') + '.' : '');
  return (r.note || '') + liste('Filières', r.programs) + liste('Filières en sommeil', r.dormant_links);
}

/** Le libellé court de la liste. « Sans objet » n'est pas « nulle » : aucun de ses rôles ne se cloisonne par filière. Sous un
 *  cumul, le serveur ne rend plus la filière ici (elle dort) : le détail la nomme. */
export function libellePortee(scope) {
  if (scope.kind === 'nature') return 'Toutes filières — par nature';
  if (scope.kind === 'liaison') return 'Cloisonnée sur ' + scope.program;
  if (scope.kind === 'annulee') return scope.program ? 'Liaison ' + scope.program + ' — annulée par cumul' : 'Cloisonnement annulé par un cumul';
  if (scope.kind === 'nulle') return 'Portée nulle — ne voit rien';
  return 'Sans objet';
}

/** L'instant du serveur (« 2026-12-30 21:04:33.037993 »), à la minute ; un texte qui n'est pas un instant se rend tel quel. */
export function momentLu(v) {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(v || ''));
  return m ? new Date(m[1] + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' + m[2] : v;
}

/** Les personnes que le filtre garde : toutes, celles qui portent une anomalie, ou une anomalie de ce type. */
export function filtrer(personnes, anomalies, filtre) {
  if (!filtre) return personnes;
  const vues = new Set(anomalies.filter((a) => filtre === 'anomalies' || a.kind === filtre).map((a) => a.person));
  return personnes.filter((p) => vues.has(p.person));
}

/** Les types comptés, et ceux que `roles.js` ne connaît pas encore : « plusieurs profils » était compté sans être nommé. */
const AUTRES = { profils_multiples: 'Plusieurs profils' };
export function typesPresents(d) {
  const types = (d && d.types) || [];
  const connus = new Set(types.map((t) => t.key));
  const autres = [...new Set(((d && d.items) || []).map((a) => a.kind))].filter((k) => !connus.has(k));
  return [...types, ...autres.map((k) => ({ key: k, label: AUTRES[k] || 'Autre anomalie', count: d.items.filter((a) => a.kind === k).length }))];
}

/** Un cumul sans accusé est à la fois une anomalie et un avertissement : l'anomalie, plus précise, suffit. */
const DIT_PAR = { cumul_sans_accuse: 'W-CLOISONNEMENT', maker_checker_sans_accuse: 'W-MAKER-CHECKER', portee_nulle: 'W-PORTEE-NULLE' };
export function sansDoublon(d) {
  const dits = new Set(((d && d.anomalies) || []).map((a) => DIT_PAR[a.type]));
  return ((d && d.current_warnings) || []).filter((w) => !dits.has(w.code));
}

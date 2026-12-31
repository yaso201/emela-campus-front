/** Demandes de modification de note et échéances de saisie — ce que l'écran dit (S1, MANDAT-39 lot 8). */
import { num } from './moyennes.js';

export const jour = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso ?? '')) ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const COULEURS = { Soumise: 'a_decider', 'En traitement': 'recue', Acceptée: 'valide', Rejetée: 'renvoyee' };
export const enFile = (rows) => (rows || []).map((r) => ({
  id: r.name, title: r.student_name + ' · ' + r.evaluation_component,
  subtitle: (r.module_code || r.course) + ' — ' + (r.course_name || '') + ' · ' + num(r.current_grade) + ' → ' + num(r.requested_grade),
  status: COULEURS[r.status] || 'propose', statusLabel: r.status,
  due: r.is_urgent ? 'Urgente' : 'déposée le ' + jour(r.submitted_at), overdue: !!r.is_urgent,
}));

/** Les actes que la machine du serveur admet depuis cet état. Une décision est définitive. */
export const actesDe = (status) => ({ Soumise: ['En traitement', 'Acceptée', 'Rejetée'], 'En traitement': ['Acceptée', 'Rejetée'] })[status] || [];

/** Accepter n'écrit aucune note (`decide_modification`) : l'écran dit où elle se corrige, ou qu'elle ne le peut plus (le bandeau dit pourquoi). `ajuste` : ce
 * lecteur a l'onglet des moyennes ; le Program Manager ne l'a pas (S2 — MANDAT-41, lot 6). */
export const effetAcceptation = (r, ajuste = true) => (r.locked_reason
  ? 'Accepter ne change pas la note, et elle ne se corrige plus ici. L’accord reste écrit à la demande.'
  : ajuste ? 'Accepter ne change pas la note d’elle-même : ajustez ensuite la moyenne de l’étudiant à l’onglet « Moyennes de module », avec ce motif.'
    : 'Accepter ne change pas la note d’elle-même : la scolarité ajuste ensuite la moyenne de l’étudiant.');

export function phraseDecision(out, r) {
  const de = 'la demande de ' + (r.instructor_name || 'l’enseignant') + ' pour ' + r.student_name;
  if (out.status === 'En traitement') return 'Vous traitez ' + de + '.';
  return (out.status === 'Acceptée' ? 'Vous avez accepté ' : 'Vous avez refusé ') + de + '. L’enseignant est prévenu.';
}

/** La règle qui vaut sans date fixée (DEC-289), telle que la soumission l'applique. */
export const regle = (jours) => 'Sans date fixée, la saisie ferme ' + jours + ' jour' + (jours > 1 ? 's' : '')
  + ' après la dernière séance que l’enseignant a réalisée dans ce module ; sans séance réalisée, à la fin du semestre du groupe, ou de l’année si le groupe est annuel.';

export const COMPOSANTES = { CC: 'Contrôle continu', TP: 'Travaux pratiques', PJ: 'Projet', DE: 'Examen final' };

/** Une date passée se dit, elle n'est pas interdite. Elle ferme le dépôt tout de suite : `submit_grades` juge la date en vigueur (Q-39-15).
 * `aujourdhui` : AAAA-MM-JJ. */
export const alerteDate = (date, aujourdhui) => (date && date < aujourdhui ? 'Cette date est passée : l’enseignant ne pourra plus soumettre ses notes.' : '');
export const aujourdhui = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

// suiviNotes — ce qu'un enseignant a envoyé à la scolarité, et ce qu'elle a répondu (S2, MANDAT-41, lot 8, D20). Le serveur rend les deux
// sortes d'envoi dans l'ordre ; ici, leurs mots.
const COMPOSANTES = { CC: 'Contrôle continu', TP: 'Travaux pratiques', PJ: 'Projet', DE: 'Examen final' };
const NOTES = { Brouillon: ['pending', 'Brouillon'], Soumise: ['pending', 'En attente'], Reçue: ['in-review', 'Reçues'], 'En traitement': ['in-review', 'Au contrôle'], Intégrée: ['validated', 'Intégrées'], Rejetée: ['failed', 'Renvoyées'] };
const DEMANDES = { Soumise: ['pending', 'En attente'], 'En traitement': ['in-review', 'En cours'], Acceptée: ['validated', 'Acceptée'], Rejetée: ['failed', 'Refusée'] };

/** L'état d'un envoi : `[ton de StatusBadge, libellé]`. */
export const etatDe = (type, statut) => (type === 'submission' ? NOTES : DEMANDES)[statut] || ['pending', statut || 'En attente'];
export const composante = (c) => COMPOSANTES[c] || c || 'Composante non dite';

/** Une note partie se corrige par une demande, qu'elle soit déjà intégrée ou non ; un brouillon et un envoi renvoyé se reprennent à la saisie. */
export const seCorrigeParDemande = (statut) => ['Soumise', 'Reçue', 'En traitement', 'Intégrée'].includes(statut);

/** S2, lot 21 — la liste de classe telle que l'écran la tient : les notes déjà saisies (un zéro en est une), où en est la saisie, et les
 *  composantes de la maquette. Les cases sans note restent vides. */
export function lireListe(data = {}) {
  const etudiants = data.students || [];
  return {
    etudiants,
    notes: Object.fromEntries(etudiants.map((e) => [e.student_id, e.proposed_grade ?? ''])),
    saisie: data.submission || null,
    composantes: data.components || [],
  };
}

const note = (n) => String(n).replace('.', ',');
export function lireSuivi(actions, date) {
  return (actions || []).map((a) => {
    const notes = a.type === 'submission';
    const [ton, etat] = etatDe(a.type, a.status);
    const reponse = a.decision_at ? [etat, 'le ' + date(a.decision_at), a.decision_by_name && 'par ' + a.decision_by_name].filter(Boolean).join(' ') : '';
    return {
      cle: a.name, ton, etat, module: a.course_name || a.course, vers: '/modules/' + encodeURIComponent(a.course) + '/submit',
      titre: notes ? 'Notes, ' + composante(a.evaluation_component).toLowerCase()
        : 'Demande de modification' + (a.student_name ? ', ' + a.student_name : ''),
      detail: [notes ? a.student_group : composante(a.evaluation_component) + ' : ' + note(a.current_grade) + ' → ' + note(a.requested_grade),
        a.submitted_at && 'envoyé le ' + date(a.submitted_at)].filter(Boolean).join(' · '),
      reponse: reponse && a.reason ? reponse + ' : ' + a.reason : reponse,
    };
  });
}

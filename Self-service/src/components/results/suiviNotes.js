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

/** S2, lot 33 — les deux cas qu'admet une demande de modification (`VALID_CASE_TYPES`, au serveur), tels qu'il les attend, et ce qu'ils veulent dire.
 *  Après le jury, une réclamation rend la demande urgente. */
export const CAS_DE_DEMANDE = [
  { valeur: 'Erreur de saisie', aide: 'La note envoyée n’est pas celle de la copie.' },
  { valeur: 'Réclamation étudiant', aide: 'L’étudiant conteste sa note.' },
];
/** Une demande part complète : un étudiant noté, un cas, une autre note de 0 à 20, un motif de 20 caractères. Sinon, ce qui manque. */
export function manqueALaDemande({ etudiant, actuelle, cas, demandee, motif }) {
  if (!etudiant) return 'Choisissez l’étudiant.';
  if (actuelle === '' || actuelle === null || actuelle === undefined) return 'Aucune note n’a été envoyée pour cet étudiant : signalez-la à la scolarité, elle ne se corrige pas par cette voie.';
  if (!CAS_DE_DEMANDE.some((c) => c.valeur === cas)) return 'Dites de quel cas il s’agit.';
  const n = parseFloat(String(demandee ?? '').replace(',', '.'));
  if (Number.isNaN(n) || n < 0 || n > 20) return 'Donnez la note demandée, de 0 à 20.';
  if (n === Number(actuelle)) return 'La note demandée est celle qui est déjà envoyée.';
  return String(motif || '').trim().length < 20 ? 'Expliquez la correction en 20 caractères au moins.' : '';
}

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

/** S2 — MANDAT-41, lot 40 : le groupe réunit aussi des étudiants qui ne suivent pas le module ; aucune note n'est attendue d'eux. */
/** Arrivé dans le groupe après l'envoi, un étudiant n'a pas de note et l'envoi ne se refait pas : la scolarité saisit sa moyenne, avec un motif (DEC-299). */
export const phraseSansNote = (noms) => (!noms?.length ? ''
  : 'Sans note dans cet envoi : ' + noms.join(', ') + '. L’envoi ne se refait pas : donnez '
    + (noms.length === 1 ? 'sa note' : 'leurs notes') + ' à la scolarité, qui saisit la moyenne du module.');

export const phraseHorsModule = (noms) => (!noms?.length ? ''
  : noms.join(', ') + (noms.length === 1 ? ' est du groupe mais ne suit pas ce module : aucune note n’est attendue.'
    : ' sont du groupe mais ne suivent pas ce module : aucune note n’est attendue.')
    + ' Si c’est une erreur, demandez l’inscription au module à la scolarité.');

export const note = (n) => String(n).replace('.', ',');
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

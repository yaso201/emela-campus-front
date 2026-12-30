/** L'écran « Enseignants » : champs du formulaire et phrases. Fonctions pures, essayées à part. */

/** Les champs, selon qu'on crée ou qu'on modifie (`e` donné). L'adresse est celle du compte : à la création seulement.
 *  Une fiche d'avant, sans fiche d'employé, n'a pas de date d'entrée à modifier. */
export function champsEnseignant({ types = [], genders = [], departments = [] }, e = null) {
  const deps = departments.map((d) => ({ value: d.name, label: d.department_name }));
  return [
    { key: 'first_name', label: 'Prénom', required: true, initial: e?.first_name },
    { key: 'last_name', label: 'Nom', required: true, initial: e?.last_name },
    ...(e ? [] : [{ key: 'email', label: 'Adresse électronique', type: 'email', required: true, hint: 'Elle devient l’identifiant de son compte.' }]),
    { key: 'gender', label: 'Genre', type: 'select', required: true, options: genders, initial: e?.gender || '' },
    { key: 'date_of_birth', label: 'Date de naissance', type: 'date', required: true, initial: e?.date_of_birth },
    ...(e && !e.employee ? [] : [{ key: 'date_of_joining', label: 'Date d’entrée', type: 'date', required: true, initial: e?.date_of_joining }]),
    { key: 'instructor_type', label: 'Statut', type: 'select', required: true, options: types, initial: e?.instructor_type || '' },
    { key: 'department', label: 'Département', type: 'select', initial: e?.department || '',
      options: [{ value: '', label: 'Aucun département' }, ...deps] },
  ];
}

export function etatDuCompte(e) {
  if (!e.user) return 'sans compte';
  if (e.is_active && !e.account_enabled) return 'compte fermé';
  return e.is_active && !e.ever_connected ? 'jamais connecté' : '';
}

export function phraseEnseignant(e) {
  const qui = e.instructor_name + (e.email ? ' (' + e.email + ')' : '') + ', ' + String(e.instructor_type || '').toLowerCase()
    + (e.department_name ? ', département ' + e.department_name : '') + '.';
  if (e.invited === undefined) return qui;
  return qui + (e.invited ? ' L’invitation est en cours d’envoi.'
    : ' L’invitation n’est pas partie : la messagerie du site n’est pas réglée ou ne répond pas. « Renvoyer l’invitation » la relancera.');
}

export function phraseFermeture(e) {
  if (e.is_active) return e.instructor_name + ' est réactivé, son compte aussi.';
  const n = e.upcoming_sessions || 0;
  return e.instructor_name + ' est désactivé, son compte est fermé.'
    + (n ? ' ' + n + (n > 1 ? ' séances à venir lui restent affectées' : ' séance à venir lui reste affectée') + ' : réaffectez-les au planning.' : '');
}

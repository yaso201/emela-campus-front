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

/** Rattacher : la personne désignée se montre sans s'éditer ; ne se demande que ce que le serveur dit manquer. */
export function champsRattachement(listes, p) {
  const demandes = new Set([...(p?.missing || []), 'instructor_type', 'department']);
  return [
    { key: 'qui', label: 'Personne', fixed: true, initial: [p?.full_name, p?.email].filter(Boolean).join(' · ') },
    ...champsEnseignant(listes).filter((c) => demandes.has(c.key)),
  ];
}

export function precisions(p) {
  return [p.situation, p.email, p.date_of_birth && 'né(e) le ' + p.date_of_birth.split('-').reverse().join('/')].filter(Boolean).join(' · ');
}

export function phraseRecherche(texte, cherche, rendu) {
  if (texte.trim().length < 3) return 'Trois caractères au moins.';
  if (cherche || !rendu) return 'Recherche…';
  const n = rendu.items.length;
  if (!n) return 'Personne ne correspond : créez un enseignant.';
  if (rendu.truncated) return 'Les ' + n + ' premières personnes : précisez la recherche.';
  return n + (n > 1 ? ' personnes trouvées.' : ' personne trouvée.');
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
    : ' L’invitation n’est pas partie : la messagerie du site n’est pas réglée ou ne répond pas. « Réinviter » la relancera.');
}

/** Ce que « Désactiver » va faire : le serveur dit (`account_kept`) si le compte sert à autre chose qu'enseigner. */
export function texteFermeture(e) {
  return 'L’enseignant n’est plus proposé au planning' + (e.account_kept
    ? '. Son compte et son emploi, qui servent à autre chose, restent ouverts.' : ' et son compte est fermé.')
    + ' Ses séances déjà posées restent : réaffectez-les au planning. Réactiver lui rend ' + (e.account_kept ? 'sa fonction.' : 'son accès.');
}

export function phraseFermeture(e) {
  if (e.is_active) return e.instructor_name + (e.account_kept ? ' enseigne de nouveau.' : ' est réactivé, son compte aussi.');
  const n = e.upcoming_sessions || 0;
  return e.instructor_name + (e.account_kept ? ' n’enseigne plus. Son compte et son emploi restent ouverts.' : ' est désactivé, son compte est fermé.')
    + (n ? ' ' + n + (n > 1 ? ' séances à venir lui restent affectées' : ' séance à venir lui reste affectée') + ' : réaffectez-les au planning.' : '');
}

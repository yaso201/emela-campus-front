/** S2 — MANDAT-42, lot 7 (DEC-394, C-10) — ce que l'écran « Étudiants hors admission » demande, et ce qu'il dit. */
const s = (n) => (n > 1 ? 's' : '');

/** Les champs du formulaire. `saisie` : ce qui avait été tapé, quand on revient de « qui est-ce ? ». */
export function champs({ genres, filieres, annees, niveaux, annee }, saisie = {}) {
  const f = [
    { key: 'first_name', label: 'Prénom', required: true },
    { key: 'last_name', label: 'Nom', required: true },
    { key: 'gender', label: 'Genre', type: 'select', required: true, options: genres },
    { key: 'date_of_birth', label: 'Date de naissance', type: 'date', required: true },
    { key: 'email', label: 'Adresse étudiante', type: 'email', required: true, hint: 'Celle de son compte : une adresse à lui seul.' },
    { key: 'phone', label: 'Téléphone', type: 'tel', hint: 'Avec l’indicatif du pays, par exemple +229.' },
    { key: 'program', label: 'Filière', type: 'select', required: true, options: filieres.map((x) => ({ value: x.name, label: x.program_name })) },
    { key: 'academic_level', label: 'Niveau', type: 'select', required: true, options: (v) => niveaux[v.program] || [] },
    { key: 'academic_year', label: 'Année académique', type: 'select', required: true, options: annees.map((a) => a.name), initial: annee },
    { key: 'academic_term', label: 'Semestre', type: 'select', aucun: 'Année entière',
      options: (v) => (annees.find((a) => a.name === v.academic_year)?.terms || []).map((t) => ({ value: t.name, label: t.term_name })) },
    { key: 'reason', label: 'Pourquoi hors de l’admission ?', required: true, placeholder: 'Transfert en cours d’année, accord avec une école…', hint: 'Ce motif reste au dossier.' },
  ];
  return f.map((c) => (saisie[c.key] ? { ...c, initial: saisie[c.key] } : c));
}

export const ouvertes = (filieres) => (filieres?.items || filieres || []).filter((f) => !f.custom_catalogue_only);
export const anneeDeDepart = (annees, ici) => (annees.find((a) => a.name === ici) || annees.find((a) => a.is_current))?.name;
/** Ce qui empêche d'ouvrir le formulaire, ou rien. */
export const empeche = ({ filieres, annees }) => (!annees.length ? 'Aucune année académique n’est ouverte : ouvrez-en une avant de créer un étudiant.'
  : !filieres.length ? 'Aucune filière ne reçoit d’inscription : complétez d’abord le catalogue.' : '');

/** Une personne connue qui ressemble : ce qu'on en sait, et ce qu'on peut en faire. */
export const dateDite = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
export const connue = (p) => [p.date_of_birth ? 'naissance le ' + dateDite(p.date_of_birth) : 'date de naissance inconnue', ...(p.roles || []), p.same_email ? 'même adresse' : ''].filter(Boolean).join(' · ');
export const choisissable = (p) => !p.student;
/** Deux personnes ne partagent pas une adresse : « quelqu'un d'autre » demande alors une autre adresse. */
export const autrePossible = (proches) => !proches.some((p) => p.same_email);

export function ditCree(r) {
  const ou = [r.program_name, r.level_name, r.academic_year].filter(Boolean).join(', ');
  const suite = [`Matricule ${r.student}. Inscription en ${ou} : ${r.courses} module${s(r.courses)}.`];
  if (!r.has_account) suite.push('Son compte n’est pas créé : la fiche attend dans « Comptes étudiants ».');
  else suite.push(r.invited ? `L’invitation est partie à ${r.email}.` : 'L’invitation n’est pas partie : renvoyez-la depuis « Comptes étudiants ».');
  if (r.incomplet?.length) suite.push('À reprendre dans « Inscriptions », onglet « À reprendre » : ' + r.incomplet.join(' ; ') + '.');
  const net = r.has_account && r.invited && !r.incomplet?.length;
  return { variant: net ? 'success' : 'warning', lead: r.student_name + ' est créé.', text: suite.join(' ') };
}
export const sousTitre = (n) => (n ? `${n} étudiant${s(n)} créé${s(n)} sans candidature.` : 'Aucun étudiant créé sans candidature.');

// S1 — MANDAT-40, lot 25 : ce que disent et permettent les pages du stage, sans écran (joué par tests/s1-stage.mjs).

/**
 * Ce qui est attendu, et de qui, à chaque statut (D04 §4.2). `route` : un geste de l'étudiant, à faire sur sa page.
 * `aide` : où demander à la scolarité de relancer.
 * Le geste lui-même vient du serveur (`my_act`) ; ceci n'en est que la phrase.
 */
export const ATTENTES = {
  'Fiche soumise': { label: 'En attente de la réponse de l’entreprise', detail: 'Un lien de validation lui est envoyé par courriel ; il vaut 10 jours.', aide: '/support' },
  'Tuteur entreprise validé': { label: 'La convention se prépare', detail: 'Elle sera bientôt prête à signer.' },
  'Convention générée': { label: 'Signer la convention de stage', route: '/internship' },
  'Convention signée étudiant': { label: 'En attente de la signature de l’entreprise', detail: 'Un lien lui est envoyé par courriel ; il vaut 7 jours.', aide: '/support' },
  'Convention signée tuteur entreprise': { label: 'En attente de la signature du tuteur académique' },
  'En cours': { label: 'Déposer le rapport de stage', route: '/internship' },
  'Rapport déposé': { label: 'En attente de la date de soutenance', detail: 'La scolarité la fixe, puis vous l’annonce.' },
  'Soutenance planifiée': { label: 'Préparer la soutenance', route: '/internship' },
};

export function attente(statut) {
  const a = ATTENTES[statut];
  return a ? { route: null, detail: '', aide: null, ...a } : null;
}

const RAPPORT_MAX = 20 * 1024 * 1024;

/** Le refus d'un fichier avant l'envoi, ou `''` : les règles du serveur, dites plus tôt. */
export function refusDuRapport(fichier) {
  if (!fichier) return 'Choisissez le fichier de votre rapport.';
  if (!/\.pdf$/i.test(fichier.name || '')) return 'Le rapport se dépose au format PDF.';
  if (fichier.size > RAPPORT_MAX) return 'Le rapport dépasse 20 Mo.';
  return '';
}

export const A_L_ETRANGER = 'Étranger';
/**
 * Un numéro du Bénin : +229 01 et 8 chiffres, ou l'ancienne forme à 8. Une mission hors du Bénin admet un numéro
 * international (S2 — MANDAT-41, lot 6, Q-40-19). La règle du serveur.
 */
export function numeroAdmis(valeur, lieu) {
  const n = valeur || '';
  if (/^\+229(01)?\d{8}$/.test(n)) return true;
  return lieu === A_L_ETRANGER && !n.startsWith('+229') && /^\+[1-9]\d{7,14}$/.test(n);
}
/** Ce qu'il faut écrire quand le numéro ne va pas. */
export function numeroAttendu(lieu) {
  return lieu === A_L_ETRANGER ? 'Avec l’indicatif du pays, sans espace : +33612345678'
    : 'Un numéro du Bénin, sans espace : +22901 puis 8 chiffres. Pour un tuteur à l’étranger, choisissez le lieu « Étranger ».';
}

/** Le dernier stage clos, en deux phrases ; `null` s'il n'y en a pas. */
export function lireClos(clos) {
  if (!clos) return null;
  const chez = clos.company_name ? ` chez ${clos.company_name}` : '';
  if (clos.status === 'Noté') {
    const invalide = clos.grade_cap_applied === 'Invalidé';
    const plafond = clos.grade_cap_applied && !['Aucun', 'Invalidé'].includes(clos.grade_cap_applied);
    return {
      severity: invalide ? 'warning' : 'success',
      titre: invalide ? `Votre stage${chez} est invalidé` : `Votre stage${chez} est noté`,
      detail: invalide ? 'Trop d’absences non justifiées : le stage est à refaire.'
        : `Note : ${String(clos.final_grade ?? '—').replace('.', ',')} sur 20${plafond ? `, plafonnée à ${clos.grade_cap_applied} pour absences` : ''}.`,
      apres: 'Ne remplissez la fiche que pour déclarer un nouveau stage.',
    };
  }
  return {
    severity: 'warning',
    titre: clos.status === 'Refusé' ? `L’entreprise a refusé votre stage${chez}` : `Votre stage${chez} est annulé`,
    detail: clos.reason ? `Motif : ${clos.reason.trim().replace(/\.$/, '')}.` : '',
    apres: 'Vous pouvez déclarer un autre stage.',
  };
}

export function jour(iso) {
  if (!iso) return '—';
  return new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

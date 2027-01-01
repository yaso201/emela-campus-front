// suiviPedagogique — les mots du « Suivi pédagogique » (S1, MANDAT-40, lot 27, D-TROU-PRECONISATIONS-ETUDIANT-01).
// Trois écrits s'adressent à l'étudiant. Le signalement au jury s'adresse au jury : le serveur ne le rend
// pas à l'étudiant (Q-40-21 ; S2 — MANDAT-41, lot 6), et rien ici ne le montrerait.
const MOTS = {
  'Avertissement solennel': { titre: 'Avertissement solennel', ton: 'avertissement' },
  'Avertissement d\'absences': { titre: 'Avertissement pour absences', ton: 'avertissement' },
  'Contrat de remédiation': { titre: 'Contrat de remédiation', ton: 'contrat' },
  'Recommandation de réorientation': { titre: 'Réorientation recommandée', ton: 'conseil' },
};
const CONSTAT = { 'Atteints': 'Objectifs atteints', 'Partiellement atteints': 'Objectifs atteints en partie', 'Non atteints': 'Objectifs non atteints' };

/** Les lignes de `get_my_preconisations` → ce que la page affiche. Un type inconnu n'est pas montré. */
export function lireSuivi(lignes) {
  return (lignes || []).filter((r) => MOTS[r.kind]).map((r) => {
    const { titre, ton } = MOTS[r.kind];
    return {
      cle: r.name, titre, ton, semestre: r.academic_term || '', contenu: r.details || '',
      objectifs: ton === 'contrat' ? r.objectives || '' : '', accompagnement: ton === 'contrat' ? r.support_plan || '' : '',
      constat: ton === 'contrat' ? CONSTAT[r.finding] || '' : '',
      // Un avertissement reste au dossier, même clos : « terminé » ne se dit que d'un contrat ou d'un conseil.
      termine: ton !== 'avertissement' && r.status === 'Clôturée' ? r.closed_on || true : null,
      note: ton === 'conseil' ? 'C’est un conseil : rien ne change tant que vous n’avez pas demandé une réorientation.' : '',
    };
  });
}

// S1 — MANDAT-39, lot 20 (T4-41) : les résultats publiés des évaluations d'un enseignant, rangés pour la page.
// Le serveur ne rend que les siens, dès cinq réponses, et jamais une réponse individuelle (DEC-056).

const jour = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};
const decimal = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/** L'échelle d'une question : 5, 10, ou `null` pour une question à choix. */
export function echelle(type) {
  const m = /1-(5|10)$/.exec(type || '');
  return m ? Number(m[1]) : null;
}

function comptes(distribution) {
  try {
    const d = typeof distribution === 'string' ? JSON.parse(distribution) : distribution;
    return Object.entries(d || {}).map(([cle, n]) => [cle, Number(n) || 0]);
  } catch {
    return [];
  }
}

/** Une question : son intitulé, sa moyenne si c'est une échelle, et le nombre de réponses par note ou par option. */
export function lireQuestion(r) {
  const max = echelle(r.question_type);
  const lus = comptes(r.distribution);
  let parts;
  if (max) {
    const parNote = new Map(lus.map(([cle, n]) => [Number(cle), n]));
    parts = Array.from({ length: max }, (_, i) => max - i).map((note) => ({ libelle: String(note), nombre: parNote.get(note) || 0 }));
  } else {
    parts = lus.map(([libelle, nombre]) => ({ libelle, nombre })).sort((a, b) => b.nombre - a.nombre || a.libelle.localeCompare(b.libelle, 'fr'));
  }
  // La barre dit la part des répondants : 3 sur 6 en remplit la moitié.
  const base = Math.max(1, r.response_count || 0, ...parts.map((p) => p.nombre));
  return {
    cle: r.name,
    intitule: r.question_text || 'Question retirée du questionnaire',
    theme: r.category || '',
    moyenne: max && r.mean_score != null ? `${decimal(r.mean_score)} sur ${max}` : '',
    plusieurs: r.question_type === 'Choix multiple',
    parts: parts.map((p) => ({ ...p, largeur: Math.round((100 * p.nombre) / base) })),
  };
}

/** Les campagnes, de la plus récente à la plus ancienne ; les questions rangées par thème. */
export function lireEvaluations(lignes) {
  const parCampagne = new Map();
  for (const r of lignes || []) {
    if (!parCampagne.has(r.campaign)) {
      parCampagne.set(r.campaign, {
        cle: r.campaign,
        fin: String(r.end_date || ''),
        module: r.course_label || 'Module non précisé',
        groupe: r.group_label || '',
        moment: r.campaign_type === 'Finale' ? 'En fin de module' : r.campaign_type ? 'En cours de module' : '',
        jusquau: jour(r.end_date),
        reponses: r.response_count || 0,
        avertissement: r.publication_status === 'Publié avec avertissement' ? 'Peu de réponses : à lire avec prudence.' : '',
        questions: [],
      });
    }
    parCampagne.get(r.campaign).questions.push(lireQuestion(r));
  }
  const campagnes = [...parCampagne.values()].sort((a, b) => b.fin.localeCompare(a.fin) || a.module.localeCompare(b.module, 'fr'));
  for (const c of campagnes) c.questions.sort((a, b) => a.theme.localeCompare(b.theme, 'fr') || a.intitule.localeCompare(b.intitule, 'fr'));
  return campagnes;
}

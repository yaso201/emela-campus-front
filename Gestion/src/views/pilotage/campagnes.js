// S2 — MANDAT-41, lot 10 (D23) : une campagne se lit en français de bureau, et chaque acte dit ce qu'il change avant de se faire.
export const jour = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
const pluriel = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs : un);

export const TYPES = { 'Intermédiaire': 'en cours de module', Finale: 'en fin de module' };
export const SANS_REPONSE = { Strict: 'L’étudiant est bloqué dans son espace', Avertissement: 'L’étudiant est averti, sans blocage', 'Désactivé': 'Aucune suite' };
const PASTILLES = { Brouillon: 'brouillon', 'Planifiée': 'propose', Ouverte: 'recue', Close: 'valide', Suspendue: 'suspendue', 'Annulée': 'annulee', 'Archivée': 'brouillon' };
export const pastille = (statut) => PASTILLES[statut] || 'brouillon';

// Lot 34 : un module tenu par plusieurs enseignants a une évaluation du module, puis une par enseignant (D03 § 6.3) ; elles se lisaient pareilles.
export const surQui = (c) => (c.evaluation_scope === 'Enseignant' ? c.instructor_name || 'un enseignant' : c.evaluation_scope === 'Module' && !c.instructor_name ? 'le module entier' : '');
const aujourdhui = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
/** Une campagne née après ses dates ne s'ouvre pas seule : la nuit n'ouvre que celles qui courent encore. */
export const datesPassees = (c, ceJour = aujourdhui()) => c.status === 'Planifiée' && !!c.end_date && c.end_date < ceJour;
export const troptard = (c) => 'Elle ne s’ouvrira pas seule.' + (c.acts?.length ? ' Ouvrez-la avec un nouveau dernier jour, ou annulez-la.' : '');

export const enLigne = (c) => ({ id: c.name, title: c.course_name || c.course, subtitle: [surQui(c), c.student_group, TYPES[c.campaign_type] || c.campaign_type].filter(Boolean).join(' · ') + ' · ' + pluriel(c.response_count || 0, 'réponse', 'réponses') + ' sur ' + (c.target_count || 0),
  status: pastille(c.status), statusLabel: c.status, due: c.status === 'Ouverte' ? 'jusqu’au ' + jour(c.end_date) : datesPassees(c) ? 'dates passées' : c.status === 'Planifiée' ? 'dès le ' + jour(c.start_date) : '' });

/** Ce qu'un acte change, avant de le faire. */
export function effet(statut, c, ceJour = aujourdhui()) {
  const strict = c.blocking_mode === 'Strict';
  return {
    'Planifiée': 'La campagne s’ouvrira seule le ' + jour(c.start_date) + '.',
    Ouverte: (c.status === 'Suspendue' ? 'Les étudiants peuvent de nouveau répondre.' : 'Les étudiants reçoivent l’évaluation dans leur espace' + (c.start_date > ceJour ? ', sans attendre le ' + jour(c.start_date) : '') + '.')
      + (strict ? ' Chacun reste bloqué jusqu’à sa réponse, sauf dispense.' : ''),
    Suspendue: 'Plus personne ne peut répondre' + (strict ? ', et les blocages sont levés' : '') + '. Vous pourrez la rouvrir.',
    Close: 'Plus personne ne peut répondre, et les moyennes se calculent. Une campagne close ne se rouvre pas.',
    'Annulée': 'La campagne n’aura pas lieu. Ce choix est définitif.',
    'Archivée': 'La campagne reste lisible, et compte dans la synthèse de son année.',
  }[statut] || '';
}
export const definitif = (statut) => ['Close', 'Annulée', 'Archivée'].includes(statut);

/** Les étudiants à relancer d'abord : ceux que la campagne bloque, puis ceux qui n'ont pas répondu. */
const rang = (e) => (e.is_blocked ? 0 : e.response !== 'Soumise' && !e.exemption ? 1 : e.exemption ? 2 : 3);
export const parUrgence = (etudiants) => [...(etudiants || [])].sort((a, b) => rang(a) - rang(b) || a.student_name.localeCompare(b.student_name, 'fr'));
export const reponse = (e) => ({ Soumise: 'A répondu', Brouillon: 'A commencé' }[e.response] || 'N’a pas répondu');

export const suivi = (etudiants) => {
  const l = etudiants || [];
  const n = (f) => l.filter(f).length;
  return [pluriel(n((e) => e.response === 'Soumise'), 'réponse', 'réponses') + ' sur ' + l.length, pluriel(n((e) => e.is_blocked), 'étudiant bloqué', 'étudiants bloqués'), pluriel(n((e) => e.exemption), 'dispense', 'dispenses')].join(' · ');
};

const nombre = (n) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
/** Une question notée montre sa moyenne ; une question à choix, la part de chaque réponse. */
export function question(q) {
  const total = q.distribution.reduce((s, d) => s + d.count, 0);
  return { ...q, dit: q.scale ? nombre(q.mean) + ' / ' + q.scale : '', part: q.scale ? Math.min(100, (q.mean / q.scale) * 100) : 0,
    choix: q.scale ? [] : q.distribution.map((d) => ({ ...d, part: total ? (d.count / total) * 100 : 0 })) };
}

export const pourquoiRien = { open: 'Les résultats se calculent à la clôture.', hidden: 'Moins de cinq réponses : pour que personne ne soit reconnu, rien ne se publie.' };
export const sansCommentaire = { open: 'Les commentaires se lisent après la clôture.', hidden: 'Moins de dix réponses : pour que personne ne soit reconnu, les commentaires ne se publient pas.', none: 'Aucun commentaire.' };

/** La synthèse d'une année, dans l'ordre où elle se lit. */
export function synthese(rendu) {
  const k = Object.fromEntries((rendu?.kpis || []).map((x) => [x.code, x]));
  const part = k['TE-KPI-01'];
  const note = k['TE-KPI-02'];
  return {
    campagnes: part?.detail.campaigns_counted || 0,
    participation: { dit: nombre(Math.round((part?.value || 0) * 1000) / 10) + ' %', texte: (part?.detail.total_responses || 0) + ' réponses sur ' + (part?.detail.total_targets || 0) + ' attendues' },
    note: { dit: note?.value == null ? '—' : nombre(note.value) + ' / 5', texte: note?.value == null ? 'Aucune campagne n’a assez de réponses' : 'moyenne des questions notées' },
    modules: (k['TE-KPI-03']?.value || []).map((m) => ({ cle: m.course, label: m.course, dit: nombre(m.avg_score) + ' / 5', part: Math.min(100, (m.avg_score / 5) * 100) })),
    commentaires: k['TE-KPI-05']?.value.total_verbatims || 0,
  };
}

/** Le rattrapage dit ce qu'il a fait, et ce qu'il n'a pas pu faire. */
export function rattrapage(rendu) {
  const { synced = 0, errors = 0 } = rendu?.referentials || {};
  const fait = synced ? pluriel(synced, 'module a retrouvé sa campagne', 'modules ont retrouvé leur campagne') + '.' : 'Aucune campagne ne manquait.';
  return errors ? { ok: false, text: fait + ' ' + pluriel(errors, 'module n’a pas pu être rattrapé', 'modules n’ont pas pu être rattrapés') + ' : lisez la page « Intégrations ».' } : { ok: true, text: fait };
}
export const sousTitre = (c) => [surQui(c), c.student_group, c.academic_term].filter(Boolean).join(' · ');
export const libelleRelecture = (tous, gardes) => (gardes === tous ? 'Tout publier' : gardes ? 'Publier ' + gardes + ' et supprimer ' + (tous - gardes) : 'Tout supprimer');

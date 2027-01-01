/**
 * Files de travail — « À traiter » (grappe 1) et les files de décision.
 *
 * ⚠ R-02 : une file de DÉCISION arrive déjà filtrée de l'instructeur ; le
 * front ne filtre rien. Le périmètre du filtre serveur est aujourd'hui limité
 * à deux procédures (retour de congé, constat d'abandon) — l'écran « en attente
 * d'un autre décideur » le dit plutôt que de promettre une exhaustivité qu'il
 * n'a pas.
 *
 * 🟢 Les chemins de ce module sont CONFRONTÉS et re-pointés par la table de
 * correspondance (F3-MAP) : chassis.get_work_queue, get_work_queue_counts,
 * list_stalled_dossiers. L'avertissement d'origine (« supposés, non
 * confrontés » — les deux documents se contredisaient) est levé.
 */
import { call } from './client.js';

/**
 * S1 — MANDAT-40, lot 63 (E-42) : un domaine du serveur, l'écran qui le traite (clé de la navigation) et son libellé. Le
 * serveur nomme ses domaines (`work_queue._DOMAIN_LABELS`) ; l'écran attendait les siens, et la ligne arrivait vide.
 */
const DOSSIER = (label) => ({ ecran: 'dossiers', label, query: 'numero' });
export const FILE_DOMAINES = {
  coa: DOSSIER('Demandes de congé'), retour_conge: DOSSIER('Retours de congé'), reorientation: DOSSIER('Réorientations'),
  reliquats: { ecran: 'debts', label: 'Reliquats d’UE', query: 'numero' }, // S2 — MANDAT-41, lot 8 (DEC-370)
  demission: DOSSIER('Démissions'), abandon: DOSSIER('Constats d’abandon'), discipline: DOSSIER('Discipline'),
  releves: { ecran: 'documents', label: 'Relevés et attestations' }, notes: { ecran: 'grades', label: 'Soumissions de notes' },
  corrections_notes: { ecran: 'grades', label: 'Notes à corriger' }, // S2 — MANDAT-41, lot 33
  modifications_note: { ecran: 'grades', label: 'Modifications de note' }, justificatifs: { ecran: 'justificatifs', label: 'Justificatifs d’absence' },
  maquettes: { ecran: 'structure', label: 'Maquettes à valider' }, service: { ecran: 'service-validate', label: 'Répartitions de service' },
  diplomation: { ecran: 'graduation', label: 'Dossiers de diplomation' }, deliberations: { ecran: 'deliberation', label: 'Délibérations' },
  // S2 — MANDAT-41, lot 6 (DEC-394).
  groupes_departs: { ecran: 'groups', label: 'Étudiants partis ou réorientés, encore dans un groupe' }, support: { ecran: 'support', label: 'Demandes de support', query: 'numero' },
  verifications: { ecran: 'verifications', label: 'Vérifications de pièces' }, // S2 — MANDAT-42 (DEC-390, E-42-5)
};
/** S2 — MANDAT-41, lot 8 : les écrans qui savent maintenant ouvrir l'objet lui-même, et ce qu'ils lisent à l'adresse. */
const OUVRE = { releves: 'numero', notes: 'numero', modifications_note: 'numero', corrections_notes: 'numero', diplomation: 'numero', deliberations: 'deliberation' };
const AVEC = { modifications_note: { onglet: 'demandes' }, corrections_notes: { onglet: 'moyennes' } };
export function adresseDe({ domain, name, id = '' }) {
  // Lot 31 : un jury dont les reliquats restent à enregistrer ouvre l'enregistrement, sur ce jury.
  if (domain === 'reliquats' && id.startsWith('Deliberation ')) return { jury: name };
  const cle = FILE_DOMAINES[domain].query || OUVRE[domain];
  return { ...AVEC[domain], ...(cle ? { [cle]: name } : {}) };
}
const jour = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');

/** La ligne du serveur, dite pour l'écran : l'acte attendu, la personne, l'échéance. Rien n'est déduit. */
export function ligneDeFile(i) {
  const d = i.deadline || {};
  const acte = String(i.act || '');
  return {
    id: i.doctype + ' ' + i.name, name: i.name, domain: i.domain, status: i.status || '', statusLabel: i.status || 'À traiter',
    title: acte.charAt(0).toUpperCase() + acte.slice(1),
    subtitle: [i.student_name || i.student || i.course || i.program, i.name].filter(Boolean).join(' · '),
    due: d.due_on ? 'échéance le ' + jour(d.due_on) : i.created ? 'depuis le ' + jour(i.created) : '',
    overdue: d.state === 'échue',
  };
}

/**
 * Tout ce qui attend un geste de cette personne, tous domaines confondus.
 * 🟢 Re-pointé par la table de correspondance (F3-MAP) — chassis.py.
 */
export const listWorkQueue = async () => {
  // `only_mine` : « ce qui attend un geste de VOUS » — le serveur trie par rôle, l'écran ne compare jamais un rôle.
  const r = await call('portal_app.api.academic.chassis.get_work_queue', { limit: 500, only_mine: 1 });
  return { total: r.total, items: (r.items || []).map(ligneDeFile) };
};

/**
 * Le compte par domaine — sert les pastilles de navigation.
 * 🟢 Re-pointé par la table de correspondance (F3-MAP) — chassis.py.
 */
export const workQueueCounts = async () => {
  const r = await call('portal_app.api.academic.chassis.get_work_queue_counts', { only_mine: 1 });
  const by_domain = {};
  for (const [cle, n] of Object.entries(r.counts || {})) {
    const ecran = FILE_DOMAINES[cle]?.ecran;
    if (ecran) by_domain[ecran] = (by_domain[ecran] || 0) + n;
  }
  return { total: r.total || 0, overdue: r.overdue || 0, by_domain };
};

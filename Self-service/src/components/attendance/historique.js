// S1 — MANDAT-39, lot 21 : l'historique des présences de l'étudiant, tel que le serveur le rend, mis en mots.
// Aucun taux ni seuil ici : l'accueil les porte. L'état de chaque séance et « à justifier » viennent du serveur.
import { formatDay, formatSlot } from './format.js';

const ETATS = {
  present: { visuel: 'validated', libelle: 'Présent' },
  absent: { visuel: 'rejected', libelle: 'Absent' },
  leave: { visuel: 'withdrawn', libelle: 'Absence justifiée' },
  to_review: { visuel: 'in-review', libelle: 'À vérifier', note: 'Votre signature et l’appel ne disent pas la même chose : la scolarité tranche.' },
  scanned_only: { visuel: 'pending', libelle: 'Signature reçue', note: 'La séance n’est pas encore consolidée.' },
};
const mois = (date) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));

export function lireSeance(e, rang = 0) {
  const etat = ETATS[e.consolidated_status] || { visuel: 'pending', libelle: 'Inconnu' };
  return {
    cle: e.mode_a_record || e.mode_b_scan || String(rang),
    module: e.course_name || 'Séance sans module',
    quand: [e.date ? formatDay(e.date) : 'Date inconnue', formatSlot(e.from_time, e.to_time)].filter(Boolean).join(' · '),
    ou: [e.instructor_name, e.room_name].filter(Boolean).join(' · '),
    visuel: etat.visuel,
    libelle: e.late ? 'Présent, en retard' : etat.libelle,
    note: etat.note || '',
    aJustifier: e.to_justify === true,
    aContester: e.contestable_session || '',
    absence: ['absent', 'leave', 'to_review'].includes(e.consolidated_status),
    mois: e.date ? mois(e.date) : 'Sans date',
  };
}

/** Les séances par mois, la plus récente d'abord (l'ordre du serveur) ; `absences` : ne garder que les absences. */
export function parMois(historique, { absences = false } = {}) {
  const groupes = [];
  for (const s of (historique?.entries || []).map(lireSeance)) {
    if (absences && !s.absence) continue;
    if (groupes.at(-1)?.titre !== s.mois) groupes.push({ titre: s.mois, seances: [] });
    groupes.at(-1).seances.push(s);
  }
  return groupes;
}

/** S2 — MANDAT-42, lot 27 : les absences que l'étudiant peut contester, sans celles dont une demande attend déjà sa réponse. */
export function seancesAContester(historique, demandes = []) {
  const enCours = new Set(demandes.filter((d) => !['Approved', 'Rejected'].includes(d.status)).map((d) => d.attendance_session));
  return (historique?.entries || []).map(lireSeance).filter((s) => s.aContester && !enCours.has(s.aContester))
    .map((s) => ({ seance: s.aContester, libelle: `${s.module} · ${s.quand}` }));
}

/** Le décompte, en phrases courtes ; un compte nul ne se dit pas, sauf présences et absences. */
export function decompte(historique) {
  const r = historique?.summary;
  if (!r) return [];
  const retards = historique.entries.filter((e) => e.late).length;
  return [
    { libelle: 'Présences', nombre: r.present, detail: retards ? `dont ${retards} en retard` : '' },
    { libelle: 'Absences', nombre: r.absent },
    { libelle: 'Absences justifiées', nombre: r.leave },
    { libelle: 'À vérifier', nombre: r.to_review },
    { libelle: 'Signatures reçues', nombre: r.scanned_only },
  ].filter((x, i) => i < 2 || x.nombre);
}

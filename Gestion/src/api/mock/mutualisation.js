// S1 — MANDAT-40, lot 16 : le taux de mutualisation de deux filières (`reorientation.get_mutualization_rate`).
import { denied } from '../client.js';

const LECTEURS = ['Directeur des Études', 'Direction', 'Director', 'Education Manager', 'Responsable de formation'];
const UES = [['UE-11', 'Algorithmique', 6, true], ['UE-12', 'Mathématiques discrètes', 6, false],
  ['UE-13', 'Compétences transversales', 3, true], ['UE-14', 'Systèmes d’exploitation', 6, true], ['UE-15', 'Projet logiciel', 9, false]];

export function mutualisation(p = {}, roles = []) {
  if (!roles.some((r) => LECTEURS.includes(r))) {
    throw denied('Le taux de mutualisation se lit par la commission (DE/RF concerné) ou la direction.');
  }
  // Le second semestre du simulacre n'a pas encore d'offre : le taux n'y est pas calculable.
  const ues = String(p.academic_term || '').startsWith('T-2') ? [] : UES.map(([ue, label, ects, shared]) =>
    ({ ue, label, ects, owner_program: p.origin_program, shared }));
  const somme = (l) => l.reduce((t, u) => t + u.ects, 0);
  const total = somme(ues);
  const communs = somme(ues.filter((u) => u.shared));
  return { origin_program: p.origin_program, target_program: p.target_program, academic_term: p.academic_term,
    rate: total ? Math.round((10000 * communs) / total) / 100 : null, total_ects: total, shared_ects: communs, ues, note: '' };
}

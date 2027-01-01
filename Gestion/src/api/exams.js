/**
 * Épreuves — la lecture qui manquait aux actes (S1, MANDAT-39 lot 7) :
 * `portal_app/api/academic/s1_evaluations.py`. Les actes eux-mêmes vivent dans `planning.js`.
 */
import { call } from './client.js';

/**
 * Qui peut être inscrit à l'épreuve et ne l'est pas encore : `{ academic_year, items, truncated }`. La règle est celle
 * de `add_exam_students` (une inscription soumise au programme de l'épreuve, quelle qu'en soit l'année) ; garde
 * `write:exams`. Lire n'inscrit personne.
 */
export const listExamCandidates = (exam_schedule, query = '') =>
  call('portal_app.api.academic.s1_evaluations.list_exam_candidates', { exam_schedule, query: query || null });

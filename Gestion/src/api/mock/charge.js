// S1 — MANDAT-40, lot 18 : les séances tenues, dérivées du rapprochement simulé.
import { serviceReconciliation } from './fixtures.js';

/** `get_service_realized(instructor, academic_year)` : des séances de deux heures, à hauteur du réalisé de chaque ligne. */
export function serviceRealized(params = {}) {
  const r = serviceReconciliation(params);
  const lignes = [...r.lines.map((l) => ({ ...l, mutualized: l.shared_key })), ...r.unplanned_realized];
  const sessions = lignes.flatMap((l, i) => Array.from({ length: Math.ceil(l.realized_hours / 2) }, (_, k) => ({
    name: 'CS-R-' + i + '-' + k, course: l.course, activity_type: l.activity_type, date: '2026-10-' + String(5 + ((i * 3 + k) % 24)).padStart(2, '0'),
    hours: Math.min(2, l.realized_hours - k * 2), mutualized: !!l.mutualized, program: l.program }))).sort((a, b) => a.date.localeCompare(b.date));
  return { instructor: params.instructor, academic_year: r.academic_year, as_of: r.computed_at, sessions, per_course_activity: [], out_of_scope_hours: 0,
    total_hours: sessions.reduce((t, s) => t + s.hours, 0), mutualized_deduplicated: sessions.some((s) => s.mutualized) ? 1 : 0, zero_duration_sessions: 0, note: '' };
}

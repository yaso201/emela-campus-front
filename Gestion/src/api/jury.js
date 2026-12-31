/**
 * S2 — MANDAT-41, lot 5 (DEC-392) : le jury. Le règlement dit qui siège, le directeur de l'institution préside et clôt, ou le
 * représentant qu'il désigne pour CE jury. Le serveur garde tout ; l'écran propose des personnes et lit ce qu'il a le droit de faire.
 *
 * `kind` : « deliberation » (jury de progression) ou « graduation » (jury de diplôme).
 */
import { call } from './client.js';

const JURY = 'portal_app.api.academic.jury.';

/** 🟢 `jury.get_jury_options(kind, program)` — EM, GA, Director. Les sièges, qui peut les occuper, qui peut représenter le président. */
export const getJuryOptions = (p) => call(JURY + 'get_jury_options', { kind: p.kind, program: p.program });

/** 🟢 `jury.set_jury(deliberation, jury_members)` — EM, GA. ÉCRITURE. Le jury entier : `[{ member_role, user }]`. */
export const setJury = (p) => call(JURY + 'set_jury', { deliberation: p.deliberation, jury_members: JSON.stringify(p.jury_members) });

/** 🟢 `jury.designate_representative(kind, name, representative, quality)` — le président du jury. ÉCRITURE. Sans `representative` : il reprend la main. */
export const designateRepresentative = (p) => call(JURY + 'designate_representative',
  { kind: p.kind, name: p.name, representative: p.representative || null, quality: p.quality || null });

/** 🟢 `jury.issue_deliberation_minutes(deliberation)` — la présidence. ÉCRITURE. Pour un jury clos avant que la forme soit validée. */
export const issueDeliberationMinutes = (p) => call(JURY + 'issue_deliberation_minutes', { deliberation: p.deliberation });

/** 🟢 `jury.get_graduation_session(name)` — la présidence. Les dossiers de la même séance, avant son procès-verbal. */
export const getGraduationSession = (p) => call(JURY + 'get_graduation_session', { name: p.name });

/** 🟢 `jury.issue_graduation_minutes(name, attendance, session_start, session_end, session_location, observations)` — la présidence. ÉCRITURE. */
export const issueGraduationMinutes = (p) => call(JURY + 'issue_graduation_minutes', {
  name: p.name, attendance: JSON.stringify(p.attendance), session_start: p.session_start || null, session_end: p.session_end || null,
  session_location: p.session_location || null, observations: p.observations || null });

/** 🟢 `jury.get_jury_minutes_pdf(name)`. Un fichier : le navigateur l'ouvre, `call` ne le lit pas. */
export const lienProcesVerbal = (name) => '/api/method/' + JURY + 'get_jury_minutes_pdf?name=' + encodeURIComponent(name);

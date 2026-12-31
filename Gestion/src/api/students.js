/** S2 — MANDAT-42, lot 7 (DEC-394, C-10) — les étudiants créés hors de l'admission [Gestionnaire académique].
 *  Serveur : `portal_app.api.academic.student_creation`. */
import { call } from './client.js';

const SC = 'portal_app.api.academic.student_creation.';

export const listStudentsOutsideAdmission = () => call(SC + 'list_students_outside_admission', {});
/** `person` : c'est cette personne déjà connue ; `distinct` : c'est quelqu'un d'autre. Sans l'un ni l'autre, le serveur rend
 *  d'abord qui ressemble (`outcome: 'a_verifier'`), et n'écrit rien. */
export const createStudentOutsideAdmission = (p) => call(SC + 'create_student_outside_admission', {
  first_name: p.first_name, last_name: p.last_name, gender: p.gender, date_of_birth: p.date_of_birth, email: p.email, phone: p.phone ?? null,
  program: p.program, academic_level: p.academic_level, academic_year: p.academic_year, academic_term: p.academic_term ?? null,
  reason: p.reason, person: p.person ?? null, distinct: p.distinct ? 1 : 0,
});

/** Les services du portail, tuiles de l'accueil de l'espace [administration des accès] : `portal_app.api.bff.portal_services`. */
const PS = 'portal_app.api.bff.portal_services.';
export const listPortalServices = () => call(PS + 'list_portal_services', {});
/** Sans `name`, une tuile de plus ; avec, celle-là. `is_active` à 0 la retire de l'accueil. */
export const savePortalService = (p) => call(PS + 'save_portal_service', {
  name: p.name ?? null, service_name: p.service_name, target_url: p.target_url, icon: p.icon, audience: JSON.stringify(p.audience || []),
  description: p.description ?? null, display_order: p.display_order || 0, is_active: p.is_active ? 1 : 0,
});

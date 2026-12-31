/**
 * S1 — MANDAT-40, lot 4 (B-8) — les référentiels que seul le Desk tenait : sites, partenaires, choix de parcours.
 *
 * 🟢 `structure.list_sites()` [staff] : `[{name, code, pays, site, actif, par_defaut, modified}]`.
 * 🟢 `structure.list_partners()` [staff] : `[{name, code, nom, pays, modified}]`.
 * 🟢 `create_site`, `update_site`, `create_partner`, `update_partner` [GA, SM] (clé `write:charpente`) → `{name}`.
 * 🟢 `structure.list_path_choices(program, academic_year)` [GA, EM, SM] : `{program, academic_year, pools: [{key, label,
 * academic_term, to_choose, automatic, unmarked, start_date, levels, options: [{key, parcours, course_ue, label, ues}]}],
 * students: [{student, student_name, academic_level, academic_level_label, choice, notes, modified, options: [{key, parcours,
 * course_ue, label, fixed_from, frozen}], pending: [clé de pool], closed}]}` ; `closed` dit pourquoi rien ne se pose (parti, ou
 * passé à une autre filière), sinon `null`.
 * 🟢 `create_path_choice`, `update_path_choice` [GA, SM] (clé `write:groups`) → `{name}`. ÉCRITURE.
 * `modified` est la version lue : une fiche changée depuis se refuse (409).
 */
import { call } from './client.js';

const ST = 'portal_app.api.academic.structure.';
export const listSites = () => call(ST + 'list_sites', {});
export const createSite = (p) => call(ST + 'create_site', { values: p.values });
export const updateSite = (p) => call(ST + 'update_site', { site: p.name, values: p.values, modified: p.modified });
export const listPartners = () => call(ST + 'list_partners', {});
export const createPartner = (p) => call(ST + 'create_partner', { values: p.values });
export const updatePartner = (p) => call(ST + 'update_partner', { partner: p.name, values: p.values, modified: p.modified });

export const listPathChoices = (p) => call(ST + 'list_path_choices', { program: p.program, academic_year: p.academic_year });
export const createPathChoice = (p) => call(ST + 'create_path_choice',
  { student: p.student, program: p.program, options: p.options, notes: p.notes });
export const updatePathChoice = (p) => call(ST + 'update_path_choice',
  { choice: p.choice, options: p.options, notes: p.notes, modified: p.modified });

// S1 — MANDAT-40, lot 35 — les documents obligatoires (`Mandatory Document`), sous la clé `read:mandatory_documents`.
/** 🟢 `structure.list_mandatory_documents()` : `{can_create, documents: [{…, acts, can_edit, active_questions, validations}]}`. */
export const listMandatoryDocuments = () => call(ST + 'list_mandatory_documents', {});
/** 🟢 `structure.get_mandatory_document(name)` : son texte, et le motif du dernier renvoi. */
export const getMandatoryDocument = (p) => call(ST + 'get_mandatory_document', { name: p.name });
/** 🟢 `structure.save_mandatory_document(name, values, modified)`. ÉCRITURE. Crée un brouillon, ou modifie celui qui est nommé. */
export const saveMandatoryDocument = (p) => call(ST + 'save_mandatory_document', { name: p.name, values: p.values, modified: p.modified });
/** 🟢 `structure.save_mandatory_document_quiz(name, questions, modified)`. ÉCRITURE. Remplace le quiz d'un brouillon (S2 — MANDAT-41, lot 6). */
export const saveMandatoryDocumentQuiz = (p) => call(ST + 'save_mandatory_document_quiz', { name: p.name, questions: p.questions, modified: p.modified });
/** 🟢 `structure.move_mandatory_document(name, status, modified, reason)`. ÉCRITURE. Le motif accompagne un renvoi. */
export const moveMandatoryDocument = (p) => call(ST + 'move_mandatory_document', { name: p.name, status: p.status, modified: p.modified, reason: p.reason });

// S1 — MANDAT-40, lot 48 — les questionnaires d'évaluation des enseignements (`Evaluation Questionnaire`), sous la clé `read:questionnaires`.
/** 🟢 `structure.list_evaluation_questionnaires()` : `{can_create, types, categories, questionnaires: [{name, questionnaire_name, is_active, campaigns, has_sections, can_edit, modified, questions: [{name, question_text, question_type, category, options, is_mandatory}]}]}`. */
export const listEvaluationQuestionnaires = () => call(ST + 'list_evaluation_questionnaires', {});
/** 🟢 `structure.save_evaluation_questionnaire(name, values, modified)`. ÉCRITURE. Crée, ou modifie celui qui est nommé tant qu'aucune campagne ne l'emploie. */
export const saveEvaluationQuestionnaire = (p) => call(ST + 'save_evaluation_questionnaire', { name: p.name, values: p.values, modified: p.modified });
/** 🟢 `structure.use_evaluation_questionnaire(name, is_active, modified)`. ÉCRITURE. Met en service, et éteint alors les autres (`stopped`) ; ou éteint. */
export const useEvaluationQuestionnaire = (p) => call(ST + 'use_evaluation_questionnaire', { name: p.name, is_active: p.is_active, modified: p.modified });

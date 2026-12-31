/**
 * S2 — MANDAT-41, lot 10 — les indicateurs du campus (D21) et les campagnes d'évaluation des enseignements (D23).
 *
 * 🟢 `kpi_trends.list_kpis_paginated(category, page, page_size)` [matrice D04 § 6.8] : `{items: [{name, kpi_name, category, formula, last_value,
 * last_computed_at, per_term, display: {state, unit, reading, breakdown: [{label, value}]}}], categories, total}`. `state` : `value`, `empty`
 * (rien à compter), `unavailable` (ne se calcule pas, la phrase dit pourquoi) ou `never`.
 * 🟢 `kpi_trends.get_kpi_trend(indicator_id, periods)` : `{periods: [{period, value, display}]}`, pour les indicateurs `per_term`.
 * 🟢 `kpi_trends.refresh_kpis(category)` → `{computed, errors}`. ÉCRITURE : la dernière valeur, rien d'autre.
 *
 * 🟢 `campagnes.list_campaigns(status, academic_term)` : `{campaigns, terms, statuses, can_read_summary, can_sync, questionnaire_ready}`.
 * 🟢 `campagnes.get_campaign(name)` : la fiche. `students`, `results` et `comments` sont `null` pour qui n'a pas à les lire ; `acts` nomme les
 * états où le lecteur peut la mener. Les actes rendent la fiche relue. `modified` est la version lue (409 si elle a changé).
 * 🟢 `insights_export.get_te_kpis(academic_year)` [EM, Quality Manager, administration technique] : `{kpis: [{code, value, detail}]}`, `TE-KPI-01` à `05`.
 * 🟢 `integration_sync.run_full_sync`, `sync_student_to_eval` [administration technique]. ÉCRITURE : rattrapages, sans effet si rien ne manque.
 */
import { call } from './client.js';

const KPI = 'insights_app.lanem_insights.api.kpi_trends.';
const CAMP = 'teaching_eval.eval_core.api.campagnes.';
const SYNC = 'teaching_eval.eval_core.api.integration_sync.';

export const listKpis = () => call(KPI + 'list_kpis_paginated', { page_size: 100 });
export const getKpiTrend = (p) => call(KPI + 'get_kpi_trend', { indicator_id: p.indicator_id, periods: p.periods });
export const refreshKpis = (p) => call(KPI + 'refresh_kpis', { category: p.category });

export const listCampaigns = (p) => call(CAMP + 'list_campaigns', { status: p?.status, academic_term: p?.academic_term });
export const getCampaign = (p) => call(CAMP + 'get_campaign', { name: p.name });
export const setCampaignStatus = (p) => call(CAMP + 'set_campaign_status', { name: p.name, status: p.status, end_date: p.end_date, modified: p.modified });
export const setExemption = (p) => call(CAMP + 'set_exemption', { name: p.name, student: p.student, reason: p.reason, modified: p.modified });
export const removeExemption = (p) => call(CAMP + 'remove_exemption', { name: p.name, student: p.student, modified: p.modified });
export const setCommentReview = (p) => call(CAMP + 'set_comment_review', { name: p.name, review: p.review, modified: p.modified });
export const publishComments = (p) => call(CAMP + 'publish_comments', { name: p.name, excluded: p.excluded });
export const getSummary = (p) => call('teaching_eval.eval_core.api.insights_export.get_te_kpis', { academic_year: p.academic_year, kpi_codes: 'TE-KPI-01,TE-KPI-02,TE-KPI-03,TE-KPI-05' }); // jamais TE-KPI-04 : l'enseignant (règlement 46.3)

export const runFullSync = () => call(SYNC + 'run_full_sync', {});
export const syncStudentToEval = (p) => call(SYNC + 'sync_student_to_eval', { student_name: p.student });

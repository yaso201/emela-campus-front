// S1 — MANDAT-40, lot 48 : les questionnaires d'évaluation, gardés en mémoire. Les refus sont ceux du serveur.
import { denied } from '../client.js';

const refuser = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const [EM, QM] = ['Education Manager', 'Quality Manager'];
const TYPES = ['Échelle 1-5', 'Échelle 1-10', 'Choix simple', 'Choix multiple', 'Texte libre'];
const CATEGORIES = ['Objectifs', 'Organisation', 'Clarté', 'Rythme', 'Disponibilité', 'Conditions', 'Atteinte', 'Satisfaction'];
let suite = 0;
const question = (question_text, question_type, category, is_mandatory = 1, options = []) => ({ name: 'Q' + (suite += 1), question_text, question_type, category, options, is_mandatory });
const questionnaires = [
  { name: 'QUEST-00001', questionnaire_name: 'Évaluation des enseignements 2025-2026', is_active: 1, campaigns: 34, has_sections: false, modified: '2025-10-01 09:00:00', questions: [
    question('Les objectifs du module étaient-ils clairs ?', 'Échelle 1-5', 'Objectifs'), question('Le rythme vous convenait-il ?', 'Choix simple', 'Rythme', 1, ['Trop lent', 'Juste', 'Trop rapide']),
    question('Que faudrait-il changer ?', 'Texte libre', 'Satisfaction', 0)] },
  { name: 'QUEST-00002', questionnaire_name: 'Évaluation des enseignements 2026-2027', is_active: 0, campaigns: 0, has_sections: false, modified: '2026-12-01 09:00:00', questions: [
    question('Les objectifs du module étaient-ils clairs ?', 'Échelle 1-5', 'Objectifs'), question('Le support de cours vous a-t-il aidé ?', 'Échelle 1-5', 'Clarté')] },
];
const garder = (roles, permis) => { if (!roles.some((r) => permis.includes(r))) throw denied('Accès non autorisé.'); };
const trouver = (p) => questionnaires.find((d) => d.name === p.name) || refuser('Questionnaire introuvable.');

export function lister(p, roles) {
  garder(roles, [EM, QM]);
  const redige = roles.includes(QM);
  return { can_create: redige, types: TYPES, categories: CATEGORIES, questionnaires: p.__empty ? [] : questionnaires.map((d) => ({ ...d, can_edit: redige && !d.campaigns })) };
}
export function enregistrer(p, roles) {
  garder(roles, [QM]);
  const { questionnaire_name, questions } = p.values;
  if (p.name && trouver(p).campaigns) refuser('Une campagne emploie ce questionnaire : ses réponses répondent à ces questions.');
  if (questionnaires.some((d) => d.questionnaire_name === questionnaire_name && d.name !== p.name)) refuser('Un questionnaire porte déjà ce nom.');
  const d = p.name ? trouver(p) : { name: 'QUEST-' + String(questionnaires.length + 1).padStart(5, '0'), is_active: 0, campaigns: 0, has_sections: false };
  if (!p.name) questionnaires.push(d);
  Object.assign(d, { questionnaire_name, modified: new Date().toISOString(), questions: questions.map((q) => question(q.question_text, q.question_type, q.category, q.is_mandatory, q.options)) });
  return { name: d.name, modified: d.modified };
}
export function servir(p, roles) {
  garder(roles, [EM, QM]);
  const d = trouver(p);
  const stopped = p.is_active ? questionnaires.filter((x) => x.is_active && x !== d) : [];
  stopped.forEach((x) => { x.is_active = 0; });
  d.is_active = p.is_active ? 1 : 0;
  return { name: d.name, is_active: d.is_active, stopped: stopped.map((x) => x.questionnaire_name), modified: d.modified };
}

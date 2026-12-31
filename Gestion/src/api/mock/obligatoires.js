// S1 — MANDAT-40, lot 35 : les documents obligatoires, gardés en mémoire. Le circuit et les refus sont ceux du serveur.
import { denied } from '../client.js';

const refuser = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const EM = 'Education Manager';
const CIRCUIT = { Brouillon: { 'En revue': [EM] }, 'En revue': { 'Approuvé': ['Director'], Brouillon: ['Director', 'Quality Manager'] },
  'Approuvé': { 'Publié': [EM], Brouillon: ['Director'] }, 'Publié': { 'Archivé': [EM] }, 'Archivé': {} };
const doc = (name, title, plus) => ({ name, title, version: 'V1', validation_type: 'Lecture+Signature', target_population: 'Étudiants', target_program: null,
  academic_year: 'AY-2026', status: 'Brouillon', publication_date: '2026-09-01', modified: '2026-12-01 09:00:00', active_questions: 0, validations: 0,
  content: '<p>Art. 12 — Chaque semestre compte 30 crédits.</p>\n<p>Art. 28 — Il est interdit de communiquer<br>avec un autre candidat.</p>', content_url: null, returned: null, ...plus });
const documents = [
  doc('CHARTE-INFO', 'Charte informatique', { returned: { reason: 'Précisez la durée de conservation des journaux.', on: '2026-12-20 10:00:00' } }),
  doc('REGLEMENT-2027', 'Règlement des études 2026-2027', { status: 'En revue', validation_type: 'Lecture+Quiz+Signature', active_questions: 5 }),
  doc('LIVRET-ENS', 'Livret de l’enseignant', { status: 'Approuvé', target_population: 'Enseignants', validation_type: 'Lecture+Quiz+Signature', active_questions: 1 }),
  doc('REGLEMENT-2026', 'Règlement des études 2025-2026', { status: 'Publié', academic_year: 'AY-2025', version: 'V2.2', validations: 412, validation_type: 'Lecture+Quiz+Signature', active_questions: 5 }),
];
const question = (n, question_text, choices, correct, section) => ({ name: 'QUIZ-' + n, question_text, choices, correct, section });
const quiz = { 'REGLEMENT-2027': [question(1, 'Combien de crédits compte un semestre ?', ['20', '30', '45', '60'], 'B', 'Art. 12'),
  question(2, 'Que risque un candidat surpris à communiquer pendant une épreuve ?', ['Rien', 'Un rappel oral', 'Un procès-verbal de fraude', 'Une amende'], 'C', 'Art. 28')] };
const garder = (roles, permis) => { if (!roles.some((r) => permis.includes(r))) throw denied('Accès non autorisé.'); };
const trouver = (p) => documents.find((d) => d.name === p.name) || refuser('Document obligatoire introuvable.');
const actes = (d, roles) => Object.entries(CIRCUIT[d.status]).filter(([, qui]) => qui.some((r) => roles.includes(r))).map(([v]) => v).sort();

export function lister(p, roles) {
  garder(roles, [EM, 'Director', 'Quality Manager']);
  return { can_create: roles.includes(EM), documents: p.__empty ? [] : documents.map(({ content, content_url, returned, ...d }) => ({ ...d, acts: actes(d, roles), can_edit: d.status === 'Brouillon' && roles.includes(EM) })) };
}
export function lire(p) {
  const { name, modified, content, content_url, returned, status } = trouver(p);
  return { name, modified, content, content_url, questions: quiz[name] || [], questions_min: 2, questions_max: 30, returned: status === 'Brouillon' ? returned : null };
}
const neuf = (code) => { documents.unshift(doc(code, '', { content: '' })); return documents[0]; };
export function enregistrer(p, roles) {
  garder(roles, [EM]);
  const { code, ...values } = p.values;
  if (!p.name && !/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(code || '')) refuser('Le code compte de 3 à 40 lettres majuscules, chiffres ou tirets : REGLEMENT-2027.');
  if (!p.name && documents.some((d) => d.name === code)) refuser('Le code ' + code + ' désigne déjà un document.');
  if (!values.content && !values.content_url && !p.name) refuser('Un document obligatoire doit avoir un contenu ou un lien PDF.');
  const d = p.name ? trouver(p) : neuf(code);
  Object.assign(d, values, { modified: new Date().toISOString() });
  return { name: d.name, modified: d.modified };
}
export function ecrireLeQuiz(p, roles) {
  garder(roles, [EM]);
  const d = trouver(p);
  if (d.status !== 'Brouillon') refuser('Le quiz se change tant que le document est en brouillon.');
  quiz[d.name] = p.questions.map((q, i) => ({ ...q, name: q.name || 'QUIZ-' + d.name + '-' + i }));
  Object.assign(d, { active_questions: quiz[d.name].length, modified: new Date().toISOString() });
  return { name: d.name, modified: d.modified, questions: quiz[d.name] };
}
export function mener(p, roles) {
  const d = trouver(p);
  if (!actes(d, roles).includes(p.status)) throw denied('Ce document est « ' + d.status + ' » : vous ne pouvez pas le passer à « ' + p.status + ' ».');
  if (p.status === 'Brouillon' && !p.reason) refuser('Un renvoi se motive : la scolarité lit ce motif.');
  Object.assign(d, { status: p.status, modified: new Date().toISOString(), publication_date: new Date().toISOString().slice(0, 10) });
  if (p.reason) d.returned = { reason: p.reason, on: new Date().toISOString() };
  return { name: d.name, status: d.status, modified: d.modified };
}

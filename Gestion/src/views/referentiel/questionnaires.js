// S1 — MANDAT-40, lot 48 : ce que l'écran dit d'un questionnaire d'évaluation, et la saisie de ses questions.
export const FORMES = { 'Échelle 1-5': 'une note de 1 à 5', 'Échelle 1-10': 'une note de 1 à 10', 'Choix simple': 'une réponse au choix', 'Choix multiple': 'plusieurs réponses au choix', 'Texte libre': 'un texte libre' };
export const CATEGORIES = { Objectifs: 'Objectifs du module', Organisation: 'Organisation', 'Clarté': 'Clarté du cours', Rythme: 'Rythme', 'Disponibilité': 'Disponibilité de l’enseignant',
  Conditions: 'Conditions matérielles', Atteinte: 'Objectifs atteints', Satisfaction: 'Satisfaction' };
export const aChoix = (q) => /^Choix/.test(q.question_type || '');
const compte = (n, un, plusieurs) => (n > 1 ? n + ' ' + plusieurs : n === 1 ? '1 ' + un : 'aucune ' + un);
export const nombre = (d) => compte(d.questions.length, 'question', 'questions') + (d.campaigns ? ' · ' + compte(d.campaigns, 'campagne', 'campagnes') : '');

let suite = 0;
/** Une ligne de saisie. `cle` ne sert qu'à l'affichage : elle suit la question quand on la déplace. */
export const ligne = (q = {}) => ({ cle: (suite += 1), question_text: q.question_text || '', question_type: q.question_type || 'Échelle 1-5', category: q.category || '',
  choix: (q.options || []).join('\n'), is_mandatory: q.is_mandatory === undefined ? true : !!q.is_mandatory });
const lignesDe = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean);
export const envoi = (l) => ({ question_text: l.question_text.trim(), question_type: l.question_type, category: l.category, options: aChoix(l) ? lignesDe(l.choix) : [], is_mandatory: l.is_mandatory ? 1 : 0 });

/** Ce qui manque avant d'envoyer, question par question ; vide quand tout y est. Le refus qui fait foi reste au serveur. */
export function manque(nom, lignes) {
  if (nom.trim().length < 3) return 'Donnez un nom au questionnaire.';
  if (!lignes.length) return 'Ajoutez au moins une question.';
  for (const [i, l] of lignes.entries()) {
    const n = 'Question ' + (i + 1) + ' : ';
    if (!l.question_text.trim()) return n + 'écrivez la question.';
    if (!l.category) return n + 'choisissez sa catégorie.';
    if (aChoix(l) && new Set(lignesDe(l.choix)).size < 2) return n + 'proposez au moins deux réponses, une par ligne.';
  }
  return '';
}
/** Mettre en service ou retirer : ce que l'acte fait, dit avant de le jouer. */
export function effet(d, tous) {
  if (d.is_active) return 'Plus aucune campagne d’évaluation ne s’ouvrira tant qu’un autre questionnaire ne sert pas. Celles déjà ouvertes continuent.';
  const autres = tous.filter((x) => x.is_active && x.name !== d.name).map((x) => '« ' + x.questionnaire_name + ' »');
  return 'Les prochaines campagnes d’évaluation poseront ces questions.' + (autres.length ? ' ' + autres.join(', ') + (autres.length > 1 ? ' ne serviront plus' : ' ne servira plus') + ' ; les campagnes déjà ouvertes gardent le leur.' : '');
}

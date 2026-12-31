// S1 — MANDAT-40, lot 35 : ce que l'écran dit d'un document obligatoire, et le passage du texte saisi au texte servi.
export const POPULATIONS = ['Étudiants', 'Enseignants', 'Personnel', 'Tous', 'Programme spécifique'];
export const VALIDATIONS = [
  { value: 'Lecture+Acceptation', label: 'Lire et accepter' },
  { value: 'Lecture+Signature', label: 'Lire et signer de son nom' },
  { value: 'Lecture+Quiz+Signature', label: 'Lire, répondre à deux questions, signer' },
];
export const TONS = { Brouillon: 'brouillon', 'En revue': 'a_decider', 'Approuvé': 'valide', 'Publié': 'publiee', 'Archivé': 'echue' };
export const ATTENTE = { Brouillon: 'La scolarité le rédige.', 'En revue': 'Le Director le relit.', 'Approuvé': 'La scolarité peut le publier.',
  'Publié': 'Ses lecteurs le valident avant d’entrer au portail.', 'Archivé': 'Plus personne n’a à le valider.' };

export const lecteurs = (d) => ({ 'Étudiants': 'les étudiants', Enseignants: 'les enseignants', Personnel: 'le personnel', Tous: 'tous les comptes' }[d.target_population]
  || 'les étudiants de ' + (d.target_program || 'la filière'));

const croise = (a, b) => a.target_population === b.target_population
  ? a.target_population !== 'Programme spécifique' || a.target_program === b.target_program
  : [a, b].some((d) => d.target_population === 'Tous') || [a, b].every((d) => ['Étudiants', 'Programme spécifique'].includes(d.target_population));

/** Chaque acte : son bouton, et ce qu'il fait, dit avant de le jouer. */
export function acte(vers, d, tous) {
  if (vers === 'En revue') return { label: 'Proposer au Director', effet: 'Le Director le relira. Vous ne pourrez plus le modifier, sauf s’il vous le renvoie.' };
  if (vers === 'Approuvé') return { label: 'Approuver', effet: 'La scolarité pourra le publier tel quel.' };
  if (vers === 'Brouillon') return { label: 'Renvoyer', effet: 'Il redevient un brouillon. La scolarité lit votre motif.', motif: true };
  if (vers === 'Archivé') return { label: 'Archiver', effet: 'Plus personne n’aura à le valider. Les validations déjà faites restent au registre.' };
  const autres = tous.filter((x) => x.name !== d.name && x.status === 'Publié' && croise(x, d));
  return { label: 'Publier', effet: 'Dès maintenant, ' + lecteurs(d) + ' devront le valider pour entrer au portail.'
    + (autres.length ? ' « ' + autres.map((x) => x.title).join(' », « ') + ' » ' + (autres.length > 1 ? 'restent publiés' : 'reste publié')
      + ' : archivez ce que ce document remplace, sinon il faudra valider chacun d’eux.' : '') };
}
export const aQuiz = (d) => /Quiz/.test(d?.validation_type || '');
/* S2 — MANDAT-41, lot 6 (Q-40-15) : le quiz que la scolarité écrit. */
export const LETTRES = ['A', 'B', 'C', 'D'];
const net = (t) => String(t || '').replace(/\s+/g, ' ').trim();
/** Ce qui manque avant d'enregistrer, en une phrase ; vide si le quiz peut partir. */
export function manqueAuQuiz(questions) {
  for (const [i, q] of questions.entries()) {
    const n = 'Question ' + (i + 1) + ' : ';
    if (net(q.question_text).length < 10) return n + 'écrivez l’énoncé, dix caractères au moins.';
    if (q.choices.some((c) => !net(c))) return n + 'écrivez les quatre réponses.';
    if (new Set(q.choices.map((c) => net(c).toLowerCase())).size < 4) return n + 'deux réponses sont identiques.';
    if (!q.correct) return n + 'cochez la bonne réponse.';
  }
  return '';
}
export const aEnvoyer = (questions) => questions.map((q) => ({ ...(q.name ? { name: q.name } : {}), question_text: net(q.question_text), choices: q.choices.map(net),
  correct: q.correct, section: net(q.section) }));
export const quizIncomplet = (d) => /Quiz/.test(d.validation_type || '') && d.active_questions < 2;

const proteger = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rendre = (t) => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/&amp;/g, '&');
/** Mis en forme au Desk (titres, listes, liens) : il se modifie alors en HTML, pour ne rien perdre. */
export const estRiche = (html) => /<(?!\/?(p|br)\s*\/?>)[a-z/]/i.test(html || '');
/** Le portail affiche du HTML : sans paragraphes, un texte tapé s'y lirait d'un seul bloc. */
export const versHtml = (t) => (estRiche(t) ? t : String(t || '').trim().split(/\n\s*\n/).filter(Boolean)
  .map((p) => '<p>' + proteger(p.trim()).replace(/\n/g, '<br>') + '</p>').join('\n'));
export const versTexte = (html) => rendre(String(html || '').replace(/\s*\n?<br\s*\/?>\n?/gi, '\n').replace(/<\/p>\s*/gi, '\n\n').replace(/<p>/gi, '')).trim();
/** Pour lire à l'écran, sans rien interpréter : les balises tombent. */
export const enClair = (html) => versTexte(String(html || '').replace(/<\/(h\d|li|div|tr)>/gi, '</p>').replace(/<(?!\/?(p|br)\s*\/?>)[^>]*>/gi, ''));

/** S2 — MANDAT-42, lot 1 — simulacre de `portal_app.api.integrations.supervision`, à la forme du serveur, avec sa mémoire. */
const ilYA = (h) => new Date(Date.now() - h * 36e5).toISOString().slice(0, 19).replace('T', ' ');
const ligne = (n, objet, sujet, message, h, plus = {}) => ({ reference: 'ILOG-2026-' + String(n).padStart(5, '0'), quand: ilYA(h), objet, type_sujet: 'Student', sujet,
  message, tentatives: 0, statut: 'Rejeté', prevu: null, relancable: true, ...plus });
const base = (cle, libelle, resume, plus = {}) => ({ cle, libelle, resume, domaine: 'D28', etat: 'ok', dernier_passage: ilYA(3), dernier_succes: ilYA(3), reussites: 0, echecs: 0,
  en_attente: 0, en_retard: 0, echecs_ouverts: 0, jours: 30, ferme: null, geste: null, famille: null, empechement: null, relance: null, relance_note: null, erreurs: [], passages: [], ...plus });

const FLUX = [
  base('moodle-comptes', 'Comptes Moodle', 'Un étudiant ou un enseignant actif reçoit son compte ; son accès se ferme et se rouvre avec son statut.', {
    reussites: 212, en_attente: 3, relance: 'lignes', erreurs: [
      ligne(41, 'Compte d’un étudiant', 'ETU-2026-00107', 'Email manquant pour Person PER-2026-00231.', 26),
      ligne(44, 'Accès d’un étudiant', 'ETU-2025-00018', 'Erreur API Moodle (lookup) : Moodle API call failed: délai dépassé', 4, { tentatives: 2 })] }),
  base('moodle-inscriptions', 'Inscriptions aux cours Moodle', 'L’étudiant entre dans les espaces de ses cours, l’enseignant dans ceux qu’il assure.', {
    reussites: 1840, relance: 'lignes', erreurs: [ligne(52, 'Inscription à un cours', 'ETU-2026-00093', 'Mapping Moodle introuvable pour le cours « Analyse 1 ».', 50)] }),
  base('moodle-categories', 'Rangement des cours Moodle', 'Une catégorie par filière et par semestre, où Moodle range les espaces de cours.', { reussites: 1, relance: 'operation' }),
  base('moodle-connexion', 'Connexion à Moodle', 'Un étudiant ou un enseignant ouvre Moodle avec son compte du campus, sans autre mot de passe.', { domaine: 'D01', reussites: 640, relance_note: 'Rien à relancer : la personne se reconnecte depuis Moodle. Une connexion réussie efface les échecs d’avant.' }),
  base('admission-inscriptions', 'Inscriptions venues de l’admission', 'Un dossier admis et payé arrive ici : l’étudiant, son matricule, son compte et son inscription se créent.', { domaine: 'D03', reussites: 58, relance_note: 'La scolarité corrige, puis rejoue le dossier : « Inscriptions », onglet « À reprendre ».',
    erreurs: [ligne(61, 'Dossier de l’admission', 'ADM-2026-00412', 'program_unknown : filière inconnue du campus.', 7, { type_sujet: 'Admission Applicant', relancable: false })] }),
  base('presences-boitiers', 'Boîtiers de présence : ce qu’ils envoient', 'Les passages pointés en salle et le signe de vie de chaque boîtier.', { reussites: 9120, relance_note: 'Le boîtier garde ce qu’il n’a pas pu envoyer, et le renvoie de lui-même.' }),
  base('presences-acces', 'Boîtiers de présence : les accès', 'La clé de chaque boîtier, et les accès qui l’ouvrent sans réseau.', { dernier_passage: ilYA(300), en_place: 3, en_retard: 1, relance_note: 'Une clé et un accès se changent sur la page « Accès des systèmes ».',
    erreurs: [ligne(1, 'Clé à changer', 'boitier-a', 'Cette clé a plus de six mois.', 4800, { reference: 'boitier-a', relancable: false, statut: 'En attente', tentatives: null })] }),
  base('api-externe', 'Lectures par un client externe', 'Le catalogue, les étudiants, les inscriptions et l’export ISEP, lus par un système autorisé.', { dernier_passage: null, dernier_succes: null, relance_note: 'Le client externe relit à son prochain passage.' }),
  base('gardes-du-cadre', 'Gardes du cadre', 'Des méthodes de Frappe et d’Education, trop ouvertes, que le campus remplace par une version gardée.', { domaine: 'D01', famille: 'gardes', dernier_passage: ilYA(0), reussites: 31, gardes: 31, relance_note: 'Rien à relancer : l’état est vérifié à chaque ouverture de cette page. Une garde tombée se corrige dans le code.' }),
  base('outil-reprise', 'Reprise des données académiques', 'Personnes, filières, cours, étudiants et groupes repris d’un fichier, puis le procès-verbal qui la valide.', { domaine: 'D29', en_place: 1, relance: 'operation', geste: 'Vérifier à blanc' }),
  base('outil-diplomes', 'Jeu d’essai des diplômes', 'Trois étudiants fictifs : un diplômé, un ajourné, un dossier non éligible.', { domaine: 'D29', dernier_passage: null, en_place: 0, relance: 'operation', geste: 'Poser le jeu d’essai', ferme: 'Réservé aux sites d’essai : « PORTAL_P6_SEED_ENABLED » n’est pas posé ici.' }),
];

function resume(f) {
  if (f.en_place != null) return { ...f, etat: !f.dernier_passage ? 'jamais' : f.en_retard ? 'retard' : 'ok' };
  const ouverts = f.erreurs.length;
  return { ...f, echecs_ouverts: ouverts, echecs: ouverts, etat: !f.dernier_passage ? 'jamais' : ouverts ? 'echec' : f.en_retard ? 'retard' : 'ok' };
}
const sansDetail = ({ erreurs, passages, ...f }) => f;
const trouver = (cle) => { const f = FLUX.find((x) => x.cle === cle); if (!f) throw new Error('Ce flux n’existe pas.'); return f; };

export const getSupervision = () => ({ flux: FLUX.map((f) => sansDetail(resume(f))) });
export const getSupervisionFlux = ({ cle }) => resume(trouver(cle));

/** La première relance d'une ligne échoue encore, la suivante réussit : les deux messages se voient. */
export function relancerFlux({ cle, reference }) {
  const f = trouver(cle);
  if (!f.relance || f.ferme) throw new Error(f.ferme || f.relance_note);
  const l = reference && f.erreurs.find((e) => e.reference === reference);
  if (reference && !l) throw new Error('Cette ligne n’est plus en échec. Rechargez la page.');
  const p = { name: 'IPAS-2026-' + String(f.passages.length + 1).padStart(5, '0'), origine: l ? 'Relance d’une ligne' : f.relance === 'operation' ? 'Passage de l’outil' : 'Reprise des échecs',
    reference: reference || null, statut: 'Réussi', acteur: 'Administrator', debut: ilYA(0), fin: ilYA(0), reussites: 1, echecs: 0, message: 'Le compte est créé sur Moodle.' };
  if (l && l.tentatives < 2) { l.tentatives += 1; Object.assign(p, { statut: 'Échec', reussites: 0, echecs: 1, message: l.message }); }
  else if (l) f.erreurs = f.erreurs.filter((e) => e !== l);
  else if (f.domaine === 'D29') Object.assign(p, { statut: 'En cours', message: null, fin: null, reussites: 0 });
  else if (f.relance === 'operation') p.message = '0 catégorie(s) créée(s), 14 déjà en place, 0 en erreur.';
  else Object.assign(p, { statut: 'En cours', message: null, fin: null, reussites: 0 });
  f.passages = [p, ...f.passages];
  f.dernier_passage = ilYA(0);
  return { passage: p.name, ...resume(f) };
}

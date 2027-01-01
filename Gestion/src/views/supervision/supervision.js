/** S2 — MANDAT-42, lot 1 (DEC-397) — l'état des intégrations, mis en mots. Le serveur dit l'état ; l'écran l'écrit. */
const N = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

/** « 31 décembre à 16 h 30 » : l'heure du serveur, telle qu'il l'écrit. */
export function moment(v) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(v || ''));
  if (!m) return '—';
  const jour = new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${jour} à ${+m[4]} h ${m[5]}`;
}
export const jour = (v) => moment(String(v || '').slice(0, 10) + ' 00:00').split(' à ')[0];

/** La pastille d'un flux. « Fermé » et « Non relié » passent devant : rien ne peut passer. Un outil fermé n'est pas une panne. */
export function etat(f) {
  if (f.ferme) return { ton: 'brouillon', texte: 'Fermé sur ce site' };
  if (f.empechement) return { ton: 'anomalie', texte: 'Non relié' };
  if (f.etat === 'echec') return { ton: 'anomalie', texte: N(f.echecs_ouverts, 'échec', 'échecs') };
  if (f.etat === 'retard') return { ton: 'incomplete', texte: N(f.en_retard, 'geste en retard', 'gestes en retard') };
  if (f.etat === 'jamais') return { ton: 'brouillon', texte: 'Aucun passage' };
  return { ton: 'valide', texte: 'À jour' };
}

/** Le compte des 30 derniers jours, puis ce qui attend son jour. */
export function compte(f) {
  if (f.gardes != null) return `${N(f.gardes, 'méthode est bien gardée', 'méthodes sont bien gardées')}${f.echecs_ouverts ? `, ${f.echecs_ouverts} ne l’${f.echecs_ouverts > 1 ? 'sont' : 'est'} plus` : ''}.`;
  if (f.en_place != null) return f.en_place ? `${N(f.en_place, 'fiche en place', 'fiches en place')}.` : 'Rien n’est encore en place.';
  if (!f.dernier_passage) return 'Rien n’est encore passé par ici.';
  const prevus = f.en_attente - f.en_retard;
  return [`Sur ${f.jours} jours : ${N(f.reussites, 'réussite', 'réussites')}, ${N(f.echecs, 'échec', 'échecs')}`,
    prevus > 0 && `${N(prevus, 'geste prévu', 'gestes prévus')} à sa date`.replace(/prévus à sa/, 'prévus à leur')].filter(Boolean).join(' · ') + '.';
}

/** Le bandeau : ce qui demande un geste. */
export function bilan(flux) {
  const rouges = flux.filter((f) => ['anomalie', 'incomplete'].includes(etat(f).ton));
  if (!rouges.length) return { ok: true, lead: 'Rien à reprendre.', text: 'Aucun flux n’a d’échec ouvert.' };
  return { ok: false, lead: `${N(rouges.length, 'flux demande', 'flux demandent')} un geste.`, text: rouges.map((f) => f.libelle).join(', ') + '.' };
}

/** Ce que la relance a donné : le passage RELU au serveur, jamais une promesse de l'écran. */
export function issue(f) {
  const p = (f.passages || []).find((x) => x.name === f.passage);
  if (!p) return { variant: 'warning', lead: 'Relance envoyée.', text: 'Relisez la page pour en voir l’issue.' };
  if (p.statut === 'En cours') return { variant: 'info', lead: 'Reprise lancée.', text: 'Elle tourne en tâche de fond. Relisez dans une minute.' };
  if (p.statut === 'Réussi') return { variant: 'success', lead: 'Fait.', text: p.message };
  if (p.statut === 'Sans objet') return { variant: 'info', lead: 'Plus rien à faire.', text: p.message };
  return { variant: 'warning', lead: 'Encore en échec.', text: p.message };
}

const TON_PASSAGE = { 'En cours': 'recue', 'Réussi': 'valide', 'Sans objet': 'brouillon', 'Échec': 'anomalie' };
export const tonPassage = (p) => TON_PASSAGE[p.statut] || 'brouillon';

/** Le geste de tout le flux, ou rien. */
export function gesteDuFlux(f) {
  if (f.ferme || f.empechement) return '';
  if (f.relance === 'operation') return f.geste || 'Relancer maintenant';
  return f.relance === 'lignes' && f.echecs_ouverts + f.en_retard > 1 ? 'Relancer tout' : '';
}

/** Quand : un flux est passé ; une garde se vérifie à l'ouverture de la page. */
export const quand = (f) => (!f.dernier_passage ? 'Jamais passé' : (f.famille === 'gardes' ? 'Vérifié : ' : 'Dernier passage : ') + moment(f.dernier_passage));

/** Ce qui circule chaque jour, les gardes, puis l'outillage : trois listes, parce qu'on ne les regarde pas pour la même raison. */
export const familles = (flux) => [
  { cle: 'interfaces', titre: 'Ce qui circule', flux: flux.filter((f) => f.domaine !== 'D29' && f.famille !== 'gardes') },
  { cle: 'gardes', titre: 'Ce que le campus protège', flux: flux.filter((f) => f.famille === 'gardes') }, // lot 7
  { cle: 'outils', titre: 'Outils d’installation et d’essai', flux: flux.filter((f) => f.domaine === 'D29') },
].filter((g) => g.flux.length);

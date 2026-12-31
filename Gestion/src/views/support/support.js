// S2 — MANDAT-41, lot 6 (DEC-394, Q-39-19) : ce que l'écran dit d'une demande de support.
import { enClair } from '../structure/dates.js';

export const VUES = [{ k: 'a_traiter', l: 'À traiter' }, { k: 'repondues', l: 'Répondues' }, { k: 'finies', l: 'Closes' }];
const TONS = { Nouveau: 'a_instruire', 'Transféré': 'propose', 'En cours': 'brouillon', 'Répondu': 'valide', Clos: 'echue', 'Annulé': 'echue' };
/** Le public du demandeur, tel que le serveur l'enregistre (« Étudiant », « Salarié »…) ; un compte sans profil se tait. */
const PROFILS = ['Étudiant', 'Enseignant', 'Salarié', 'Candidat'];
export const profil = (r) => (PROFILS.includes(r) ? r.toLowerCase() : '');
export const quand = (iso) => (iso ? enClair(String(iso).slice(0, 10)) + ' à ' + String(iso).slice(11, 16).replace(':', ' h ') : '');

/** Le statut du modèle est « Transféré » ; l'écran dit le mot de l'acte. */
export const etatDit = (s) => (s === 'Transféré' ? 'Transmise' : s);

/** L'échéance est celle que le service annonce au demandeur ; un service qui n'en annonce pas n'en a pas. */
export const delai = (d) => (!d.due_on ? '' : (d.overdue ? 'réponse attendue depuis le ' : 'réponse attendue avant le ') + quand(d.due_on));
const court = (iso) => new Date(String(iso).replace(' ', 'T')).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace(/^1 /, '1er ');
export const enFile = (lignes, plusieurs) => lignes.map((d) => ({ id: d.name, title: d.subject, status: TONS[d.status] || 'brouillon', statusLabel: etatDit(d.status),
  subtitle: [d.priority === 'Urgente' && 'Urgente', d.requester_name, plusieurs && d.service_label, d.taken_by_name && 'prise par ' + d.taken_by_name].filter(Boolean).join(' · '),
  due: d.due_on ? (d.overdue ? 'en retard depuis le ' : 'avant le ') + court(d.due_on) : 'reçue le ' + court(d.created), overdue: d.overdue }));

/** Une file vide n'est pas la même chose selon la vue. */
export const VIDE = { a_traiter: 'Personne n’attend de réponse de vos services.', repondues: 'Aucune réponse n’attend la clôture du demandeur.', finies: 'Aucune demande close.' };
/** Ce que la demande attend, une fois que plus rien n'est à faire ici. */
export const ATTENTE = { 'Répondu': 'Le demandeur a votre réponse. Il clôt la demande, ou elle se clôt seule après sept jours.', Clos: 'Demande close.', 'Annulé': 'Le demandeur l’a annulée.' };

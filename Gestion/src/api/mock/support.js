/** S2 — MANDAT-41, lot 6 — simulacre de `portal_app.api.helpdesk.file_support`, à la forme du serveur, avec sa mémoire. Personnes fictives. */
import { denied } from '../client.js';

const SERVICES = { SCOLARITE: ['Service Scolarité', ['Gestionnaire académique']], FINANCE: ['Service Finance', ['Accounts User']],
  DIR_ETUDES: ['Direction des études', ['Education Manager', 'Director']], SUPPORT_TECH: ['Support technique', ['System Manager']] };
const VUES = { a_traiter: ['Nouveau', 'Transféré', 'En cours'], repondues: ['Répondu'], finies: ['Clos', 'Annulé'] };
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const heure = (h) => new Date(Date.now() + h * 36e5).toISOString().slice(0, 19).replace('T', ' ');
const demande = (name, subject, requester_name, target_service, plus) => ({ name, subject, requester_name, target_service, category: 'Information', priority: 'Normale', status: 'Nouveau',
  requester_role: 'Étudiant', transferred_to: null, transferred_at: null, taken_by_name: null, taken_at: null, created: heure(-20), due_on: heure(28), overdue: false, message: '', attachment: null, response: null, ...plus });
const demandes = [
  demande('SREQ-2026-00012', 'Mon attestation porte l’ancienne adresse', 'Kossi Essai', 'SCOLARITE', { created: heure(-75), due_on: heure(-27), overdue: true, priority: 'Urgente', message: 'J’ai déménagé en octobre. L’attestation reçue hier porte encore l’ancienne adresse.' }),
  demande('SREQ-2026-00015', 'Changement de groupe de TD', 'Afi Essai', 'DIR_ETUDES', { status: 'En cours', taken_by_name: 'Akouavi Essai', taken_at: heure(-2), message: 'Mon emploi du temps tombe en même temps que mon stage du mardi.' }),
  demande('SREQ-2026-00009', 'Relevé du semestre 1', 'Yao Essai', 'SCOLARITE', { status: 'Répondu', message: 'Quand sera-t-il disponible ?', response: 'Il est dans « Mes documents » depuis ce matin.', responded_by_name: 'Akouavi Essai', responded_at: heure(-3), due_on: null }),
];
const actuel = (d) => d.transferred_to || d.target_service;
function miens(roles) {
  const codes = Object.keys(SERVICES).filter((c) => SERVICES[c][1].some((r) => roles.includes(r)));
  if (!codes.length) throw denied('Les demandes de support se lisent par les services qui y répondent.');
  return codes;
}
const actes = (s) => (['Nouveau', 'Transféré'].includes(s) ? ['take', 'answer', 'transfer'] : s === 'En cours' ? ['answer', 'transfer'] : []);
const ligne = (d) => ({ ...d, service: actuel(d), service_label: SERVICES[actuel(d)][0], available_acts: actes(d.status) });
const trouver = (p, roles) => demandes.find((d) => d.name === p.name && miens(roles).includes(actuel(d))) || refus('Demande introuvable.');

export function lister(p, roles) {
  const codes = miens(roles);
  const a = p.__empty ? [] : demandes.filter((d) => codes.includes(actuel(d)));
  return { view: p.view, items: a.filter((d) => VUES[p.view].includes(d.status)).map(ligne), limit: 200, services: codes.map((code) => ({ code, label: SERVICES[code][0] })),
    counts: Object.fromEntries(Object.entries(VUES).map(([v, s]) => [v, a.filter((d) => s.includes(d.status)).length])) };
}
export const lire = (p, roles) => {
  const d = trouver(p, roles);
  return { ...ligne(d), first_service_label: d.transferred_to ? SERVICES[d.target_service][0] : null,
    transfer_targets: Object.keys(SERVICES).filter((c) => c !== actuel(d)).map((code) => ({ code, label: SERVICES[code][0] })) };
};
function agir(p, roles, acte, plus) {
  const d = trouver(p, roles);
  if (!actes(d.status).includes(acte)) refus('Cette demande est « ' + d.status + ' » : relisez-la avant d’agir.');
  Object.assign(d, plus);
  return { name: d.name, status: d.status };
}
export const prendre = (p, roles) => agir(p, roles, 'take', { status: 'En cours', taken_by_name: 'Vous', taken_at: heure(0) });
export const repondre = (p, roles) => agir(p, roles, 'answer', { status: 'Répondu', response: p.response, responded_by_name: 'Vous', responded_at: heure(0), due_on: null, overdue: false });
export const transmettre = (p, roles) => agir(p, roles, 'transfer', { status: 'Transféré', transferred_to: p.service, transferred_at: heure(0), taken_by_name: null, taken_at: null, resolution_note: p.note });

/** Les étudiants partis encore membres d'un groupe (`groups.list_departed_members`). */
const partis = [{ student: 'E2024-0312', student_name: 'Rachad Alao', status: 'DEM', status_label: 'Démissionnaire', since: '2026-09-02',
  groups: [{ name: 'G-L2-GL', label: 'L2-GL Promotion 2026', program: 'L2-GL' }, { name: 'G-TD1', label: 'TD 1 Algèbre', program: 'L2-GL' }] },
{ student: 'E2023-0044', student_name: 'Sena Essai', status: 'EXC', status_label: 'Exclu', since: '2026-08-28', groups: [{ name: 'G-L3-RT', label: 'L3-RT Promotion 2026', program: 'L3-RT' }] },
{ student: 'E2025-0107', student_name: 'Amina Fictive', status: 'REO', status_label: 'Réorienté en « Réseaux et systèmes »', since: '2026-09-10', groups: [{ name: 'G-L2-GL', label: 'L2-GL Promotion 2026', program: 'L2-GL' }] }];
export const listerPartis = (p) => ({ items: p.__empty ? [] : partis });
export function retirerParti(p) {
  const i = partis.findIndex((x) => x.student === p.student);
  if (i < 0) refus('Cet étudiant n’est plus dans aucun groupe en cours.');
  const [x] = partis.splice(i, 1);
  return { student: x.student, student_name: x.student_name, removed: x.groups.map((g) => g.label) };
}

/** Lot 7 — l'annuaire (`helpdesk.annuaire_support`), à la forme du serveur, avec sa mémoire. */
const ROLES = [['Accounts User', 'Comptabilité', 1], ['Admissions Agent', 'Agent des admissions', 2], ['Director', 'Directeur', 1], ['Education Manager', 'Responsable de la scolarité', 1],
  ['Gestionnaire académique', 'Gestionnaire académique', 2], ['HR User', 'Ressources humaines', 0], ['System Manager', 'Administration technique', 1]].map(([value, label, people]) => ({ value, label, people }));
const service = (code, label, description, response_sla_hours, roles, audience, open_requests = 0) => ({ code, label, description, response_sla_hours, is_active: true, roles, audience, open_requests, modified: heure(-200) });
const services = [
  service('SCOLARITE', 'Service Scolarité', 'Inscription, groupes, emplois du temps, attestations.', 48, ['Gestionnaire académique'], ['Étudiant'], 1),
  service('FINANCE', 'Service Finance', 'Frais, reçus, échéances.', 48, ['Accounts User'], ['Étudiant', 'Salarié']),
  service('RH', 'Ressources humaines', 'Congés, bulletins, contrats.', 48, ['HR User'], ['Enseignant', 'Salarié']),
  service('SUPPORT_TECH', 'Support technique', 'Connexion, mot de passe, matériel.', 24, ['System Manager'], ['Tous']),
];
const administre = (roles) => { if (!roles.includes('System Manager')) throw denied('L’annuaire du support se règle par l’administration technique.'); };
export function annuaire(p, roles) {
  administre(roles);
  return { services: p.__empty ? [] : services.map((s) => ({ ...s })), roles: ROLES, audiences: ['Étudiant', 'Enseignant', 'Salarié', 'Candidat', 'Tous'] };
}
export function regler(p, roles) {
  administre(roles);
  const v = p.values;
  if (services.some((s) => s.label === v.label && s.code !== p.name)) refus('Un service s’appelle déjà « ' + v.label + ' ».');
  const sien = { label: v.label, description: v.description, response_sla_hours: v.response_sla_hours, is_active: !!v.is_active, roles: v.roles, audience: v.audience, modified: heure(0) };
  const s = p.name ? services.find((x) => x.code === p.name) || refus('Service introuvable.') : null;
  if (s) Object.assign(s, sien); else services.push({ code: 'SERVICE_' + services.length, open_requests: 0, ...sien });
  return { code: (s || services.at(-1)).code, label: v.label };
}

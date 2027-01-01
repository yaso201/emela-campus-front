/** S2 — MANDAT-42, lot 3 — simulacre de `portal_app.api.external.verification_reviews`, à la forme du serveur, avec sa mémoire. */
const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const revue = (name, student_name, organisme, echeance, doute, fichier) => ({
  name, statut: 'À traiter', echeance: jour(echeance), doute, fichier, motif: null, traite_par: null, traite_le: null, student: 'E251100007', student_name, recue: jour(-1) + ' 09:12:00',
  demandeur: { organisme, personne: 'Madame Essai', adresse: 'verifs@exemple.invalid', motif: 'Étude d’un dossier' },
  etat: { type_label: 'Relevé officiel de notes semestriel', date: '2026-07-20', active: true, revoquee_le: null, remplacee: false, specimen: false },
  piece: { nom: student_name, matricule: 'E251100007', filiere: 'Licence d’essai', niveau: 'L1', periode: 'Semestre 1', pdf: true, integre: true,
    html: `<h2>Relevé de notes</h2><p>${student_name}</p><table><tr><td>UE d’essai</td><td>14,37</td></tr></table>` },
  journal: [{ evenement: 'Opérateur demandé', acteur: `Madame Essai, ${organisme}`, detail: doute, creation: jour(-1) + ' 09:12:00' },
    { evenement: 'Consultation', acteur: `Madame Essai, ${organisme}`, detail: null, creation: jour(-1) + ' 09:05:00' },
    { evenement: 'Accord', acteur: 'Le titulaire', detail: null, creation: jour(-2) + ' 18:40:00' }],
});
const revues = [revue('VRP-2026-00001', 'Kossi Essai', 'Consulat d’essai', -1, 'La moyenne est illisible sur la photo.', '/private/files/VRP-2026-00001.jpg'),
  revue('VRP-2026-00002', 'Afi Essai', 'Banque d’essai', 4, 'Le cachet me paraît différent.', null)];
const trouver = (nom) => { const r = revues.find((x) => x.name === nom); if (!r) throw new Error('Cette question est introuvable.'); return r; };

export function listReviews(p = {}) {
  return { revues: revues.filter((r) => (r.statut === 'À traiter') !== Boolean(Number(p.closed))).map((r) => ({
    name: r.name, piece: r.etat.type_label, student: r.student, student_name: r.student_name, organisme: r.demandeur.organisme, statut: r.statut, echeance: r.echeance,
    recue: r.recue, en_retard: r.statut === 'À traiter' && r.echeance < jour(0), traite_le: r.traite_le, traite_par: r.traite_par })) };
}
export const getReview = (p) => JSON.parse(JSON.stringify(trouver(p.name)));
export function answerReview(p) {
  const r = trouver(p.name);
  if (r.statut !== 'À traiter') throw new Error('Cette question a déjà sa réponse.');
  if (String(p.motif || '').trim().length < 5) throw new Error('Motivez la réponse : de 5 à 1000 caractères.');
  Object.assign(r, { statut: Number(p.conforme) ? 'Conforme' : 'Non conforme', motif: p.motif.trim(), traite_par: 'Vous', traite_le: jour(0) + ' 10:00:00' });
  r.journal.unshift({ evenement: 'Opérateur : réponse', acteur: 'La scolarité', detail: `${r.statut}. ${r.motif}`, creation: r.traite_le });
  return getReview(p);
}

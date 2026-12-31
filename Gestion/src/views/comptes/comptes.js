/** S2 — MANDAT-42, lot 2 (DEC-391) — ce que l'écran « Comptes étudiants » dit et propose. */
const s = (n) => (n > 1 ? 's' : '');
export const PAGE = 50;

/** Ce qu'attend une fiche sans compte : un geste, ou une correction de sa fiche (le motif du serveur). */
export const geste = (f) => ({ relier: 'Relier et inviter', creer: 'Créer et inviter' })[f.attente] || '';
export const attend = (f) => f.motif || (f.attente === 'relier' ? 'Un compte existe déjà à cette adresse.' : 'Aucun compte à cette adresse.');

/** Filtrer par nom, matricule ou adresse, sans accent ni casse. */
const net = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const filtrer = (lignes, texte) => { const mots = net(texte).split(/\s+/).filter(Boolean); return lignes.filter((l) => { const lu = net([l.student_name, l.student, l.email].join(' ')); return mots.every((m) => lu.includes(m)); }); };

export function bilan(d) {
  const n = d.sans_compte.length;
  return n ? { variant: 'warning', lead: `${n} fiche${s(n)} sans compte.`, text: 'Ces étudiants n’entrent pas dans leur espace.' }
    : { variant: 'success', lead: 'Chaque fiche a son compte.', text: '' };
}
export const aRelier = (d) => d.sans_compte.filter((f) => f.attente === 'relier').length;
export const aInviter = (d) => d.jamais_ouverts.filter((c) => !c.invite).length;

export const ditOuvert = (r, nom, heures) => (r.invited === false
  ? { variant: 'warning', lead: 'Compte relié, invitation non partie.', text: `La messagerie du site ne répond pas. Le compte de ${nom} attend dans « Jamais connectés ».` }
  : { variant: 'success', lead: 'Compte relié.', text: r.invited ? `L’invitation est partie à ${r.email}. Elle vaut ${heures} heures.` : `${nom} se connecte avec ${r.email}.` });
export const ditInvite = (r, heures) => ({ variant: 'success', lead: 'Invitation envoyée.', text: `Elle est partie à ${r.email} et vaut ${heures} heures. La précédente ne vaut plus.` });
export const ditInvites = (r) => ({ variant: r.restent ? 'warning' : 'success', lead: `${r.invites} invitation${s(r.invites)} envoyée${s(r.invites)}.`, text: r.restent ? `${r.restent} restent à envoyer : recommencez.` : '' });
export const ditReprise = (r) => ({ variant: r.echecs.length ? 'warning' : 'success', lead: `${r.relies} fiche${s(r.relies)} reliée${s(r.relies)}.`,
  text: [r.restent ? `${r.restent} sans compte.` : '', r.echecs.length ? 'En échec : ' + r.echecs.map((e) => `${e.student} (${e.motif})`).join(', ') + '.' : ''].filter(Boolean).join(' ') });

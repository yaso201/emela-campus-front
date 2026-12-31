/** S2 — MANDAT-42, lot 7 (DEC-394, Q-39-8) — ce que l'écran « Fiches à relier » dit. */
const s = (n) => (n > 1 ? 's' : '');
const jour = (d) => String(d).slice(0, 10).split('-').reverse().join('/');

export const ditFiche = (f) => [f.ref, f.detail ? 'naissance le ' + jour(f.detail) : '', f.state].filter(Boolean).join(' · ');
/** Les fiches en une ligne ; une fiche sans nom se dit par sa référence. */
export const enUneLigne = (x) => x.records.map((f) => `${f.type_label} : ${f.label || f.ref}`).join(' · ');
export const reliables = (items) => items.filter((x) => !x.refusal);
export const bloquees = (items) => items.filter((x) => x.refusal);
export function bilan(items) {
  const n = reliables(items).length;
  return n ? { variant: 'warning', lead: `${n} adresse${s(n)} sur plusieurs fiches.`, text: 'Une adresse ne prouve pas que c’est la même personne : à vous de le dire.' }
    : { variant: 'success', lead: 'Rien à relier.', text: '' };
}
export const champMotif = [{ key: 'reason', label: 'Comment le savez-vous ?', required: true, placeholder: 'Vérifié avec le service du personnel…', hint: 'Ce motif reste sur chaque fiche, avec votre nom.' }];
export const consequence = (x) => (x.suspended ? 'Cette identité est suspendue : une fois relié, le compte ne pourra plus se connecter.' : 'L’acte relie les fiches ; il ne donne aucun droit.');
export const ditRelie = (r) => ({ variant: 'success', lead: 'Fiches reliées.', text: `${r.email} : ${r.linked} lien${s(r.linked)} posé${s(r.linked)}.` });

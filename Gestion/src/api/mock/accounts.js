/** S2 — MANDAT-42, lot 2 — simulacre de `portal_app.api.academic.student_accounts`, à la forme du serveur, avec sa mémoire. */
const sans = [
  { student: 'E261100021', student_name: 'Afi Essai', email: 'afi.essai@exemple.invalid', attente: 'relier', motif: null },
  { student: 'E261100034', student_name: 'Codjo Essai', email: 'codjo.essai@exemple.invalid', attente: 'creer', motif: null },
  { student: 'E251100007', student_name: 'Dossou Essai', email: null, attente: 'sans_adresse', motif: 'La fiche ne porte aucune adresse étudiante.' },
  { student: 'E261100040', student_name: 'Sènan Essai', email: 'senan.essai@exemple.invalid', attente: 'adresse_prise', motif: 'Son adresse étudiante est déjà prise par un compte du personnel.' },
];
const jamais = [
  { student: 'E261100011', student_name: 'Bio Essai', email: 'bio.essai@exemple.invalid', invite: true },
  { student: 'E261100012', student_name: 'Chabi Essai', email: 'chabi.essai@exemple.invalid', invite: false },
];
const relier = (f) => { sans.splice(sans.indexOf(f), 1); jamais.push({ student: f.student, student_name: f.student_name, email: f.email, invite: false }); return jamais[jamais.length - 1]; };

export const listStudentAccounts = () => ({ sans_compte: sans.map((x) => ({ ...x })), jamais_ouverts: jamais.map((x) => ({ ...x })), validite_heures: 72 });
export function openStudentAccount(p) {
  const f = sans.find((x) => x.student === p.student);
  if (!f) throw new Error('Étudiant introuvable.');
  if (f.motif) throw new Error(f.motif);
  const c = relier(f); c.invite = true;
  return { student: c.student, email: c.email, invited: true };
}
export function inviteStudent(p) {
  const c = jamais.find((x) => x.student === p.student);
  if (!c) throw new Error('Cette fiche n’a pas encore de compte.');
  c.invite = true;
  return { student: c.student, email: c.email, invited: true };
}
export function inviteWaitingStudents() {
  const a = jamais.filter((x) => !x.invite); a.forEach((x) => { x.invite = true; });
  return { invites: a.length, restent: 0 };
}
export function linkExistingStudentAccounts() {
  const avant = sans.length; sans.filter((x) => x.attente === 'relier').forEach(relier);
  return { avant, relies: avant - sans.length, restent: sans.length, echecs: [] };
}

/** Lot 7 (Q-39-8) — simulacre de `portal_app.api.identity.same_person`. */
const fiche = (type, type_label, ref, label, state = null, detail = null) => ({ type, type_label, ref, label, state, detail });
const aRelier = [
  { email: 'koffi.essai@exemple.invalid', refusal: null, links: 3, suspended: false, records: [fiche('Person', 'Identité', 'PERS-00031', 'Koffi Essai', 'Actif', '1994-02-11'),
    fiche('User', 'Compte', 'koffi.essai@exemple.invalid', 'Koffi Essai', 'Ouvert'), fiche('Employee', 'Employé', 'HR-EMP-00012', 'Koffi Essai', 'Active')] },
  { email: 'reine.essai@exemple.invalid', refusal: 'Cette identité a déjà un autre compte (r.essai@exemple.invalid).', links: 0, suspended: true,
    records: [fiche('Person', 'Identité', 'PERS-00040', 'Reine Essai', 'Suspendu'), fiche('User', 'Compte', 'reine.essai@exemple.invalid', 'Reine Essai', 'Ouvert')] },
].map((x) => ({ ...x, seen: x.records.map((r) => r.type + ':' + r.ref) }));
export const listRecordsToLink = () => ({ items: aRelier.map((x) => ({ ...x })), truncated: false });
export function linkSamePerson(p) {
  const x = aRelier.find((y) => y.email === p.email);
  if (!x) throw new Error('Rien à relier à cette adresse.');
  if (x.refusal) throw new Error(x.refusal);
  if (String(p.reason || '').trim().length < 10) throw new Error('Motif : dites en quelques mots comment vous le savez.');
  if (String([...p.seen].sort()) !== String([...x.seen].sort())) throw new Error('Ces fiches ont changé depuis l’affichage : relisez-les avant de confirmer.');
  aRelier.splice(aRelier.indexOf(x), 1);
  return { ...x, linked: x.links, links: 0 };
}

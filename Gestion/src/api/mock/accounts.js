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

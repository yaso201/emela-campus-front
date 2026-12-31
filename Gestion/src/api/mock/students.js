/** S2 — MANDAT-42, lot 7 — simulacre de `portal_app.api.academic.student_creation`, à la forme du serveur, avec sa mémoire. */
const crees = [
  { student: 'E261100058', student_name: 'Rékia Essai', created_on: '2026-12-03 10:12:00', academic_year: '2026-2027', program_name: 'Licence Informatique', created_by: 'Scolarité Essai', reason: 'Transfert d’une école partenaire en cours d’année.' },
];
const connus = [
  { person: 'PERS-00012', name: 'Afi Essai', date_of_birth: '2004-03-02', roles: ['Étudiant E261100021'], student: 'E261100021', email: 'afi.essai@exemple.invalid' },
  { person: 'PERS-00031', name: 'Koffi Essai', date_of_birth: null, roles: ['Enseignant'], student: null, email: 'koffi.essai@exemple.invalid' },
];
let suivant = 71;
const net = (x) => String(x).toLowerCase().split(/\s+/).sort().join(' ');

export const listStudentsOutsideAdmission = () => ({ items: crees.map((x) => ({ ...x })), genders: ['Masculin', 'Féminin', 'Autre'] });
export function createStudentOutsideAdmission(p) {
  if (String(p.reason || '').trim().length < 10) throw new Error('Motif : dites en quelques mots pourquoi cet étudiant ne passe pas par l’admission.');
  const choisi = connus.find((c) => c.person === p.person);
  if (choisi?.student) throw new Error(`${choisi.name} a déjà un dossier étudiant (${choisi.student}) : inscrivez cette personne au guichet « Inscriptions ».`);
  const proches = connus.filter((c) => c.email === p.email || net(c.name) === net(p.first_name + ' ' + p.last_name));
  if (!choisi && proches.length && !p.distinct) return { outcome: 'a_verifier', proches: proches.map(({ email, ...c }) => ({ ...c, same_email: email === p.email })) };
  if (!choisi && proches.some((c) => c.email === p.email)) throw new Error('Cette adresse est déjà celle d’une autre personne. Donnez à l’étudiant une adresse qui lui est propre.');
  const student = 'E26110' + String(suivant++).padStart(4, '0');
  const nom = choisi ? choisi.name : p.first_name + ' ' + p.last_name;
  crees.unshift({ student, student_name: nom, created_on: '2026-12-31 18:00:00', academic_year: p.academic_year, program_name: p.program, created_by: 'Vous', reason: p.reason });
  return { outcome: 'cree', student, student_name: nom, email: p.email, has_account: true, program_enrollment: 'PE-' + student, academic_year: p.academic_year,
    academic_term: p.academic_term, program_name: p.program, level_name: p.academic_level, code_inscription: null, courses: 6, incomplet: [], invited: true };
}

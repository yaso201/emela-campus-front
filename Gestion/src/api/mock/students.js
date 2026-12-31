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

/** Simulacre de `portal_app.api.bff.portal_services`. */
const services = [
  { name: 'PSVC-00001', service_name: 'Mes cours en ligne', service_code: 'MOODLE_MY_COURSES', description: 'Accès aux cours en ligne', target_url: '/app-emela/moodle-launch', icon: 'graduation_cap', is_active: true, display_order: 20, audience: ['Instructor', 'Student'], managed: true },
  { name: 'PSVC-00002', service_name: 'Bibliothèque', service_code: 'ECOLE_BIBLIOTHEQUE', description: 'Le catalogue en ligne.', target_url: '/app-emela/documents', icon: 'book', is_active: true, display_order: 30, audience: ['Student'], managed: false },
  { name: 'PSVC-00003', service_name: 'Ancien forum', service_code: 'ECOLE_ANCIEN_FORUM', description: '', target_url: '/app-emela/support', icon: 'help', is_active: false, display_order: 40, audience: ['Student'], managed: false },
];
export const listPortalServices = () => ({ items: services.map((x) => ({ ...x })), audiences: [{ value: 'Student', label: 'Étudiants' }, { value: 'Instructor', label: 'Enseignants' }],
  icons: [{ value: 'book', label: 'Livre' }, { value: 'file_text', label: 'Document' }, { value: 'graduation_cap', label: 'Formation' }, { value: 'help', label: 'Aide' }] });
export function savePortalService(p) {
  const x = services.find((y) => y.name === p.name);
  if (p.name && !x) throw new Error('Service introuvable.');
  if (x?.managed) throw new Error('Ce service est posé par l’installation : une mise à jour effacerait votre changement.');
  if (!/^(https:\/\/[^/\s]+\.|\/app-emela(\/|$))/.test(p.target_url || '')) throw new Error('Adresse : un site en « https:// », ou une page de l’espace qui commence par « /app-emela/ ».');
  if (services.some((y) => y !== x && y.service_name === p.service_name)) throw new Error('Un service porte déjà ce nom.');
  const { name, ...lu } = p;
  const rendu = { ...lu, audience: [].concat(typeof p.audience === 'string' ? JSON.parse(p.audience) : p.audience), is_active: !!Number(p.is_active), display_order: Number(p.display_order) || 0 };
  if (x) return { ...Object.assign(x, rendu) };
  services.push({ name: 'PSVC-0000' + (services.length + 1), service_code: 'ECOLE_' + services.length, managed: false, ...rendu });
  return { ...services.at(-1) };
}

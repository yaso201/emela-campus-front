// S1 — MANDAT-40, lot 22 : les espaces Moodle, gardés en mémoire. Moodle connaît les numéros 2 à 499 ; au-delà, « inconnu ».
// 404 joue un Moodle qui ne répond pas.
const espaces = {};
let amorce = false;
let version = 0;
const refus = (m) => { throw Object.assign(new Error(m), { status: 417 }); };

export function listerEspaces({ program }, arbre) {
  const ues = (arbre.terms || []).flatMap((t) => (t.ues || []).map((u) => ({ ...u, term: t.name || t.academic_term })));
  const modules = ues.flatMap((u) => (u.modules || []).map((m) => ({ course: m.name, course_name: m.course_name, module_code: m.custom_module_code,
    ue_name: u.ue_name, academic_term: u.term, students: 42, instructors: 1 })));
  if (!amorce && modules.length > 1) {
    amorce = true;
    espaces[modules[0].course] = { moodle_course_id: 118, shortname: 'GL-ALGO', fullname: 'Algorithmique avancée', is_active: 1, verified: true, modified: 'v0' };
    espaces[modules[1].course] = { moodle_course_id: 121, shortname: 'GL-BDD', fullname: null, is_active: 1, verified: false, modified: 'v0' };
  }
  return { program, can_write: true, modules: modules.map((m) => ({ ...m, space: espaces[m.course] ? { ...espaces[m.course] } : null })) };
}
export function relierEspace({ course, moodle_course_id, shortname }) {
  const n = Number(moodle_course_id);
  const pris = Object.entries(espaces).find(([c, e]) => c !== course && e.moodle_course_id === n);
  if (pris) refus('L’espace ' + n + ' est déjà celui d’un autre module.');
  if (n >= 500) refus('Moodle ne connaît aucun espace de numéro ' + n + '.');
  const verified = n !== 404;
  if (!verified && !shortname) refus('Moodle ne répond pas : le numéro ne peut pas être vérifié. Saisissez aussi le nom abrégé de l’espace.');
  const avant = espaces[course];
  const entre = verified && (!avant || !avant.is_active || !avant.verified || avant.moodle_course_id !== n);
  version += 1;
  espaces[course] = { moodle_course_id: n, shortname: verified ? 'ESP-' + n : shortname, fullname: verified ? 'Espace de cours ' + n : null, is_active: 1, verified, modified: 'v' + version };
  return { course, verified, students: entre ? 42 : 0, instructors: entre ? 1 : 0 };
}
export function arreterEspace({ course }) {
  version += 1;
  Object.assign(espaces[course], { is_active: 0, modified: 'v' + version });
  return { course };
}

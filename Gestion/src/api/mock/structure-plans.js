/**
 * S1 — MANDAT-40, lot 11 · le simulacre des plans de groupes, gardé le temps de la page. Il part des modules de l'arbre du
 * simulacre et recompte comme le modèle (`module_group_plan.py`) ; les phrases de refus sont celles de
 * `structure_ref_plans.py`.
 */
const refus = (message, status = 417) => Object.assign(new Error(message), { code: status === 409 ? 'CONFLICT' : 'VALIDATION', status });
const TYPES = { cm: 'cm', ta: 'td', td: 'td', tp: 'tp', pj: 'pj' };   // le TA prend la capacité du TD
const SEANCE_MIN = 120;
const CAPACITES = { 'MAT-118': { cm: 200, td: 25 }, 'INF-204': { cm: 200, td: 25, tp: 16 }, 'INF-207': { cm: 200 }, 'RES-102': { cm: 200, tp: 16 } };
let version = 0;
const plans = [];
const capacite = (m, t) => Number(m['custom_max_students_' + TYPES[t]] ?? CAPACITES[m.course]?.[TYPES[t]]) || 0;

function compter(m, effectif) {
  return Object.fromEntries(Object.keys(TYPES).map((t) => {
    const cap = capacite(m, t);
    const groups = effectif && cap ? Math.ceil(effectif / cap) : 0;
    return [t, { groups, sessions: groups && m.volumes?.[t] ? groups * Math.ceil((m.volumes[t] * 60) / SEANCE_MIN) : 0 }];
  }));
}
const dater = (p) => Object.assign(p, { modified: '2026-12-30 11:00:' + String(version += 1).padStart(2, '0') });
function semer(modules) {
  if (plans.length) return;
  const objet = modules.find((m) => m.course === 'INF-204');
  const reseaux = modules.find((m) => m.course === 'RES-102');
  if (objet) plans.push(dater({ name: 'MGP-00001', course: 'INF-204', student_count: 84, notes: 'Effectif de la rentrée', counts: compter(objet, 84) }));
  // Calculé avant que la capacité du TP ne change : à recalculer.
  if (reseaux) plans.push(dater({ name: 'MGP-00002', course: 'RES-102', student_count: 84, notes: null, counts: { ...compter(reseaux, 84), tp: { groups: 4, sessions: 64 } } }));
}
const lire = (values, creation) => {
  const v = { ...(values || {}) };
  if ((creation || 'student_count' in v) && !(Number.isInteger(v.student_count) && v.student_count >= 1 && v.student_count <= 9999)) {
    throw refus('L\'effectif est un nombre entier d\'étudiants, de 1 à 9999.');
  }
  return v;
};

/** S2 — MANDAT-41, lot 2 (DEC-389) : le suivi d'un module, comme `suivi_des_heures.suivi`. Le premier groupe a commencé. */
function suivre(m) {
  const plan = plans.find((x) => x.course === m.course);
  const lignes = Object.keys(TYPES).filter((t) => m.volumes?.[t]).map((t) => {
    const allocated_hours = m.volumes[t];
    const n = plan?.counts[t].groups || 0;
    const groups = Array.from({ length: n }, (_x, i) => {
      const placed_hours = i ? 0 : Math.min(4, allocated_hours);
      const nom = m.course + ' · ' + (t === 'cm' ? 'Promotion' : t.toUpperCase() + (i + 1));
      return { student_group: nom, student_group_name: nom, group_type: t === 'cm' ? 'Promotion' : t.toUpperCase(), allocated_hours, placed_hours, remaining_hours: allocated_hours - placed_hours };
    });
    const planned_hours = Math.max(0, ...groups.map((g) => g.placed_hours));
    return { session_type: t.toUpperCase(), allocated_hours, planned_hours, remaining_hours: allocated_hours - planned_hours, expected_groups: n || null, served_groups: n ? 1 : 0,
      service_expected_hours: allocated_hours * n, service_planned_hours: groups.reduce((s, g) => s + g.placed_hours, 0), groups };
  });
  return { tracking: lignes, service: { expected_hours: lignes.reduce((s, l) => s + l.service_expected_hours, 0), planned_hours: lignes.reduce((s, l) => s + l.service_planned_hours, 0) } };
}

export function listerPlans(p, arbre, ecrit) {
  const ues = (arbre.terms || []).flatMap((t) => t.ues || []);
  const modules = ues.flatMap((u) => (u.modules || []).map((m) => ({ ...m, ue: u })));
  semer(modules);
  return { program: p.program, academic_year: p.academic_year || null, can_write: ecrit, modules: modules.map((m) => ({
    course: m.course, course_name: m.course_name, module_code: m.custom_module_code, ue: m.ue.name, ue_name: m.ue.ue_name,
    academic_term: m.ue.academic_term, ...suivre(m), enrolled: p.academic_year ? 86 : null,
    activities: Object.keys(TYPES).filter((t) => m.volumes?.[t]).map((t) => t.toUpperCase()),
    missing_capacity: Object.keys(TYPES).filter((t) => m.volumes?.[t] && !capacite(m, t)).map((t) => t.toUpperCase()),
    plans: plans.filter((x) => x.course === m.course).map(({ course, ...x }) => ({ ...structuredClone(x),
      outdated: JSON.stringify(x.counts) !== JSON.stringify(compter(m, x.student_count)) })) })) };
}
const moduleDe = (arbre, course) => (arbre.terms || []).flatMap((t) => t.ues || []).flatMap((u) => u.modules || []).find((m) => m.course === course);
export function creerPlan({ course, values }, arbre) {
  const v = lire(values, true);
  if (plans.some((x) => x.course === course)) throw refus('Le module « ' + course + ' » a déjà un plan de groupes : modifiez-le.');
  const plan = dater({ name: 'MGP-' + String(plans.length + 1).padStart(5, '0'), course, student_count: v.student_count, notes: v.notes || null,
    counts: compter(moduleDe(arbre, course), v.student_count) });
  plans.push(plan);
  return { name: plan.name };
}
export function modifierPlan({ plan, values, modified }, arbre) {
  const p = plans.find((x) => x.name === plan);
  if (modified && modified !== p.modified) {
    throw refus('Ce plan a été modifié par quelqu\'un d\'autre depuis que vous l\'avez lu : relisez la liste, puis refaites votre modification.', 409);
  }
  Object.assign(p, lire(values, false));
  p.counts = compter(moduleDe(arbre, p.course), p.student_count);
  dater(p);
  return { name: p.name };
}

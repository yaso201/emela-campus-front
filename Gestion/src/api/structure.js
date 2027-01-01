/**
 * Grappe 2 · structure — CHEMINS CORRIGÉS, FORMES ALIGNÉES (F3-FORMES).
 *
 * ⚠️ Cette grappe appelait des noms NUS — `list_programs`, `get_ue`,
 * `propose_maquette` — sans le module qui les porte. Tous sont lus dans
 * `portal_app/api/academic/structure.py` — surface mince, gardes en première
 * ligne du service : « charpente (Year/Term/Program) : GA · modules : GA+EM ».
 *
 * F3-FORMES : le serveur rend SA forme (les `return` réels de `structure.py`
 * et `unit_usage.py`, que le simulacre reproduit désormais) ; CE MODULE
 * reconstruit la forme que les ÉCRANS consomment — l'arbre APLATI, le panneau
 * d'unité, l'usage aval. Chaque adaptation porte son motif
 * (« FORMES : <clé> serveur → <clé> écran »).
 */
import { call } from './client.js';

const ST = 'portal_app.api.academic.structure.';

/** FORMES : validation_status serveur (Brouillon/Proposé/Validé) → clé de pastille écran. */
const UE_STATUS = { Brouillon: 'brouillon', 'Proposé': 'propose', 'Validé': 'valide' };

/* ─── Charpente · lecture ────────────────────────────────────────────────── */

/** S1 — MANDAT-40 · 🟢 `update_academic_year(name, values)` [GA, SM] : les dates ; un autre nom est refusé au serveur. */
export const updateAcademicYear = (p) => call(ST + 'update_academic_year', { name: p.name, values: p.values });
/** S1 — MANDAT-40 · 🟢 `update_academic_term(name, values)` [GA, SM] : les dates ; un autre code est refusé au serveur. */
export const updateAcademicTerm = (p) => call(ST + 'update_academic_term', { name: p.name, values: p.values });
/**
 * S1 — MANDAT-40, lot 2 · 🟢 `update_academic_level`, `update_parcours`, `create_mhc`, `update_mhc` [RF dans sa filière, EM,
 * PM, DE] : la fiche se lit par `get_program` (niveaux, parcours avec leurs UE, `mhc_modules`). Un autre code est refusé.
 * `modified` : la version LUE, comme `updateModule` ; la fiche a changé depuis → 409, rien n'est écrit.
 */
export const updateAcademicLevel = (p) => call(ST + 'update_academic_level', { academic_level: p.name, values: p.values, ...(p.modified ? { modified: p.modified } : {}) });
export const updateParcours = (p) => call(ST + 'update_parcours', { parcours: p.name, values: p.values, ...(p.modified ? { modified: p.modified } : {}) });
export const createMhc = (p) => call(ST + 'create_mhc', { values: p.values });
export const updateMhc = (p) => call(ST + 'update_mhc', { mhc: p.name, values: p.values, ...(p.modified ? { modified: p.modified } : {}) });
export const listPrograms = (p) => call(ST + 'list_programs', p);
export const getProgram = (program) => call(ST + 'get_program', { program });

/**
 * ⚠️ FORME CONFRONTÉE (stabilisation §4) : le vrai `list_structure_options`
 * rend des VOCABULAIRES (natures, types…) — PAS `programs`. La liste des
 * filières vit dans `list_programs`. L'adaptateur JOINT les deux lectures
 * réelles pour la forme qu'attendaient les consommateurs ({ programs, … }).
 */
export const listStructureOptions = async () => {
  const [opts, programs] = await Promise.all([
    call(ST + 'list_structure_options'),
    call(ST + 'list_programs'),
  ]);
  const rows = (programs && programs.items) || programs || [];
  return { ...(opts || {}), programs: rows };
};

/* ─── Maquette · lecture ─────────────────────────────────────────────────── */

/**
 * ⚠️ Le vrai arbre est PAR FILIÈRE (`program` positionnel) — l'écran de la
 * grappe 2 n'a pas de sélecteur. En attendant qu'il en gagne un (signalé au
 * reversement), l'adaptateur résout la PREMIÈRE filière — un choix, pas un
 * défaut universel, et l'écran devra le dire.
 *
 * 🟢 get_structure_tree(program, academic_year) — la forme serveur est
 * {program, levels, terms[.ues[.modules]], ects_cap} ; l'arbre APLATI
 * {id, parent, level} que l'écran consomme est reconstruit ici.
 */
export const getStructureTree = async (p) => {
  let program = p && p.program;
  if (!program) {
    const programs = await call(ST + 'list_programs');
    const rows = (programs && programs.items) || programs || [];
    program = rows[0] && (rows[0].name || rows[0].id);
  }
  // RF-G-01 (AN-03) : pour un porteur SANS portée, la liste des filières revient
  // VIDE (cloisonnement fail-closed) et le repli « première filière » ne résout
  // rien — l'appel partait sans `program` et le serveur tombait en 500 TypeError
  // (paramètre requis absent). On n'appelle pas sans filière : on explique.
  // (Le durcissement serveur — 4xx rédigé — est remonté : S-5, BACK-G-01.)
  if (!program) {
    throw Object.assign(
      new Error('Aucune filière dans votre portée — la structure s\'ouvre par '
        + 'filière. Si une filière doit vous être liée, voyez l\'administration '
        + 'des rôles.'),
      { code: 'EMPTY_SCOPE', details: null, status: 0 });
  }
  // F3-FORMES : la SIGNATURE fait foi — (program, academic_year) seuls ;
  // `term` ne part plus (l'arbre montre tous les semestres).
  const d = await call(ST + 'get_structure_tree',
    { program: program, academic_year: p && p.academic_year });
  return adaptTree(d);
};

function adaptTree(d) {
  if (!d) return d;
  const nodes = [];
  const statuses = new Set();
  // FORMES : les TRACES du maker-checker sont PAR NŒUD au serveur (null = non
  // tracé) — l'écran veut UN cartouche : première trace non nulle rencontrée,
  // et null rendu null (l'écran affichera vide, jamais une valeur inventée).
  let proposed_by = null; let proposed_on = null; let validated_on = null;
  let ects = 0;
  for (const term of d.terms || []) {
    // FORMES : le semestre serveur n'a que son nom — id, label et niveau 1.
    // S2 — MANDAT-42, lot 29 (A-42-66) : les crédits de CE semestre, le seul total que le plafond vise, et s'il porte des options.
    nodes.push({ id: term.name, level: 1, label: term.name, credits: term.total_ects ?? null, options: !!(term.parcours || []).length });
    for (const ue of term.ues || []) {
      const status = UE_STATUS[ue.validation_status] || 'brouillon';
      statuses.add(status);
      // MANDAT-16 (X5) : le nom du proposant (`proposed_by_name`), le compte en repli.
      proposed_by = proposed_by || ue.proposed_by_name || ue.proposed_by;
      proposed_on = proposed_on || ue.proposed_on;
      validated_on = validated_on || ue.validated_on;
      nodes.push({
        id: ue.name,
        level: 2,
        parent: term.name,
        label: ue.name + (ue.ue_name ? ' ' + ue.ue_name : ''),   // FORMES : name + ue_name serveur → libellé d'affichage
        metric: String(ue.ects_credits ?? '').replace('.', ','),     // FORMES : ects_credits serveur → metric d'arbre
        status,
      });
      for (const m of ue.modules || []) {
        nodes.push({
          id: m.course,                            // FORMES : course serveur → id de nœud
          level: 3,
          parent: ue.name,
          code: m.custom_module_code,              // FORMES : custom_module_code → code
          label: m.course_name,                    // FORMES : course_name → label
        });
      }
    }
    ects += term.total_ects || 0;                  // FORMES : Σ terms[].total_ects → crédits DÉCLARÉS
  }
  // FORMES : l'état GLOBAL de maquette est DÉRIVÉ des états par nœud — un seul
  // état s'il est unanime, « mixte » sinon (l'écran ne doit pas affirmer
  // « validée » quand une unité est en brouillon).
  const state = statuses.size === 0 ? 'brouillon'
    : statuses.size === 1 ? [...statuses].values().next().value : 'mixte';
  return {
    nodes,
    program_label: (d.program || {}).program_name, // FORMES : program.program_name serveur → program_label écran
    ects,
    ects_cap: d.ects_cap,                          // FORMES : la constante de la GARDE, rendue par le serveur (V-LEARN-F3-13)
    // FORMES (M2 g2) : les niveaux du programme, pour le formulaire d'unité
    // (academic_level est obligatoire à la création). {name, level_name} serveur.
    levels: (d.levels || []).map((l) => ({ id: l.name, label: l.level_name || l.name })),
    maquette: { state, proposed_by, proposed_on, validated_on },
    // MANDAT-33 (C1) : l'état PAR SEMESTRE, celui que les trois transitions visent (`academic_term`).
    semestres: (d.terms || []).map((t) => ({ name: t.name, ...etatDesUes(t.ues) })),
  };
}

/**
 * MANDAT-33 (C1, D-MAQUETTE-RENVOI-VALIDE-01) : l'état d'un semestre, d'après ses UE PROPRES — une UE partagée
 * (`is_shared_in`) appartient à une autre filière, qui la propose et la valide. `state` : un seul état s'il est
 * unanime, « mixte » sinon, « vide » sans UE propre. Chaque transition du serveur prend SON sous-ensemble du semestre
 * (`_maquette_items`) : `propose_maquette` les « Brouillon », `validate_maquette` et le renvoi les « Proposé ». D'où
 * `proposable` (une UE au moins en brouillon), `validable` et `renvoyable` (une UE au moins proposée) : une UE
 * modifiée dans un semestre validé repasse seule au brouillon (règle Q2 du contrôleur), et doit pouvoir être reproposée
 * (relecture G4 des lots B et C, constat 1). `trace` : la première trace de proposition des UE propres, pour le
 * cartouche du semestre. Borne (T11) : l'arbre ne porte pas le statut des modules MHC ni des parcours, que les
 * transitions déplacent aussi ; `semestreComplet` les ajoute.
 */
export function etatDesUes(ues) {
  const propres = (ues || []).filter((u) => !u.is_shared_in);
  const statuses = new Set(propres.map((u) => UE_STATUS[u.validation_status] || 'brouillon'));
  const state = statuses.size === 0 ? 'vide'
    : statuses.size === 1 ? [...statuses][0] : 'mixte';
  const trace = propres.find((u) => u.proposed_by_name || u.proposed_by) || null;
  return {
    state,
    proposable: statuses.has('brouillon'),
    validable: statuses.has('propose'),
    renvoyable: statuses.has('propose'),
    trace: trace ? { proposed_by: trace.proposed_by_name || trace.proposed_by, proposed_on: trace.proposed_on || null } : null,
  };
}

/** MANDAT-33 (C1) : l'état du semestre `term` dans l'arbre lu — `null` sans semestre, ou s'il n'est pas dans l'arbre. */
export function etatDuSemestre(arbre, term) {
  if (!term || !arbre) return null;
  return (arbre.semestres || []).find((s) => s.name === term) || null;
}

/**
 * S1 — MANDAT-40, lot 11 : les capacités d'un module (étudiants par groupe), que `update_module` écrivait sans qu'aucun
 * écran les saisisse. FORMES : zéro serveur (champ entier jamais rempli) → `null`, « non renseignée ».
 */
const capacitesDe = (m) => ({
  custom_max_students_cm: m.custom_max_students_cm || null,
  custom_max_students_td: m.custom_max_students_td || null,
  custom_max_students_tp: m.custom_max_students_tp || null,
  custom_max_students_pj: m.custom_max_students_pj || null,
});

/** 🟢 get_ue(ue) — UE_TREE_FIELDS + modules(volumes) + shared_programs. */
export const getUe = (ue) => call(ST + 'get_ue', { ue }).then((d) => d && ({
  code: d.ue_code,                                 // FORMES : ue_code serveur → code écran
  label: d.ue_name,                                // FORMES : ue_name serveur → label écran
  ects: d.ects_credits,
  status: UE_STATUS[d.validation_status] || 'brouillon',
  modified: d.modified,                            // S1 : la version lue, renvoyée par `updateUe`
  modules: (d.modules || []).map((m) => ({
    id: m.course,                                  // FORMES : course serveur → id écran
    code: m.custom_module_code,                    // FORMES : custom_module_code → code
    label: m.course_name,                          // FORMES : course_name → label
    volumes: m.volumes || {},                      // FORMES : volumes serveur (minuscules, types alloués seuls), tels quels
    // MANDAT-33 (T1, Q-33-3) : ce que « Modifier… » réécrit — le coefficient et la nature DU MODULE
    // (`custom_coefficient`, pas le coefficient de composition `coefficient`), lus, jamais supposés.
    coefficient: m.custom_coefficient ?? null,     // FORMES : custom_coefficient serveur → coefficient du formulaire
    nature: m.custom_module_nature ?? null,        // FORMES : custom_module_nature serveur → nature du formulaire
    ...capacitesDe(m),                             // S1 — MANDAT-40, lot 11
    modified: m.modified,                          // MANDAT-35 : la version lue, renvoyée par `updateModule`
  })),
  partners: (d.shared_programs || []).map((sp) => ({
    id: sp.program,
    program: sp.program,
    active: !!sp.is_active,                        // FORMES : is_active serveur → active écran
    // FORMES : since_year et le responsable ne sont PAS rendus par get_ue
    // (champs non sélectionnés, structure.py:347) — clés absentes, l'écran dégrade.
  })),
}));

/**
 * MANDAT-33 (C2) : le module relu pour le formulaire (« Relire », après un 409) — la forme de `getUe().modules[]`.
 * 🟢 `get_module(course)` rend `MODULE_FIELDS`, `modified` compris (MANDAT-35).
 */
export const getModuleForm = (course) => call(ST + 'get_module', { course }).then((m) => m && ({
  id: m.name,
  code: m.custom_module_code,
  label: m.course_name,
  coefficient: m.custom_coefficient ?? null,
  nature: m.custom_module_nature ?? null,
  ...capacitesDe(m),
  volumes: Object.fromEntries((m.custom_hour_allocation || []).map((h) => [(h.activity_type || '').toLowerCase(), h.hours])),
  modified: m.modified,
}));
/** S2 — MANDAT-42, lot 32 : les poids des épreuves d'un module, et la version lue. 🟢 `get_module(course)`. */
export const getModuleWeights = (course) => call(ST + 'get_module', { course }).then((m) => ({
  modified: m.modified,
  weights: (m.custom_evaluation_modalities || []).map((w) => ({ type: w.evaluation_type, poids: w.weight_percent })),
}));
/** 🟢 `get_ue_shared_programs(ue)` [lecture staff] : `{ue, is_mutualized, programs: [{program, responsables: [{user, full_name}]}]}`,
 * filières partenaires ACTIVES seules. S1 — MANDAT-40, lot 20. */
export const getUeSharedPrograms = (ue) => call(ST + 'get_ue_shared_programs', { ue });

/* ─── Maquette · écriture ────────────────────────────────────────────────── */

export const createUe = (p) => call(ST + 'create_ue', p);
/** `modified` : la version LUE par `getUe` ; l'unité a changé depuis → 409, rien n'est écrit. */
export const updateUe = ({ ue, values, modified }) => call(ST + 'update_ue', { ue, values, ...(modified ? { modified } : {}) });
export const createModule = (p) => call(ST + 'create_module', p);
/** 🟢 `update_module(course, values, modified)` — MANDAT-33 (contrat de MANDAT-35) : `modified`, la version LUE, part au
 * PREMIER niveau, telle quelle ; la réponse rend la nouvelle ({name, modified}). Changé depuis → 409 (`VersionPerimee`). */
export const updateModule = ({ course, values, modified }) =>
  call(ST + 'update_module', { course, values, ...(modified ? { modified } : {}) });

/**
 * S-10 (MANDAT-12) — le catalogue des modules d'une UE : rattachés (`Course.custom_ue`) ou
 * composés, avec `attached`. 🟢 `structure.list_ue_module_catalogue(ue)` — lecture staff,
 * portée RF/PM. Rend `{ ue, modules: [{ course, course_name, module_code, coefficient,
 * module_nature, attached, linked_elsewhere }] }`.
 */
export const listUeModuleCatalogue = (ue) => call(ST + 'list_ue_module_catalogue', { ue });

/** 🟢 `structure.py:770` — `attach_module_to_ue(ue, course, coefficient)`. */
export const attachModuleToUe = (p) => call(ST + 'attach_module_to_ue', p);

/** 🟢 `structure.py:796` — `detach_module_from_ue(ue, course)`. */
export const detachModuleFromUe = (p) => call(ST + 'detach_module_from_ue', p);

/* ─── Cycle de vie de la maquette ────────────────────────────────────────── */

export const proposeMaquette = (p) => call(ST + 'propose_maquette', p);
export const validateMaquette = (p) => call(ST + 'validate_maquette', p);
export const returnMaquetteToDraft = (p) => call(ST + 'return_maquette_to_draft', p);
/** 🟢 `get_maquette_validation_status(program, academic_term)` [lecture staff] : `{counts, by_doctype: {doctype: [{name,
 * academic_term, validation_status}]}}` pour les trois Doctypes que les transitions déplacent. */
export const getMaquetteValidationStatus = (p) =>
  call(ST + 'get_maquette_validation_status', { program: p.program, academic_term: p.academic_term });

/**
 * S1 — MANDAT-40, lot 20 : l'état d'un semestre, MHC et parcours compris. L'arbre ne porte que celui des unités : un
 * semestre aux unités validées et à la MHC en brouillon n'offrait plus « Proposer », alors que le serveur la prendrait.
 * `ailleurs` dit ce que ces deux familles ajoutent. `etats` illisible (`null`) : l'état des unités seul, comme avant.
 */
export function semestreComplet(s, etats) {
  if (!s || !etats) return s;
  const FAMILLES = [['MHC Module', 'MHC', 'MHC'], ['Parcours', 'parcours', 'parcours']];
  const compte = (d, st) => ((etats.by_doctype || {})[d] || []).filter((r) => r.validation_status === st).length;
  const a = (st) => FAMILLES.some(([d]) => compte(d, st));
  return {
    ...s,
    proposable: s.proposable || a('Brouillon'),
    validable: s.validable || a('Proposé'),
    renvoyable: s.renvoyable || a('Proposé'),
    ailleurs: [['Brouillon', 'en brouillon'], ['Proposé', 'à valider']].flatMap(([st, dit]) => FAMILLES
      .filter(([d]) => compte(d, st)).map(([d, un, pl]) => compte(d, st) + ' ' + (compte(d, st) > 1 ? pl : un) + ' ' + dit)),
  };
}

/* ─── Usage aval ─────────────────────────────────────────────────────────── */

/**
 * Usage aval d'une unité — 🟢 LE MANQUE EST COMBLÉ (F3-COR S1) : le réel est
 * `portal_app.api.academic.chassis.get_unit_usage(ue)`. Il rend DEUX faits
 * DISTINCTS — `lock` (le VERROU par usage aval, DEC-290) et `validation`
 * (l'état du circuit de maquette) — jamais l'un lu dans l'autre.
 */
export const getUeDownstreamUsage = (ue) =>
  call('portal_app.api.academic.chassis.get_unit_usage', { ue }).then((d) => d && ({
    enrollments: (d.downstream || {}).enrollments, // FORMES : downstream.enrollments → enrollments écran
    // FORMES : « notes » à l'écran = soumissions de notes + résultats d'UE serveur.
    grades: ((d.downstream || {}).grade_submissions || 0) + ((d.downstream || {}).ue_results || 0),
    locked: !!(d.lock || {}).locked,               // FORMES : lock.locked → locked (le VERROU, pas la validation)
    locked_by: (d.lock || {}).origin,              // FORMES : lock.origin (le PREMIER usage aval) → locked_by
  }));

/* ─── S1 — MANDAT-40, lot 11 · le plan de groupes d'un module (`Module Group Plan`) ─────────────────────────────── */

/**
 * 🟢 `list_group_plans(program, academic_year)` [staff ; filière du RF et du PM] : `{program, academic_year, can_write,
 * modules: [{course, course_name, module_code, ue, ue_name, academic_term, enrolled, activities, missing_capacity, plans:
 * [{name, student_count, notes, modified, outdated, counts: {cm|ta|td|tp|pj: {groups, sessions}}}]}]}`.
 * `enrolled` : les inscrits de l'année au niveau de l'unité ; `outdated` : la maquette a changé depuis le calcul.
 */
export const listGroupPlans = (p) => call(ST + 'list_group_plans', { program: p.program, academic_year: p.academic_year });
/** 🟢 `create_group_plan(course, values)` [RF de la filière, EM] — `{student_count, notes}` → `{name}`. ÉCRITURE. */
export const createGroupPlan = (p) => call(ST + 'create_group_plan', { course: p.course, values: p.values });
/** 🟢 `update_group_plan(plan, values, modified)` [mêmes] — tout enregistrement recalcule ; plan changé depuis → 409. */
export const updateGroupPlan = (p) => call(ST + 'update_group_plan', { plan: p.plan, values: p.values, modified: p.modified });

/* ─── S1 — MANDAT-40, lot 21 · la configuration des stages d'une filière (`Internship Program Config`) ─────────────── */

/** 🟢 `get_internship_config(program)` [staff ; filière du RF et du PM] : `{program, configured, can_read, can_write, config,
 * defaults}`. `config` : les valeurs et leur `modified`, ou `null` (absente, ou que le profil ne lit pas). */
export const getInternshipConfig = (p) => call(ST + 'get_internship_config', { program: p.program });
/** 🟢 `save_internship_config(program, values, modified)`. ÉCRITURE [EM ; PM dans sa filière, sans créer]. */
export const saveInternshipConfig = (p) => call(ST + 'save_internship_config', { program: p.program, values: p.values, ...(p.modified ? { modified: p.modified } : {}) });

/* ─── S1 — MANDAT-40, lot 22 · l'espace Moodle d'un module (`Moodle Course Mapping`) ───────────────────────────────── */

/** 🟢 `list_moodle_spaces(program)` [staff ; filière du RF et du PM] : `{program, can_write, modules: [{course, course_name,
 * module_code, ue_name, academic_term, students, instructors, space}]}` ; `space` : `{moodle_course_id, shortname, fullname,
 * is_active, verified, modified}` ou `null`. */
export const listMoodleSpaces = (p) => call(ST + 'list_moodle_spaces', { program: p.program });
/** 🟢 `link_moodle_space(course, moodle_course_id, shortname, modified)`. ÉCRITURE [EM]. Rend `{verified, students,
 * instructors}` : ceux qui entrent. Numéro inconnu de Moodle, ou déjà pris → refus ; fiche changée depuis → 409. */
export const linkMoodleSpace = (p) => call(ST + 'link_moodle_space', { course: p.course, moodle_course_id: p.moodle_course_id,
  ...(p.shortname ? { shortname: p.shortname } : {}), ...(p.modified ? { modified: p.modified } : {}) });
/** 🟢 `unlink_moodle_space(course, modified)`. ÉCRITURE [EM]. Les inscrits gardent leur accès. */
export const unlinkMoodleSpace = (p) => call(ST + 'unlink_moodle_space', { course: p.course, ...(p.modified ? { modified: p.modified } : {}) });

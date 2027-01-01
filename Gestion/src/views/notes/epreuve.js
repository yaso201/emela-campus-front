/** Épreuves — ce que l'écran dit et envoie (S1, MANDAT-39 lot 7). Fonctions pures, tenues par `s1-evaluations.mjs`. */

/** Le serveur rend « 9:00:00 » : l'écran montre et ressaisit « 09:00 ». */
export function heure(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? ''));
  return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
}
export const jour = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso ?? '')) ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');
export const horaire = (e) => jour(e.schedule_date) + ' · ' + (heure(e.from_time) || '—') + ' – ' + (heure(e.to_time) || '—');

/** Le nom d'une salle, d'un enseignant ; à défaut de liste lue, son identifiant. Rien de posé : « — ». */
export const nomSalle = (id, choix) => (id ? (choix?.rooms || []).find((r) => r.room === id)?.room_name || id : '—');
export const nomSurveillant = (id, choix) => (id ? (choix?.instructors || []).find((i) => i.instructor === id)?.instructor_name || id : '—');

/** L'épreuve à l'écran. L'état de sa séance vient de sa lecture ; la liste ne montre pas toujours l'épreuve ouverte (un autre semestre). */
export const epreuveComplete = (detail, ligne) => (detail ? {
  has_linked_schedule: ligne?.has_linked_schedule ?? ('source_course_schedule' in detail ? !!detail.source_course_schedule : undefined),
  ...detail,
  custom_planning_status: detail.linked_schedule?.custom_planning_status ?? ligne?.custom_planning_status,
  custom_status: detail.linked_schedule?.custom_status ?? ligne?.custom_status,
  student_count: (detail.students || []).length,
} : null);

/** Une valeur en place que la liste n'offre plus (un enseignant parti) reste choisie : elle ne s'efface pas seule. */
const avecCourante = (options, id) => (id && !options.some((o) => o.value === id) ? [...options, { value: id, label: id + ' (absent de la liste)' }] : options);

/** Le calendrier de l'épreuve, aux champs de `CharpenteForm`. Le module ne change pas : il porte la filière et les candidats. */
export function champsCalendrier(e, choix, types, modalites) {
  return [
    { key: 'module', label: 'Module', fixed: true, initial: e.course + ' — ' + (e.course_name || '') },
    { key: 'schedule_date', label: 'Date', type: 'date', required: true, initial: String(e.schedule_date || '').slice(0, 10) },
    { key: 'from_time', label: 'De', type: 'time', required: true, initial: heure(e.from_time) },
    { key: 'to_time', label: 'À', type: 'time', required: true, initial: heure(e.to_time),
      live: (f) => (f.from_time && f.to_time && f.to_time <= f.from_time ? { text: 'L’heure de fin vient après l’heure de début.', tone: 'error' } : null) },
    { key: 'room', label: 'Salle', type: 'select', aucun: 'Sans salle', initial: e.room || '',
      options: avecCourante((choix.rooms || []).map((r) => ({ value: r.room, label: r.room_name || r.room })), e.room) },
    { key: 'examiner', label: 'Surveillant (enseignant)', type: 'select', aucun: 'Sans surveillant', initial: e.examiner || '',
      options: avecCourante((choix.instructors || []).map((i) => ({ value: i.instructor, label: i.instructor_name || i.instructor })), e.examiner) },
    { key: 'exam_type', label: 'Type d’épreuve', type: 'select', required: true, initial: e.exam_type,
      options: avecCourante(types.map((t) => ({ value: t.v, label: t.l })), e.exam_type) },
    { key: 'exam_modality', label: 'Modalité', type: 'select', required: true, initial: e.exam_modality || '',
      options: avecCourante(modalites.map((m) => ({ value: m, label: m })), e.exam_modality) },
  ];
}
/** Ce que ces champs valent aujourd'hui, à la forme du formulaire : c'est à elle que la saisie se compare. */
export const calendrierEnPlace = (e) => ({ ...e, schedule_date: String(e.schedule_date || '').slice(0, 10), from_time: heure(e.from_time), to_time: heure(e.to_time) });

/** S2 — MANDAT-41, lot 3 (DEC-393) : ce qui déplace l'épreuve, donc sa séance quand elle en a une. */
const PLACE = ['schedule_date', 'from_time', 'to_time', 'room'];
export const deplace = (values) => PLACE.some((c) => c in (values || {}));
export const avertissementSeance = (e) => (e.has_linked_schedule
  ? 'La date, les heures et la salle sont aussi celles de la séance du planning : elle suit. Si elle est publiée, les inscrits sont prévenus.'
  : 'Seul le registre des épreuves change : personne n’est prévenu.');
/** Une liaison d'avant la règle : l'épreuve et sa séance ne sont pas au même endroit. */
export const ecartSeance = (e) => {
  const s = e?.linked_schedule;
  return s && !s.in_step ? 'L’épreuve est inscrite au ' + horaire(e) + ', sa séance au ' + horaire(s) + (s.room_name ? ', ' + s.room_name : '') + '. Les étudiants lisent la séance.' : '';
};
/** Ce qu'a fait l'enregistrement, lu dans la réponse du serveur. */
export const phraseDeplacement = (schedule) => {
  if (!schedule?.moved) return '';
  if (!schedule.published) return ' La séance suit ; elle n’est pas publiée, personne n’est prévenu.';
  const n = schedule.notified;
  return ' La séance suit. ' + (n ? n + (n > 1 ? ' personnes sont prévenues.' : ' personne est prévenue.') : 'Personne n’a été prévenu.');
};

/** Ce que le serveur a fait de chaque étudiant choisi. */
export function phraseInscription(out, nom = (s) => s) {
  const de = (statut) => (out?.rows || []).filter((r) => r.status === statut).map((r) => nom(r.student));
  const [ajoutes, deja, hors] = [de('added'), de('already_listed'), de('not_in_program')];
  const dire = (l, un, plusieurs) => (l.length ? l.join(', ') + ' ' + (l.length > 1 ? plusieurs : un) + '.' : '');
  return {
    ajoutes: ajoutes.length,
    fait: ajoutes.length > 5 ? ajoutes.length + ' étudiants sont inscrits à l’épreuve.' : dire(ajoutes, 'est inscrit à l’épreuve', 'sont inscrits à l’épreuve'),
    reste: [dire(deja, 'y figurait déjà', 'y figuraient déjà'),
      dire(hors, 'n’a pas été ajouté : aucune inscription au programme de l’épreuve', 'n’ont pas été ajoutés : aucune inscription au programme de l’épreuve')].filter(Boolean).join(' '),
  };
}

/** Sous le nom : le matricule, le statut s'il n'est pas « Actif », et l'année d'une inscription passée. */
export const precisionsCandidat = (c) => [c.student,
  c.academic_status && c.academic_status !== 'ACT' ? c.academic_status_label || c.academic_status : '',
  c.enrolled_this_year ? '' : 'inscrit en ' + c.enrolled_year + ', pas cette année'].filter(Boolean).join(' · ');

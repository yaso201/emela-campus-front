<template>
  <!-- S1 — MANDAT-40, lot 17 (T4-12) : ce que le serveur sait du créneau, avant l'enregistrement. Un confort : la garde
       reste la vérification du serveur à l'enregistrement. -->
  <div v-if="lignes.length || erreur" class="flex flex-col gap-2" aria-live="polite" data-seance="controles">
    <StateBanner v-for="c in conflits" :key="c.cle" variant="warning" compact :lead="c.lead" :text="c.text" />
    <StateBanner v-if="erreur" variant="warning" compact lead="Vérification incomplète." :text="erreur" />
    <ul v-if="faits.length" class="rounded-sm-ln border border-ln-gray-200 bg-ln-gray-50 px-3 py-2 text-body-sm text-ln-gray-700">
      <li v-for="f in faits" :key="f.cle" :class="f.alerte ? 'font-semibold text-ln-warning' : ''">{{ f.text }}</li>
    </ul>
  </div>
</template>

<script setup>
/**
 * Les trois lectures d'une séance en cours de saisie : le conflit NOMMÉ (`check_schedule_conflicts`), la journée de
 * l'enseignant (`get_instructor_day_load`), les heures du module (`get_module_planning_summary`). La séance qu'on modifie
 * ne compte pas contre elle-même.
 *
 * S2 — MANDAT-41, lot 2 (DEC-389) : les heures se comptent par GROUPE. Ce composant dit au formulaire ce que le serveur
 * refuserait (`bloque`, une phrase) et le groupe au-delà du plan (`supplement`, une phrase), qui se confirme. Une séance
 * modifiée sans rien ajouter à son groupe ne bloque jamais : le serveur ne la recontrôle pas non plus.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { StateBanner } from '../../components/index.js';
import { checkScheduleConflicts, getInstructorDayLoad, getModulePlanningSummary } from '../../api/planning.js';

const props = defineProps({
  seance: { type: Object, required: true },        // { student_group, instructor, room, schedule_date, from_time, to_time, course, custom_session_type }
  exclude: { type: String, default: null },        // la séance modifiée
  noms: { type: Object, default: () => ({}) },     // identifiant → nom (enseignants, salles)
  delai: { type: Number, default: 350 },
});
const emit = defineEmits(['verdict']);

const hm = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) + ' h' + (m[2] === '00' ? '' : ' ' + m[2]) : '—'; };
const minutes = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const duree = (s) => (s && minutes(s.to_time) > minutes(s.from_time) && minutes(s.from_time) !== null ? (minutes(s.to_time) - minutes(s.from_time)) / 60 : 0);
const h = (n) => String(Math.round(n * 100) / 100).replace('.', ',') + ' h';
const jour = (d) => (d || '').slice(0, 10).split('-').reverse().join('/');

const nom = (id) => props.noms[id] || id;
const lus = ref({ conflits: null, journee: null, module: null });
const erreur = ref('');
const dejaPris = (p) => (p.count >= p.group_size ? 'Tous les étudiants du groupe sont déjà' : p.count + ' étudiant' + (p.count > 1 ? 's' : '') + ' du groupe ' + (p.count > 1 ? 'sont' : 'est') + ' déjà')
  + ' en « ' + p.course_name + ' » (' + p.student_group + ') de ' + hm(p.from_time) + ' à ' + hm(p.to_time) + '. Rien ne bloque l’enregistrement : choisissez un autre créneau.';
const creneau = computed(() => !!(props.seance.schedule_date && duree(props.seance)));

const AXES = [['student_group', 'le groupe'], ['instructor', 'l’enseignant'], ['room', 'la salle']];
// Une séance gêne souvent sur plusieurs axes à la fois : elle ne se dit qu'une fois.
const conflits = computed(() => {
  if (!creneau.value || !lus.value.conflits) return [];
  const par = new Map();
  for (const [axe, qui] of AXES) for (const s of lus.value.conflits.conflicts?.[axe] || []) par.set(s.name, { s, qui: [...(par.get(s.name)?.qui || []), qui] });
  return [...par.values()].map(({ s, qui }) => ({ cle: s.name, lead: 'Créneau déjà pris pour ' + qui.join(' et ') + '.',
    text: [s.course, 'groupe ' + s.student_group, hm(s.from_time) + ' à ' + hm(s.to_time), nom(s.room), nom(s.instructor)].filter(Boolean).join(' · ')
      + '. Le serveur refusera le chevauchement.' }));
});

// La part du groupe, pour ce type de séance : rendue par le serveur, qui compte comme à l'enregistrement.
const ligne = computed(() => (lus.value.module?.by_type || []).find((x) => x.session_type === props.seance.custom_session_type) || null);
const part = computed(() => ligne.value?.group || null);
const nomDuGroupe = computed(() => part.value?.student_group_name || props.seance.student_group);
const enumerer = (mots) => (mots.length > 1 ? mots.slice(0, -1).join(', ') + ' ou ' : '') + mots[mots.length - 1];
const verdict = computed(() => {
  const s = props.seance;
  const g = part.value;
  const rien = { bloque: '', supplement: '' };
  if (!g) return rien;
  const memes = ['student_group', 'course', 'custom_session_type'].every((k) => s.avant?.[k] === s[k]);
  if (memes && duree(s) <= duree(s.avant)) return rien;
  if (g.type_accepted === false) {
    return { ...rien, bloque: '« ' + nomDuGroupe.value + ' » est un groupe de type ' + g.group_type + ' : une séance de ' + s.custom_session_type + ' se pose sur un groupe de type ' + enumerer(g.accepted_types) + '.' };
  }
  if (!g.allocated_hours) return { ...rien, bloque: 'Le module ne prévoit aucune heure de ' + s.custom_session_type + '.' };
  if (duree(s) > g.remaining_hours + 0.001) return { ...rien, bloque: 'Cette séance demande ' + h(duree(s)) + ' : c’est plus que ce qui reste au groupe.' };
  if (g.extra && !memes) {
    const n = ligne.value.expected_groups;
    return { ...rien, supplement: 'Le plan prévoit ' + n + ' groupe' + (n > 1 ? 's' : '') + ' de ' + s.custom_session_type + ', déjà servi' + (n > 1 ? 's' : '') + '. « ' + nomDuGroupe.value + ' » serait un groupe supplémentaire.' };
  }
  return rien;
});
// Sur ses mots, pas sur l'objet : le formulaire rend un objet `seance` neuf à chaque rendu, et l'un relançait l'autre sans fin.
watch(() => verdict.value.bloque + '|' + verdict.value.supplement, () => emit('verdict', verdict.value), { immediate: true });

const faits = computed(() => {
  const s = props.seance;
  const out = [];
  const fete = lus.value.conflits?.holiday;      // S2 — MANDAT-41, lot 16 : le calendrier le sait ; rien n'interdit la séance
  if (fete) out.push({ cle: 'ferie', alerte: true, text: 'Le ' + jour(s.schedule_date) + ' est férié : ' + fete + '.' });
  // Lot 35 : un groupe de TD et sa promotion, ce sont les mêmes étudiants. Le contrôle des conflits compare des groupes ; ceci se dit, et ne bloque pas.
  for (const p of lus.value.conflits?.shared_students || []) out.push({ cle: 'etudiants' + p.name, alerte: true, text: dejaPris(p) });
  const j = lus.value.journee;
  if (j) {
    const sienne = (j.sessions || []).find((x) => x.name === props.exclude);
    const autres = Math.max(0, j.hours - duree(sienne));
    const nombre = (j.sessions || []).length + (j.sessions_out_of_scope || 0) - (sienne ? 1 : 0);
    out.push({ cle: 'journee', text: nom(j.instructor) + ' le ' + jour(j.day) + ' : ' + (nombre ? h(autres) + ' en ' + nombre + ' séance' + (nombre > 1 ? 's' : '') : 'aucune autre séance')
      + (duree(s) ? ' ; ' + h(autres + duree(s)) + ' avec celle-ci.' : '.') });
  }
  const g = part.value;
  if (g) {
    out.push({ cle: 'module', alerte: !!verdict.value.bloque,
      text: s.custom_session_type + ' de « ' + nomDuGroupe.value + ' » : placé ' + h(g.placed_hours) + ', prévu ' + h(g.allocated_hours) + ', reste ' + h(g.remaining_hours) + '.' });
    if (verdict.value.bloque) out.push({ cle: 'refus', alerte: true, text: verdict.value.bloque });
    if (g.type_accepted === null) out.push({ cle: 'type', alerte: true, text: 'Le groupe « ' + nomDuGroupe.value + ' » n’a pas de type : donnez-le-lui à l’écran Groupes, une séance de ' + s.custom_session_type + ' attend un groupe ' + enumerer(g.accepted_types) + '.' });
  }
  return out;
});
const lignes = computed(() => [...conflits.value, ...faits.value]);

// Chaque lecture suit ses propres champs ; une réponse dépassée ne gagne pas, et rien ne part à chaque frappe.
const suites = {};
const minuteurs = {};
function suivre(cle, champs, lire) {
  watch(() => champs().join('|'), () => {
    clearTimeout(minuteurs[cle]);
    const moi = suites[cle] = (suites[cle] || 0) + 1;
    lus.value = { ...lus.value, [cle]: null };
    const appel = lire();
    if (!appel) return;
    minuteurs[cle] = setTimeout(async () => {
      try {
        const lu = await appel();
        if (moi === suites[cle]) { lus.value = { ...lus.value, [cle]: lu }; if (cle === 'conflits') erreur.value = ''; }
      } catch (e) {
        if (moi === suites[cle] && cle === 'conflits') erreur.value = 'Les conflits ne se lisent pas (' + (e.message || 'sans réponse') + '). Le serveur les vérifiera à l’enregistrement.';
      }
    }, props.delai);
  }, { immediate: true });
}
const s = () => props.seance;
suivre('conflits', () => [s().schedule_date, s().from_time, s().to_time, s().student_group, s().instructor, s().room], () => (creneau.value && (s().student_group || s().instructor || s().room)
  ? () => checkScheduleConflicts({ schedule_date: s().schedule_date, from_time: s().from_time, to_time: s().to_time, exclude: props.exclude,
    student_group: s().student_group || null, instructor: s().instructor || null, room: s().room || null }) : null));
suivre('journee', () => [s().instructor, s().schedule_date], () => (s().instructor && s().schedule_date
  ? () => getInstructorDayLoad({ instructor: s().instructor, day: s().schedule_date }) : null));
suivre('module', () => [s().course, s().student_group], () => (s().course && s().student_group
  ? () => getModulePlanningSummary({ course: s().course, student_group: s().student_group, exclude: props.exclude }) : null));
onBeforeUnmount(() => { Object.values(minuteurs).forEach(clearTimeout); Object.keys(suites).forEach((k) => { suites[k] += 1; }); });
</script>

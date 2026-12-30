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

const hm = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) + ' h' + (m[2] === '00' ? '' : ' ' + m[2]) : '—'; };
const minutes = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const duree = (s) => (s && minutes(s.to_time) > minutes(s.from_time) && minutes(s.from_time) !== null ? (minutes(s.to_time) - minutes(s.from_time)) / 60 : 0);
const h = (n) => String(Math.round(n * 100) / 100).replace('.', ',') + ' h';
const jour = (d) => (d || '').slice(0, 10).split('-').reverse().join('/');

const nom = (id) => props.noms[id] || id;
const lus = ref({ conflits: null, journee: null, module: null });
const erreur = ref('');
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

const faits = computed(() => {
  const s = props.seance;
  const out = [];
  const j = lus.value.journee;
  if (j) {
    const sienne = (j.sessions || []).find((x) => x.name === props.exclude);
    const autres = Math.max(0, j.hours - duree(sienne));
    const nombre = (j.sessions || []).length + (j.sessions_out_of_scope || 0) - (sienne ? 1 : 0);
    out.push({ cle: 'journee', text: nom(j.instructor) + ' le ' + jour(j.day) + ' : ' + (nombre ? h(autres) + ' en ' + nombre + ' séance' + (nombre > 1 ? 's' : '') : 'aucune autre séance')
      + (duree(s) ? ' ; ' + h(autres + duree(s)) + ' avec celle-ci.' : '.') });
  }
  const m = lus.value.module;
  const t = m && (m.by_type || []).find((x) => x.session_type === s.custom_session_type);
  if (t) {
    // Une séance déjà posée compte dans « planifiées » : on la retire si elle est de ce module et de ce type.
    const deja = props.exclude && s.avant && s.avant.course === s.course && s.avant.custom_session_type === s.custom_session_type ? duree(s.avant) : 0;
    const planifiees = Math.max(0, t.planned_hours - deja);
    const reste = t.allocated_hours - planifiees;
    out.push({ cle: 'module', alerte: duree(s) > reste + 0.001,
      text: s.custom_session_type + ' du module, tous groupes confondus : ' + h(planifiees) + ' planifiées sur ' + h(t.allocated_hours) + ' ; '
        + (reste > 0 ? 'reste ' + h(reste) : 'il n’en reste pas') + '.' + (duree(s) > reste + 0.001 ? ' Le serveur refusera cette séance.' : '') });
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
suivre('module', () => [s().course], () => (s().course ? () => getModulePlanningSummary({ course: s().course }) : null));
onBeforeUnmount(() => { Object.values(minuteurs).forEach(clearTimeout); Object.keys(suites).forEach((k) => { suites[k] += 1; }); });
</script>

// S2 — MANDAT-42, lot 4 (Q-39-17, Q-39-18) — « Faire l'appel » : l'enseignant de la séance, titulaire ou remplaçant.
// Serveur : `portal_app.api.attendance.roll_call`. L'écran relit après chaque acte : rien ne s'y devine.
import { computed, onBeforeUnmount, ref } from 'vue';
import { callAttendanceApi } from './api.js';

export const ETATS = {
  a_venir: 'À venir', a_ouvrir: 'À ouvrir', en_cours: 'Appel ouvert', terminee: 'Terminé', passee: 'Appel non fait', annulee: 'Annulée',
};
export const STATUTS = { Present: 'Présent', Absent: 'Absent', Leave: 'Congé' };

/** Combien de secondes avant de relire : quand le carré change, et au plus tard toutes les dix secondes. */
export const avantRelecture = (carre) => Math.max(1, Math.min(10, Number(carre?.reste ?? 10) + 1));

/** Le carré, en image : le SVG du serveur ne passe jamais pour du HTML. */
export const imageDuCarre = (svg) => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '');

export function compter(groupe = []) {
  const combien = (s) => groupe.filter((e) => e.statut === s).length;
  return { total: groupe.length, presents: combien('Present'), conges: combien('Leave'), restent: groupe.filter((e) => !e.statut).length };
}

export function useAppel() {
  const seances = ref(null);
  const appel = ref(null);
  const loading = ref(false);
  const error = ref('');
  const busy = ref(false);
  const message = ref(null); // { ton: 'succes' | 'refus', texte }
  const compte = computed(() => compter(appel.value?.groupe));
  let minuterie = null;
  let ouverte = '';

  async function lireLesSeances() {
    loading.value = !seances.value;
    error.value = '';
    try {
      seances.value = await callAttendanceApi('portal_app.api.attendance.roll_call.list_my_sessions');
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function lireLAppel(schedule, { discret = false } = {}) {
    clearTimeout(minuterie);
    ouverte = schedule;
    if (!discret) { loading.value = !appel.value; error.value = ''; }
    try {
      const lu = await callAttendanceApi('portal_app.api.attendance.roll_call.get_roll_call', { schedule_name: schedule });
      if (ouverte !== schedule) return;
      appel.value = lu;
      error.value = '';
      if (lu.carre) minuterie = setTimeout(() => lireLAppel(schedule, { discret: true }), avantRelecture(lu.carre) * 1000);
    } catch (e) {
      if (ouverte !== schedule) return;
      error.value = e.message; // un carré périmé ne reste pas à l'écran : la relecture se redemande
      appel.value = null;
    } finally {
      loading.value = false;
    }
  }

  /** Un acte, sa phrase, puis la relecture. Rend vrai s'il a abouti. */
  async function agir(schedule, acte, phrase) {
    if (busy.value) return false;
    busy.value = true;
    message.value = null;
    try {
      const rendu = await acte();
      if (rendu?.status === 'error') throw new Error(rendu.message);
      message.value = { ton: 'succes', texte: phrase(rendu) };
      return true;
    } catch (e) {
      message.value = { ton: 'refus', texte: e.message };
      return false;
    } finally {
      await lireLAppel(schedule, { discret: true });
      busy.value = false;
    }
  }

  const ouvrir = (schedule) => agir(schedule, () => callAttendanceApi('portal_app.api.attendance.campus_services.open_attendance_qr_session', { schedule_name: schedule }),
    () => 'Appel ouvert : affichez le carré à la classe.');
  const marquer = (schedule, e, present) => agir(schedule,
    () => callAttendanceApi('portal_app.api.attendance.roll_call.mark_student', { schedule_name: schedule, student: e.student, present: present ? 1 : 0 }),
    () => (present ? `${e.student_name} : présent.` : `${e.student_name} : présence retirée.`));
  const terminer = (schedule) => agir(schedule, () => callAttendanceApi('portal_app.api.attendance.roll_call.close_roll_call', { schedule_name: schedule }),
    (r) => `Appel terminé. ${ditTotaux(r)}.`);

  const produire = (schedule) => agir(schedule, () => callAttendanceApi('attendance_app.lanem_attendance.api.attendance_pdf.generate_attendance_pdf',
    { attendance_session: appel.value.seance.presence, generation_source: 'User' }), () => 'La feuille de présence est produite.');

  function fermer() { clearTimeout(minuterie); ouverte = ''; appel.value = null; message.value = null; error.value = ''; }
  onBeforeUnmount(() => { clearTimeout(minuterie); ouverte = ''; });
  return { seances, appel, compte, loading, error, busy, message, lireLesSeances, lireLAppel, ouvrir, marquer, terminer, produire, fermer };
}

const accord = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`; // 0 et 1 au singulier
export const ditTotaux = (t) => [accord(t.present, 'présent'), accord(t.absent, 'absent'), ...(t.leave ? [`${t.leave} en congé`] : [])].join(', ');

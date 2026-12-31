// S1 — MANDAT-40, lot 32 : les blocages financiers à la forme du serveur, avec leur mémoire.
const refuser = (m) => { throw Object.assign(new Error(m), { status: 417 }); };
const le = (jours) => new Date(Date.now() - jours * 86400000).toISOString().slice(0, 10) + ' 06:00:00';
const bloc = (n, jours, palier) => ({ name: 'BLK-2027-0' + n, fee: 'FRAIS-2027-00' + n, since: le(jours),
  reason: `Impayé depuis ${jours + (palier === 3 ? 45 : 30)} jours (palier ${palier}) -- frais FRAIS-2027-00${n}` });
const etudiant = (n, student_name, reste, blocks, plus = {}) => ({ student: 'ETU-2027-00' + n, student_name, program_label: 'Licence Informatique et systèmes',
  academic_status: 'ACT', academic_status_label: 'Actif', outstanding_amount: reste, synced_at: le(1), since: blocks[0].since,
  moodle_closed: true, moodle_kept_closed_by: null, blocks, ...plus });

let lignes = [
  etudiant(41, 'Awa Sossa', 350000, [bloc(41, 38, 3), bloc(42, 9, 2)]),
  etudiant(43, 'Koffi Dossou', 125000, [bloc(43, 12, 2)], { moodle_closed: false }),
  etudiant(44, 'Mariam Bio', 480000, [bloc(44, 7, 3)], { academic_status: 'COA', academic_status_label: 'Congé académique', moodle_kept_closed_by: 'status' }),
];
const dans = (jours) => new Date(Date.now() + jours * 86400000).toISOString().slice(0, 10);
let derogations = [{ student: 'ETU-2027-0045', student_name: 'Yao Agossou', program_label: 'Licence Génie civil', until: dans(12),
  reason: 'Échéancier signé', by: 'Comptabilité', on: le(18).slice(0, 10) }];
export const listerBlocages = () => ({ count: lignes.length, students: lignes, derogations });
export function leverBlocages({ student_id, reason, until }) {
  if (!(reason || '').trim()) refuser("Une dérogation se motive : l'étudiant reçoit ce motif.");
  if (!until) refuser('Une dérogation a une date de fin : choisissez-la.');
  if (until <= dans(0)) refuser("La date de fin doit être après aujourd'hui.");
  if (until > dans(366)) refuser('Une dérogation dure un an au plus.');
  const x = lignes.find((l) => l.student === student_id);
  const qui = x || derogations.find((d) => d.student === student_id);
  lignes = lignes.filter((l) => l.student !== student_id);
  derogations = [...derogations.filter((d) => d.student !== student_id), { student: student_id, student_name: qui.student_name,
    program_label: qui.program_label, until, reason: reason.trim(), by: 'Comptabilité', on: dans(0) }].sort((a, b) => a.until.localeCompare(b.until));
  return { status: 'unblocked', student_id, blocks_resolved: x ? x.blocks.length : 0, notified: true, until, moodle_status: x?.moodle_kept_closed_by ? 'kept_closed' : 'reactivated' };
}

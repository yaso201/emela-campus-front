// S1 — MANDAT-40, lot 32 : ce que l'écran dit d'un blocage financier, avant et après sa levée.
export const jour = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');
export const montant = (n) => (Number(n) > 0 ? Math.round(Number(n)).toLocaleString('fr-FR') + ' F CFA' : 'non communiqué');

const AUTRE = { status: 'le statut de l’étudiant le ferme aussi', sanction: 'une sanction disciplinaire en cours le ferme aussi' };

/** Ce que la levée fera de l'accès Moodle. */
export function effetMoodle(l) {
  if (l.moodle_kept_closed_by) return 'Moodle reste fermé : ' + (AUTRE[l.moodle_kept_closed_by] || 'une autre cause le ferme aussi') + '.';
  return l.moodle_closed ? 'Moodle se rouvre.' : 'Moodle n’était pas fermé pour ces frais.';
}

// S2 — MANDAT-42, lot 7 (DEC-394, Q-40-23) : une dérogation a une date de fin, d'un an au plus.
const DUREE_MAX = 366;
const local = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const dans = (jours, base = new Date()) => { const d = new Date(base); d.setDate(d.getDate() + jours); return local(d); };
export const bornes = (base) => ({ min: dans(1, base), max: dans(DUREE_MAX, base) });
/** Pourquoi la date ne va pas ; vide si elle va. */
export function erreurDate(jusqu, base) {
  const { min, max } = bornes(base);
  if (!jusqu) return 'Choisissez la date de fin.';
  if (jusqu < min) return 'La date de fin doit être après aujourd’hui.';
  return jusqu > max ? 'Une dérogation dure un an au plus.' : '';
}

const ROUVERT = ['reactivated', 'exists', 'restored', 'created']; // ce que rend `services/lms/moodle.py` quand l'accès est ouvert
/** La phrase d'une date changée : rien n'était bloqué, seule la fin a bougé. */
export const dateChangee = (d, out) => ({ phrase: `La dérogation de ${d.student_name} court jusqu’au ${jour(out.until)}.`
  + (out.notified ? ' L’étudiant est prévenu.' : ' L’étudiant n’a pas de compte : prévenez-le.'), suite: '' });

/** La phrase du résultat, et si une suite reste à donner : Moodle peut ne pas avoir répondu, le blocage est levé quand même. */
export function resultat(l, out) {
  const n = out.blocks_resolved;
  const fait = (n > 1 ? `Les ${n} blocages de ${l.student_name} sont levés.` : `Le blocage de ${l.student_name} est levé.`)
    + (out.until ? ` Aucun nouveau blocage jusqu’au ${jour(out.until)}.` : '') + (out.notified ? ' L’étudiant est prévenu.' : ' L’étudiant n’a pas de compte : prévenez-le.');
  if (!l.moodle_closed && !l.moodle_kept_closed_by) return { phrase: fait, suite: '' };
  if (out.moodle_status === 'kept_closed') return { phrase: fait + ' ' + effetMoodle({ ...l, moodle_kept_closed_by: l.moodle_kept_closed_by || 'autre' }), suite: '' };
  if (ROUVERT.includes(out.moodle_status)) return { phrase: fait + ' Moodle est rouvert.', suite: '' };
  return { phrase: fait, suite: 'Moodle n’a pas confirmé la réouverture : prévenez l’administration technique, ce blocage n’est plus dans la liste.' };
}

const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Chercher dans ce qui est affiché : nom, matricule ou filière, sans les accents. */
export const filtrer = (lignes, mots) => {
  const m = plat(mots).trim();
  return m ? lignes.filter((l) => plat([l.student_name, l.student, l.program_label].join(' ')).includes(m)) : lignes;
};

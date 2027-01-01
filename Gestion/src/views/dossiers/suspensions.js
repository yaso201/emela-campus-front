// suspensions — les phrases du panneau (S1, MANDAT-40, lot 23), tirées des lignes de `discipline.py`.
const jour = (v) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : '—');
const qui = (s) => s.student_name || s.student;
/** Une reprise fixée par l'appel remplace le terme prononcé. */
const terme = (s) => (['Confirmée', 'Réformée'].includes(s.appeal_decision) && s.resume_end) || s.period_end;

export const ligneActive = (s) => ({ name: s.name, qui: qui(s), pourquoi: 'jusqu’au ' + jour(terme(s)) });
export const ligneFermee = (s) => ({ name: s.name, qui: qui(s),
  pourquoi: s.appealed_on && !s.appeal_decision ? 'Appel déposé le ' + jour(s.appealed_on) + ' : la sanction est suspendue. L’accès Moodle se rouvre avec l’appel ; s’il est resté fermé, rouvrez-le ici.'
    : 'Période finie le ' + jour(terme(s)) + ', l’accès est resté fermé.' });

/** Moyennes de module — ce que l'écran montre et envoie (S1, MANDAT-39 lot 7). Le moteur propose, une personne valide. */

const vide = (v) => v === null || v === undefined || v === '';
export const num = (v) => (vide(v) ? '—' : String(v).replace('.', ','));
const nombre = (v) => (vide(v) ? null : Number(String(v).trim().replace(',', '.')));
const centiemes = (v) => Math.round(nombre(v) * 100); // le serveur juge l'écart au centième (DEC-358)

/** La saisie de départ : la moyenne déjà validée, sinon la proposition ; jamais une case cochée d'office. */
export const saisiesInitiales = (rows) => Object.fromEntries((rows || []).map((r) => [r.student, {
  choisi: false,
  moyenne: num(r.current?.module_average ?? r.proposed_average).replace('—', ''),
  motif: r.current?.adjustment_reason || '',
}]));

/** De 0 à 20, deux décimales au plus : au-delà, l'arrondi du serveur et celui de l'écran pourraient différer. */
export const moyenneValable = (v) => /^\d{1,2}([.,]\d{1,2})?$/.test(String(v ?? '').trim()) && nombre(v) <= 20;

/** Un motif est dû quand la proposition est incomplète ou que la moyenne s'en écarte : la règle du serveur. */
export const motifRequis = (row, moyenne) => row.status !== 'complete' || vide(row.proposed_average)
  || (moyenneValable(moyenne) && centiemes(moyenne) !== centiemes(row.proposed_average));

/** Pourquoi une ligne cochée ne part pas ; '' quand elle est prête. */
export function manque(row, saisie) {
  if (!moyenneValable(saisie.moyenne)) return 'une moyenne de 0 à 20';
  return motifRequis(row, saisie.moyenne) && !saisie.motif.trim() ? 'un motif' : '';
}

const choisies = (rows, saisies) => (rows || []).filter((r) => !r.locked_reason && saisies[r.student]?.choisi);
export const decisions = (rows, saisies) => choisies(rows, saisies).map((r) => {
  const s = saisies[r.student];
  return { student: r.student, module_average: nombre(s.moyenne), ...(motifRequis(r, s.moyenne) ? { reason: s.motif.trim() } : {}) };
});
export const incompletes = (rows, saisies) => choisies(rows, saisies).filter((r) => manque(r, saisies[r.student]));

/** « Tout cocher » ne prend que ce qui attend et se valide sans rien ajouter : complet, ouvert, pas encore validé, sans correction accordée (lot 33 : la
 *  proposition ne la porte pas, la valider telle quelle l'effacerait). */
export const aCocher = (rows) => (rows || []).filter((r) => r.status === 'complete' && !vide(r.proposed_average) && !r.locked_reason && !r.current && !r.corrections?.length);

const COMPOSANTES = { CC: 'contrôle continu', TP: 'travaux pratiques', PJ: 'projet', DE: 'examen final' };
export const composante = (c) => COMPOSANTES[c] || c;

/** S2 — MANDAT-41, lot 33 : ce qu'un enseignant a demandé et que la scolarité a accordé ; la moyenne ne le porte pas encore. */
export const corrections = (row) => (row.corrections || []).map((c) => composante(c.component) + ', ' + num(c.previous) + ' → ' + num(c.granted)).join(' ; ');
export const motifDeCorrection = (row) => 'Correction accordée : ' + corrections(row) + '.';
/** Reprendre la correction : la moyenne que le calcul donne avec elle (rien si une composante manque), et son motif. La personne valide ensuite. */
export const reprendre = (row, saisie) => ({ ...saisie, choisi: true, moyenne: vide(row.corrected_average) ? saisie.moyenne : num(row.corrected_average), motif: motifDeCorrection(row) });

/** Une composante manquante, comme le serveur la nomme : sa modalité et son poids. */
export const manquante = (m) => (m.modality || composante(m.component)) + (m.weight_percent ? ' (' + num(m.weight_percent) + ' %)' : '');

/** Les composantes qui manquent à TOUT le groupe : elles n'ont pas été notées, personne n'était absent. */
export function jamaisNotees(rows) {
  if (!rows?.length) return [];
  return rows[0].missing.filter((m) => rows.every((r) => r.missing.some((x) => x.modality === m.modality))).map(manquante);
}

/** Sous une proposition incomplète : ce qui manque, et les deux lectures du règlement. */
export function variantes(row) {
  if (row.status === 'complete' || !row.variants) return '';
  const { if_unjustified: nj, if_excused: ex } = row.variants;
  return 'Si l’absence n’est pas justifiée : ' + num(nj) + '. Si elle est excusée : ' + (vide(ex) ? 'épreuve de remplacement, pas de calcul' : num(ex)) + '.';
}

export function etatModule(m) {
  const n = m.corrections?.length || 0;   // lot 33 : une correction accordée passe devant le compte des moyennes
  if (n) return { status: 'a_decider', statusLabel: n + (n > 1 ? ' corrections à reporter' : ' correction à reporter') };
  if (m.student_count && m.validated_count >= m.student_count) return { status: 'valide', statusLabel: 'toutes validées' };
  return { status: 'propose', statusLabel: m.validated_count + ' validée' + (m.validated_count > 1 ? 's' : '') + ' sur ' + m.student_count };
}

export function phraseValidation(out, nom = (s) => s) {
  const ok = (out?.rows || []).filter((r) => r.status === 'validated');
  const absents = (out?.rows || []).filter((r) => r.status === 'not_in_roster').map((r) => nom(r.student));
  return {
    fait: ok.length ? (ok.length > 1 ? ok.length + ' moyennes validées' : 'La moyenne de ' + nom(ok[0].student) + ' est validée') + ' ; les résultats d’UE sont recalculés.' : '',
    reste: absents.length ? absents.join(', ') + (absents.length > 1 ? ' ne sont plus dans le groupe' : ' n’est plus dans le groupe') + ' : rien n’a été écrit.' : '',
  };
}

/** S2 — MANDAT-41, lot 8 : de combien la moyenne validée s'écarte du calcul ; '' quand il n'y a rien à comparer. */
export function ecart(r) {
  if (vide(r.proposed_average)) return '';
  const e = centiemes(r.module_average) - centiemes(r.proposed_average);
  return e ? (e > 0 ? '+' : '−') + num((Math.abs(e) / 100).toFixed(2)) : '';
}
const plat = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const filtrer = (rows, texte) => {
  const mots = plat(texte).split(/\s+/).filter(Boolean);
  return (rows || []).filter((r) => { const t = plat([r.student_name, r.student, r.course_name, r.module_code].join(' ')); return mots.every((m) => t.includes(m)); });
};

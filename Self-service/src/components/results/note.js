// S2 — MANDAT-41, lot 22 : une note se lit à deux décimales, celles sur lesquelles le seuil se juge (DEC-358). Au dixième, une unité
// à 11,96 se lisait « 12,0 », et non validée.
export const virgule = (n, decimales = 2) => Number(n).toFixed(decimales).replace('.', ',');
export function noteSur20(note) {
  return note === null || note === undefined || note === '' || Number.isNaN(Number(note)) ? '—' : `${virgule(note)} /20`;
}

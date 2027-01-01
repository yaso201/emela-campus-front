/**
 * S2 — MANDAT-41, lot 16 : une soixantaine de refus du serveur portent la référence de leur règle dans nos registres (« DEC-370 (2) »,
 * « DC-P4-2 », « D-GEL-SEMESTER-RESULT-01 »). Elle sert à qui écrit le logiciel ; la scolarité n'a rien à en faire. La phrase reste celle
 * du serveur, sans ces codes. L'article du règlement (« Art. 18.5 ») et le nom d'un document restent : ils se cherchent, ils se lisent.
 */
const CODE = '(?:DEC-\\d{3}(?:-[A-Z]\\d*)?|DC-[A-Z]{1,2}\\d?-\\d+|NRM-\\d{3}|INV-[A-Z]{3,}|V-LEARN-[A-Z0-9-]+|D-[A-Z]{2,}(?:-[A-Z0-9]+)+|RUN-\\d{2})(?![\\w-])(?:\\s?\\(\\d\\))?';
const PORTE = new RegExp(CODE);
const PARENTHESE = /\s*\(((?:[^()]|\([^()]*\))*)\)/g;
const EN_TETE = new RegExp('(^|[.!?]\\s+)' + CODE + '\\s+[—–:]\\s+(\\S)', 'g');
const RENVOI = new RegExp('\\s*\\bR[ée]f\\.?\\s*:?\\s*' + CODE + '\\.?', 'g');

export function sansReferences(phrase) {
  return String(phrase || '')
    .replace(PARENTHESE, (tout, dedans) => {
      if (!PORTE.test(dedans)) return tout;
      const reste = dedans.split(/\s*[,;]\s*|\s+[—–]\s+/).filter((m) => m && !PORTE.test(m) && !/^[A-Z]{1,3}$/.test(m));
      return reste.length ? ' (' + reste.join(', ') + ')' : '';
    })
    .replace(EN_TETE, (_, avant, lettre) => avant + lettre.toUpperCase())
    .replace(RENVOI, '')
    .replace(/\s+([.,])/g, '$1')
    .trim();
}

// S2 — MANDAT-41, lot 5 : les décisions du jury et les statuts qu'elles donnent, en clair. Les codes sont ceux du serveur ; les libellés, ceux du
// règlement (Art. 33.1 à 33.8), les mêmes que sur le procès-verbal.
export const DECISIONS = { APD: 'Admission de plein droit', PIN: 'Passage avec indulgence', PRE: 'Passage avec reliquats', PCO: 'Passage conditionnel',
  RED: 'Redoublement', EXC: 'Exclusion', REO: 'Réorientation', COA: 'Congé académique' };
export const STATUTS = { ACT: 'Actif', RED: 'Redoublant', PCO: 'Passage conditionnel', REO: 'Réorienté', COA: 'Congé académique', EXC: 'Exclu', DIP: 'Diplômé',
  DEM: 'Démissionnaire' };
/** Un code que la table ne connaît pas se lit tel quel : il ne disparaît pas. */
export const enMots = (table, code) => table[code] || code || '';

// S2 — MANDAT-41, lot 29 (Art. 37.2, 37.3) : ce que la demande de congé doit porter en plus. Le serveur juge ; l'écran le demande avant le refus.
export const aujourdhui = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** `form.from_date` passé : la date de l'événement. `open.second_leave` : la force majeure. */
export const complements = (form, open, jour = aujourdhui()) => ({
  evenement: Boolean(form.from_date) && form.from_date < jour,
  forceMajeure: Boolean(open?.second_leave),
});

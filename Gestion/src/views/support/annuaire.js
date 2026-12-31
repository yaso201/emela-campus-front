// S2 — MANDAT-41, lot 7 (D27) : ce que l'écran dit d'un service de l'annuaire du support, et ce qui part au serveur. Les règles sont au serveur.
export const TOUS = 'Tous';
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
export const DELAIS = [[0, 'Aucun délai annoncé'], [24, 'Un jour (24 h)'], [48, 'Deux jours (48 h)'], [72, 'Trois jours (72 h)'], [120, 'Cinq jours (120 h)'], [168, 'Une semaine (168 h)']];
/** Un délai déjà réglé autrement reste au choix : l'écran ne le change pas en silence. */
export const delaisPour = (h) => (DELAIS.some(([v]) => v === h) ? DELAIS : [...DELAIS, [h, h + ' h']].sort((a, b) => a[0] - b[0]));
export const delaiDit = (h) => (h ? `${h} h` : 'Aucun');

export const libelleRole = (lu, r) => (lu.roles || []).find((x) => x.value === r)?.label || r;
/** Personne ne tient aucun des rôles du service : une demande y attendrait sans fin. */
export const sansRepondant = (lu, roles) => roles.length > 0 && !roles.some((r) => (lu.roles || []).find((x) => x.value === r)?.people);

export const lireServices = (lu) => (lu?.services || []).map((s) => ({ ...s, qui: s.roles.map((r) => libelleRole(lu, r)).join(', '), aQui: s.audience.includes(TOUS) ? 'Tout le monde' : s.audience.join(', '),
  delai: delaiDit(s.response_sla_hours), pill: s.is_active ? 'valide' : 'echue', etat: s.is_active ? 'Proposé' : 'Fermé', seul: s.is_active && sansRepondant(lu, s.roles),
  enCours: s.open_requests ? pluriel(s.open_requests, 'demande à traiter', 'demandes à traiter') : '' }));

export const saisieDe = (lu, s) => ({ label: s?.label || '', description: s?.description || '', response_sla_hours: s ? s.response_sla_hours : 48, is_active: s ? s.is_active : true,
  roles: lu.roles.map((r) => ({ ...r, choisi: !!s?.roles.includes(r.value) })), audience: lu.audiences.map((a) => ({ value: a, label: a === TOUS ? 'Tout le monde' : a, choisi: !!s?.audience.includes(a) })) });
const choisis = (l) => l.filter((x) => x.choisi).map((x) => x.value);
export const valeursDe = (f) => ({ label: f.label.trim(), description: f.description.trim(), response_sla_hours: Number(f.response_sla_hours), is_active: f.is_active ? 1 : 0, roles: choisis(f.roles), audience: choisis(f.audience).includes(TOUS) ? [TOUS] : choisis(f.audience) });
export const complet = (f) => { const v = valeursDe(f); return !!(v.label && v.description && v.roles.length && v.audience.length); };
/** Ce que la personne doit savoir avant d'enregistrer. */
export function avertissement(lu, f, s) {
  const v = valeursDe(f);
  if (sansRepondant(lu, v.roles)) return 'Personne ne tient ce rôle aujourd’hui : les demandes attendraient. Donnez-le à quelqu’un dans « Administration ».';
  if (s?.is_active && !f.is_active) return 'Le service ne sera plus proposé.' + (s.open_requests ? (s.open_requests > 1 ? ` Ses ${s.open_requests} demandes à traiter restent` : ' Sa demande à traiter reste') + ' à qui y répond.' : '');
  return '';
}

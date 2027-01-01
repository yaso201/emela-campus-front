// S2 — MANDAT-41, lot 7 (D27) : ce que l'écran dit d'un blocage de l'espace (`messaging.notifications.get_my_blocks`), et le geste qui le lève.

/** Le serveur nomme l'adresse du geste : écrire à un service (`/support?type=…`), ou une page de l'espace. */
export function geste(b) {
  const chemin = String(b.action_url || '').replace(/^\/app-emela/, '');
  const [page, params] = chemin.split('?');
  if (!b.is_active || !page || page === '/') return null;
  const type = page === '/support' && new URLSearchParams(params || '').get('type');
  return type ? { ecrire: type } : { vers: chemin };
}

/** `date` met une date en français : la page donne la sienne. */
export const lireBlocages = (blocs, date) => (blocs || []).map((b) => ({ cle: b.name, titre: b.kind_label, motif: b.reason, actif: !!b.is_active, libelle: b.action_label, geste: geste(b),
  quand: b.is_active ? (b.activated_at ? 'Depuis le ' + date(b.activated_at) : '') : b.resolved_at ? 'Levé le ' + date(b.resolved_at) : 'Levé' }));

export const delaiAnnonce = (service) => (service?.response_sla_hours ? `Réponse sous ${service.response_sla_hours} h. ` : '') + 'Vous serez averti de la réponse.';

/** S1 — MANDAT-39, lot 18 — simulacre de `get_user_roles_detail`, à la forme du serveur. */
export function detailDesRoles(p, porteurs, catalogue) {
  const h = porteurs.find((x) => x.user === p.target_user);
  if (!h) throw Object.assign(new Error('Compte introuvable : ' + p.target_user + '.'), { status: 417 });
  const annulee = h.scope_report.origin === 'annulée par un cumul';
  return {
    user: h.user, state: { roles: h.roles, scopes: h.scope_report.programs || [] },
    roles: h.roles.map((r) => catalogue.find((c) => c.role === r)).filter(Boolean),
    other_roles: h.roles.filter((r) => !catalogue.some((c) => c.role === r)),
    scope_report: { ...h.scope_report, programs: annulee ? null : h.scope_report.programs, dormant_links: annulee ? h.scope_report.programs || [] : [] },
    current_warnings: annulee ? [{ code: 'W-CLOISONNEMENT', message: 'CE CUMUL ANNULE LE CLOISONNEMENT : cette personne verra TOUTES les filières.' }] : [],
    anomalies: h.scope_report.origin === 'nulle' ? [{ type: 'portee_nulle', message: 'Rôle cloisonné sans portée liée : cette personne ne voit rien. Armer une portée, ou retirer le rôle.' }] : [],
  };
}

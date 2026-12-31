/** S2 — MANDAT-42, lot 7 (D19) — ce que l'écran « Services du portail » demande, et ce qu'il dit. */
/** Un seul choix : chaque public, puis tous ensemble. */
const publics = (audiences) => [...audiences, { value: audiences.map((a) => a.value).sort().join(','), label: audiences.map((a) => a.label).join(' et ') }];
export const lePublic = (choix) => String(choix || '').split(',').filter(Boolean);
export function champs({ audiences, icons }, x = {}) {
  return [
    { key: 'service_name', label: 'Nom', required: true, initial: x.service_name, placeholder: 'Bibliothèque', hint: 'Le titre de la tuile.' },
    { key: 'target_url', label: 'Adresse', required: true, initial: x.target_url, placeholder: 'https://', hint: 'Un site en « https:// », ou une page de l’espace qui commence par « /app-emela/ ».' },
    { key: 'description', label: 'Description', initial: x.description },
    { key: 'audience', label: 'Pour qui', type: 'select', required: true, options: publics(audiences), initial: (x.audience || []).join(',') },
    { key: 'icon', label: 'Image', type: 'select', required: true, options: icons, initial: x.icon },
    { key: 'display_order', label: 'Ordre', type: 'number', min: 0, initial: x.display_order ?? 50, hint: 'Le plus petit s’affiche d’abord.' },
  ];
}
export const pourQui = (x, audiences) => (x.audience.length ? audiences.filter((a) => x.audience.includes(a.value)).map((a) => a.label).join(' et ') : 'Tous les comptes');
export const groupes = (items) => [
  { cle: 'ouverts', titre: 'Sur l’accueil', items: items.filter((x) => x.is_active) },
  { cle: 'retires', titre: 'Retirés', items: items.filter((x) => !x.is_active) },
].filter((g) => g.items.length);
export const ditFait = (x, neuf) => ({ variant: 'success', lead: x.is_active ? (neuf ? 'Service ajouté.' : 'Service enregistré.') : 'Service retiré.',
  text: `« ${x.service_name} » ${x.is_active ? 'paraît' : 'ne paraît plus'} sur l’accueil.` });

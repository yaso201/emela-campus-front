/** L'écran « Établissement » : ce qui se lit, ce qui se modifie, ce qui se pose à la création. */
const COORDONNEES = [
  { key: 'phone_no', label: 'Téléphone', type: 'tel', placeholder: '+229 01 00 00 00 00' },
  { key: 'email', label: 'Adresse électronique', type: 'email' },
  { key: 'website', label: 'Site web', type: 'url', placeholder: 'https://…' },
  { key: 'tax_id', label: 'Identifiant fiscal (IFU)' },
  { key: 'registration_details', label: 'Agrément et registre du commerce' },
  { key: 'date_of_establishment', label: 'Date de création', type: 'date' },
];

export function champsEtablissement(school) {
  if (school) return COORDONNEES.map((c) => ({ ...c, initial: school[c.key] ?? '' }));
  return [
    { key: 'company_name', label: 'Nom de l’établissement', required: true },
    { key: 'abbr', label: 'Sigle', required: true, placeholder: 'Ex. ULN', hint: 'De 2 à 10 lettres ou chiffres. Il termine le nom de chaque département.' },
  ];
}

const jour = (v) => (v ? v.split('-').reverse().join('/') : v);
export function lignesEtablissement(s) {
  if (!s) return [];
  return [
    { label: 'Nom', value: s.company_name }, { label: 'Sigle', value: s.abbr },
    { label: 'Pays', value: s.country === 'Benin' ? 'Bénin' : s.country }, { label: 'Devise', value: s.default_currency },
    ...COORDONNEES.map((c) => ({ key: c.key, label: c.label, value: c.type === 'date' ? jour(s[c.key]) : s[c.key] })),
  ];
}

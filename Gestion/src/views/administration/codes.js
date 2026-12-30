/** S1 — MANDAT-39, lot 19 — les codes des filières, comparés à l'admission et au site (DEC-207) : le campus fait foi, rien ne
 *  se corrige d'ici. */
export const SOURCES = [{ key: 'admission', nom: 'l’admission', titre: 'Admission' }, { key: 'site', nom: 'le site public', titre: 'Site public' }];
export const DERNIERS = 20;

/** Le dernier rapport de chaque source, ou `null` si elle n'a jamais été comparée dans les rapports lus. */
export const parSource = (rapports) => SOURCES.map((s) => ({ ...s, rapport: (rapports || []).find((r) => r.source === s.key) || null }));

const ETATS = {
  OK: ['valide', 'Identiques'], Divergent: ['anomalie', 'Écarts'],
  'Source injoignable': ['incomplete', 'Pas de réponse'], 'Source non configurée': ['brouillon', 'Non reliée'],
};
export const etat = (r) => { const [ton, texte] = (r && ETATS[r.status]) || ['brouillon', r ? r.status : 'Jamais comparé']; return { ton, texte }; };

export function phrase(s) {
  const r = s.rapport;
  if (!r) return 'Aucune comparaison avec ' + s.nom + '.';
  const n = r.divergences.length;
  if (r.status === 'OK') return 'Les ' + r.campus_codes_count + ' codes du campus sont ceux de ' + s.nom + '.';
  if (r.status === 'Divergent') return n + (n > 1 ? ' codes diffèrent' : ' code diffère') + ' entre le campus et ' + s.nom + '. Rien n’a été corrigé.';
  if (r.status === 'Source injoignable') return 'Pas de réponse à la dernière comparaison : on ne sait pas si les codes sont les mêmes.';
  if (r.status === 'Source non configurée') return 'L’adresse de cette source n’est pas posée sur ce serveur : rien n’est comparé. L’administration technique la pose.';
  return r.status;
}
export const sens = (d, s) => (d.divergence_type === 'manquant_distant' ? 'Actif au campus, absent de ' + s.nom
  : d.divergence_type === 'inconnu_campus' ? 'Présent chez ' + s.nom + ', inconnu ou fermé au campus' : d.detail);

/** L'issue d'une comparaison : deux sources non reliées ne sont pas un « tout va bien ». */
export function issue(rendus) {
  const de = (st) => rendus.filter((r) => r.status === st).length;
  if (de('Divergent')) return { ok: false, text: 'Des codes diffèrent : voyez les écarts ci-dessous.' };
  if (de('Source injoignable')) return { ok: false, text: 'Une source n’a pas répondu.' };
  if (!de('OK')) return { ok: false, text: 'Aucune source n’est reliée : rien n’a été comparé.' };
  return { ok: true, text: de('OK') === rendus.length ? 'Les codes sont les mêmes partout.' : 'Les codes sont les mêmes pour la source reliée ; l’autre n’est pas comparée.' };
}
export function momentLu(v) {
  const d = new Date(String(v || '').replace(' ', 'T').slice(0, 19));
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

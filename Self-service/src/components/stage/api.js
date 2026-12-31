// S1 — MANDAT-40, lot 25 : les appels des pages du stage. Un refus se dit par le décodage commun (`utils/refus.js`).
import { fetchWithRefusal, isRefusalPayload, readPayload, refusFromPayload } from '@/utils/refus.js';

const JETON = () => ({ 'X-Frappe-CSRF-Token': window.csrf_token || '', Accept: 'application/json' });

async function envoyer(methode, corps, entetes = {}) {
  const reponse = await fetchWithRefusal(`/api/method/${methode}`, {
    method: 'POST', credentials: 'same-origin', headers: { ...JETON(), ...entetes }, body: corps,
  });
  const lu = await readPayload(reponse);
  if (!reponse.ok || isRefusalPayload(lu)) throw refusFromPayload(reponse.status, lu);
  return lu.message ?? lu;
}

const appeler = (methode, params = {}) => envoyer(methode, new URLSearchParams(params).toString(),
  { 'Content-Type': 'application/x-www-form-urlencoded' });

export const lireStagesSuivis = () => appeler('internship_app.api.suivi.list_my_tutored_internships');
export const signerEtudiant = (stage, signature) => appeler('internship_app.api.convention.sign_convention_student',
  { internship_name: stage, signature_text: signature });
export const signerTuteur = (stage) => appeler('internship_app.api.convention.sign_convention_academic_tutor',
  { internship_name: stage });

/** Le rapport : le fichier d'abord (privé), puis le dépôt, qui le rattache au stage. */
export async function deposerRapport(stage, fichier) {
  const corps = new FormData();
  corps.append('file', fichier, fichier.name);
  corps.append('is_private', '1');
  const depose = await envoyer('upload_file', corps);
  if (!depose?.file_url) throw new Error('Le fichier n’a pas pu être envoyé. Réessayez.');
  return appeler('internship_app.api.lifecycle.submit_final_report', { internship_name: stage, attachment: depose.file_url });
}

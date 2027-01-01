// S2 — MANDAT-42, lot 3 (DEC-390) — « Partage de mes pièces » : ce que l'étudiant montre, à qui, jusqu'à quand.
// Serveur : `portal_app.api.identity.document_sharing`. L'écran relit toujours après un acte : rien ne s'y devine.
import { ref } from 'vue';
import { callApi, formatDate } from '@/composables/useDemarche';
import { fetchWithRefusal, refusFromResponse } from '@/utils/refus.js';

export function usePartage() {
  const data = ref(null);
  const loading = ref(false);
  const error = ref('');
  const busy = ref(false);
  const message = ref(null); // { ton: 'succes' | 'refus', texte }

  async function load() {
    loading.value = !data.value;
    error.value = '';
    try {
      data.value = await callApi('portal_app.api.identity.document_sharing.get_my_shares');
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  /** Un acte, sa phrase, puis la relecture. Rend vrai s'il a abouti. */
  async function agir(acte, phrase) {
    if (busy.value) return false;
    busy.value = true;
    message.value = null;
    try {
      const rendu = await acte();
      message.value = { ton: 'succes', texte: phrase(rendu) };
      await load();
      return true;
    } catch (e) {
      message.value = { ton: 'refus', texte: e.message };
      return false;
    } finally {
      busy.value = false;
    }
  }

  const partager = (v) => agir(() => callApi('portal_app.api.identity.document_sharing.share_document', v),
    (r) => `Le lien et le code sont partis à ${v.adresse}. Le partage s’arrête le ${formatDate(r.fin)}.`);
  const accepter = (d, duree) => agir(() => callApi('portal_app.api.identity.document_sharing.answer_request', { partage: d.name, accepte: 1, duree_jours: duree }),
    (r) => `${d.organisme} peut lire votre pièce jusqu’au ${formatDate(r.fin)}.`);
  const refuser = (d) => agir(() => callApi('portal_app.api.identity.document_sharing.answer_request', { partage: d.name, accepte: 0 }),
    () => `Demande refusée : ${d.organisme} ne verra pas votre pièce.`);
  const retirer = (p) => agir(() => callApi('portal_app.api.identity.document_sharing.withdraw_share', { partage: p.name }),
    () => `Partage retiré : ${p.organisme} ne peut plus lire votre pièce.`);
  const telecharger = (piece) => agir(() => prendreLePdf(piece.document_uuid), () => 'Votre PDF est téléchargé. Donnez ce fichier, tel quel : lui seul se dira « identique ».');

  return { data, loading, error, busy, message, load, partager, accepter, refuser, retirer, telecharger };
}

async function prendreLePdf(uuid) {
  const reponse = await fetchWithRefusal('/api/method/portal_app.api.identity.document_sharing.download_my_document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Frappe-CSRF-Token': window.csrf_token || '', Accept: 'application/json' },
    body: new URLSearchParams({ document_uuid: uuid }).toString(),
    credentials: 'same-origin',
  });
  if (!reponse.ok) throw await refusFromResponse(reponse);
  const nom = (/filename="?([^";]+)/.exec(reponse.headers.get('Content-Disposition') || '') || [])[1] || 'piece.pdf';
  const url = URL.createObjectURL(await reponse.blob());
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Où en est un partage, en une ligne. */
export function ditPartage(p) {
  if (p.statut === 'Actif') return `Ouvert jusqu’au ${formatDate(p.fin)}`;
  if (p.statut === 'Retiré') return `Retiré le ${formatDate(p.retire_le)}`;
  if (p.statut === 'Échu') return `Terminé le ${formatDate(p.fin)}`;
  if (p.statut === 'Refusé') return `Demande refusée le ${formatDate(p.repondu_le)}`;
  return 'Demande restée sans réponse';
}
export const nomPiece = (p) => (p.periode ? `${p.type_label} (${p.periode})` : p.type_label);
export const complet = (v) => Boolean(v.document_uuid && v.organisme.trim() && v.personne.trim() && v.adresse.trim() && v.motif.trim() && v.duree_jours);

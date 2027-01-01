import { ref } from 'vue';
import { fetchWithRefusal, refusFromResponse } from '@/utils/refus.js';

const BASE = '/api/method/portal_app.api.eval_api';

async function unwrap(response) {
  // MANDAT-24 (E5) : une phrase française par le décodage commun, jamais la trace ni « HTTP n ».
  if (!response.ok) throw await refusFromResponse(response);

  const json = await response.json();
  return json.message !== undefined ? json.message : json;
}

async function callApi(methodName, params = {}) {
  const formData = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      formData.append(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  });

  const response = await fetchWithRefusal(`${BASE}.${methodName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Frappe-CSRF-Token': window.csrf_token || '',
      Accept: 'application/json',
    },
    body: formData.toString(),
    credentials: 'same-origin',
  });

  return unwrap(response);
}

// S2 — MANDAT-41, lot 34 : un module tenu par plusieurs enseignants ouvre une évaluation du module, puis une par enseignant (D03 § 6.3).
/** « Réseau », et de quoi parle l'évaluation : l'enseignement de quelqu'un, ou le module dans son ensemble. */
export const sujet = (c) => (c?.subject ? c.subject.charAt(0).toUpperCase() + c.subject.slice(1) : '');
export const moment = (c) => ({ 'Intermédiaire': 'En cours de module', Finale: 'En fin de module' }[c?.campaign_type] || '');
/** Ce que l'étudiant ne peut pas faire tant qu'il n'a pas répondu. Le serveur dit s'il est bloqué. */
export const consequence = (c) => (!c?.is_blocked || c.completion_status === 'Soumise' ? ''
  : c.campaign_type === 'Finale' ? 'Sans votre réponse, vos résultats restent fermés.' : 'Sans votre réponse, l’accès à vos ressources reste limité.');

export function useEvals() {
  const campaigns = ref([]);
  const error = ref(null);
  const loading = ref(false);
  const questionnaireLoading = ref(false);
  const submitting = ref(false);

  async function loadCampaigns() {
    loading.value = true;
    error.value = null;
    try {
      const payload = await callApi('get_my_evaluations');
      campaigns.value = payload?.campaigns || [];
      return campaigns.value;
    } catch (err) {
      error.value = err;
      campaigns.value = [];
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function loadQuestionnaire(campaignName) {
    questionnaireLoading.value = true;
    try {
      return await callApi('get_questionnaire', { campaign_name: campaignName });
    } finally {
      questionnaireLoading.value = false;
    }
  }

  async function submitResponse(campaignName, answers) {
    submitting.value = true;
    try {
      return await callApi('submit_evaluation_response', {
        campaign_name: campaignName,
        answers,
      });
    } finally {
      submitting.value = false;
    }
  }

  return {
    campaigns,
    error,
    loading,
    questionnaireLoading,
    submitting,
    loadCampaigns,
    loadQuestionnaire,
    submitResponse,
  };
}

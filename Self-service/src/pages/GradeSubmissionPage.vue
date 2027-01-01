<script setup>
// GradeSubmissionPage — Soumission de notes (Zone B écriture)
// NRM-011 à NRM-020 — Soumission, brouillon, deadline
// DEC-INSTR-02 (2 endpoints JSON/CSV) · DEC-INSTR-03 (sélection groupe)
// Réf : D10-NRM-Enseignant.md §3
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import { Download, Upload, Save, Send, AlertTriangle, Clock, CheckCircle, FilePen } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import BlockError from '@/components/ui/BlockError.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { composante, etatDe, lireListe, note, phraseHorsModule, phraseSansNote, seCorrigeParDemande } from '@/components/results/suiviNotes.js'; // S2 — MANDAT-41, lots 8 et 21 : les statuts du serveur
import GradeModificationModal from '@/components/ui/GradeModificationModal.vue';
// MANDAT-24 (E5, X1) : chaque échec se dit en une phrase française par le décodage commun — un refus 417 de la
// soumission garde la phrase du serveur (jamais « HTTP 417 »), le réseau coupé n'affiche pas « Failed to fetch ».
import { fetchWithRefusal, refusFromResponse } from '@/utils/refus.js';

const route = useRoute();
const courseId = ref(route.params.course);
const courseName = ref('');

// Sélection groupe et composante (DEC-INSTR-03)
const groups = ref([]);
const selectedGroup = ref('');
const selectedComponent = ref('CC');
// S2 — MANDAT-41, lot 21 : les composantes de la maquette, avec leur poids, dès que le serveur les a rendues ; les quatre sinon.
const composantes = ref(['CC', 'TP', 'PJ', 'DE'].map((c) => ({ component: c })));
// La dernière saisie de ce groupe pour cette composante : brouillon, partie au contrôle, ou renvoyée avec son motif.
const saisie = ref(null);
const horsModule = ref([]); // S2 — MANDAT-41, lot 40 : du groupe, pas du module ; le serveur les nomme
const fait = ref('');
const groupsLoading = ref(false);
const groupsError = ref(null);

// Liste de classe
const students = ref([]);
const grades = ref({});
const deadline = ref(null);
const loading = ref(false);
const error = ref(null);

// Soumissions
const submissions = ref([]);
const saving = ref(false);
const submitting = ref(false);

// Demandes de modification (DEC-INSTR-05)
const modRequests = ref([]);
const showConfirmModal = ref(false);
const showModModal = ref(false);
const modTarget = ref(null);

// Import CSV
const csvImportError = ref(null);
const csvImporting = ref(false);

onMounted(() => {
  loadGroups();
  loadSubmissions();
  loadModRequests();
});

async function loadGroups() {
  groupsLoading.value = true;
  groupsError.value = null;
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.instructor_api.list_my_groups_for_course',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    const json = await response.json();
    groups.value = json.message || [];

    // Sélection automatique si un seul groupe
    if (groups.value.length === 1) {
      selectedGroup.value = groups.value[0].name;
      await loadClassList();
    }
  } catch (err) {
    groupsError.value = err.message;
  } finally {
    groupsLoading.value = false;
  }
}

async function loadClassList() {
  if (!selectedGroup.value) return;
  loading.value = true;
  error.value = null;
  fait.value = '';
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);
    formData.append('student_group', selectedGroup.value);
    formData.append('evaluation_component', selectedComponent.value);

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_submission_api.get_class_roster',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    const json = await response.json();
    const data = json.message;
    courseName.value = data.course_name;
    deadline.value = data.submission_deadline;
    const lue = lireListe(data);
    students.value = lue.etudiants;
    grades.value = lue.notes;
    saisie.value = lue.saisie;
    horsModule.value = data.not_enrolled || [];
    if (lue.composantes.length) composantes.value = lue.composantes;
    // Le module n'a pas cette composante : la première des siennes.
    if (lue.composantes.length && !lue.composantes.some((c) => c.component === selectedComponent.value)) {
      selectedComponent.value = lue.composantes[0].component;
      await loadClassList();
    }
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function loadSubmissions() {
  const formData = new URLSearchParams();
  formData.append('course', courseId.value);

  try {
    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_submission_api.get_my_grade_submissions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    const json = await response.json();
    submissions.value = json.message?.submissions || [];
  } catch {
    // Ne pas bloquer l'affichage si les soumissions échouent à charger
  }
}

// Revue adversariale (lot 7, A-7) : le serveur accepte la saisie jusqu'à la fin du jour limite (`today > deadline`) ;
// `new Date('AAAA-MM-JJ') < new Date()` fermait la saisie dès le matin de ce jour. La comparaison se fait au jour.
const isDeadlinePassed = computed(() => {
  if (!deadline.value) return false;
  const jour = new Date();
  const aujourdHui = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, '0')}-${String(jour.getDate()).padStart(2, '0')}`;
  return aujourdHui > String(deadline.value).slice(0, 10);
});

const deadlineFormatted = computed(() => {
  if (!deadline.value) return '';
  // S2 — MANDAT-41, lot 21 : un jour, sans heure (« à 00:00 » fermait la saisie un jour trop tôt aux yeux de l'enseignant).
  return new Date(String(deadline.value).slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
});

const hasDraftData = computed(() => {
  return Object.values(grades.value).some((g) => g !== '');
});

// Partie au contrôle, la saisie se relit sans se modifier : une correction se demande.
const partie = computed(() => seCorrigeParDemande(saisie.value?.status));
const fermee = computed(() => isDeadlinePassed.value || partie.value);
const sansNote = computed(() => (partie.value ? students.value.filter((s) => (grades.value[s.student_id] ?? '') === '').map((s) => s.student_name) : []));

const canSubmit = computed(() => {
  if (fermee.value) return false;
  return students.value.every((s) => {
    const grade = parseFloat(grades.value[s.student_id]);
    return !isNaN(grade) && grade >= 0 && grade <= 20;
  });
});

function _gradePayload() {
  return JSON.stringify(
    Object.entries(grades.value).map(([student_id, grade]) => ({
      student: student_id,
      proposed_grade: grade !== '' ? parseFloat(grade) : null,
    }))
  );
}

async function saveDraft() {
  saving.value = true;
  error.value = null;
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);
    formData.append('student_group', selectedGroup.value);
    formData.append('evaluation_component', selectedComponent.value);
    formData.append('action', 'save_draft');
    formData.append('grades', _gradePayload());

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_submission_api.submit_grades',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    await loadClassList();
    await loadSubmissions();
    if (!error.value) fait.value = 'Brouillon enregistré. Les notes vous attendent ici ; la scolarité ne les voit pas encore.';
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = false;
  }
}

function openConfirmModal() {
  if (!canSubmit.value) return;
  showConfirmModal.value = true;
}

async function submitGrades() {
  showConfirmModal.value = false;
  if (!canSubmit.value) return;
  submitting.value = true;
  error.value = null;
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);
    formData.append('student_group', selectedGroup.value);
    formData.append('evaluation_component', selectedComponent.value);
    formData.append('action', 'submit');
    formData.append('grades', _gradePayload());

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_submission_api.submit_grades',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    await loadClassList();
    await loadSubmissions();
    if (!error.value) fait.value = 'Notes soumises. La scolarité les contrôle.';
  } catch (err) {
    error.value = err.message;
  } finally {
    submitting.value = false;
  }
}

async function loadModRequests() {
  const formData = new URLSearchParams();
  formData.append('course', courseId.value);
  try {
    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_modification_api.get_my_modification_requests',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );
    if (!response.ok) return;
    const json = await response.json();
    // S2 — MANDAT-41, lot 33 : le serveur rend `{ requests }` ; la page attendait une liste, et l'encadré ne s'affichait jamais.
    modRequests.value = json.message?.requests || [];
  } catch {
    // Ne pas bloquer l'affichage
  }
}

function openModModal(sub) {
  modTarget.value = sub;
  showModModal.value = true;
}

async function onModSubmitted() {
  await loadModRequests();
  fait.value = 'Demande envoyée. La scolarité vous répond ; sa décision se lit ici et dans vos notifications.';
}

async function downloadCsv() {
  try {
    const formData = new URLSearchParams();
    formData.append('course', courseId.value);
    formData.append('student_group', selectedGroup.value);
    formData.append('evaluation_component', selectedComponent.value);

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_submission_api.download_class_list',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Frappe-CSRF-Token': window.csrf_token || '',
          'Accept': 'application/json',
        },
        body: formData.toString(),
        credentials: 'same-origin',
      },
    );

    if (!response.ok) throw await refusFromResponse(response);
    const json = await response.json();
    const { filename, content } = json.message;

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'notes.csv';
    link.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    error.value = err.message;
  }
}

async function importCsv(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  csvImporting.value = true;
  csvImportError.value = null;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const csvContent = e.target.result;
      const formData = new URLSearchParams();
      formData.append('course', courseId.value);
      formData.append('student_group', selectedGroup.value);
      formData.append('evaluation_component', selectedComponent.value);
      formData.append('csv_content', csvContent);
      formData.append('action', 'save_draft');

      const response = await fetchWithRefusal(
        '/api/method/portal_app.api.grade_submission_api.import_grades_from_csv',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Frappe-CSRF-Token': window.csrf_token || '',
            'Accept': 'application/json',
          },
          body: formData.toString(),
          credentials: 'same-origin',
        },
      );

      if (!response.ok) throw await refusFromResponse(response);
      const json = await response.json();
      const result = json.message;

      if (!result.ok) {
        csvImportError.value = result.errors.join('\n');
      } else {
        await loadClassList();
        await loadSubmissions();
        if (!error.value) fait.value = 'Fichier importé, en brouillon. Relisez les notes, puis soumettez-les.';
      }
    } catch (err) {
      csvImportError.value = err.message;
    } finally {
      csvImporting.value = false;
      event.target.value = '';
    }
  };
  reader.readAsText(file, 'UTF-8');
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div>
      <!-- MANDAT-14 (P7) : retour à « Mes modules », et les statistiques du même module, par un clic. -->
      <nav class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mb-2" aria-label="Le module">
        <router-link to="/modules" class="text-ln-blue-800 hover:underline min-h-[44px] inline-flex items-center">← Mes modules</router-link>
        <router-link :to="`/modules/${encodeURIComponent(courseId)}/stats`" class="text-ln-blue-800 hover:underline min-h-[44px] inline-flex items-center">Statistiques du module</router-link>
      </nav>
      <h1 class="text-2xl font-bold text-ln-gray-900">Soumettre les notes</h1>
      <p class="text-lg text-ln-gray-700 mt-1">{{ courseName }}</p>

      <!-- Deadline -->
      <div v-if="deadline" class="flex items-center gap-2 mt-3">
        <Clock class="w-4 h-4" :class="isDeadlinePassed ? 'text-ln-error' : 'text-ln-gray-500'" />
        <span class="text-sm" :class="isDeadlinePassed ? 'text-ln-error font-medium' : 'text-ln-gray-600'">
          Date limite : {{ deadlineFormatted }}
          <span v-if="isDeadlinePassed" class="ml-1">(dépassée)</span>
        </span>
      </div>
    </div>

    <!-- Sélection groupe et composante (DEC-INSTR-03) -->
    <div v-if="groupsLoading">
      <BlockSkeleton :lines="2" />
    </div>
    <BlockError
      v-else-if="groupsError"
      title="Impossible de charger les groupes"
      :message="groupsError"
      :retry="loadGroups"
    />
    <Card v-else-if="groups.length === 0" class="py-8">
      <EmptyState label="Vous n'enseignez aucun groupe pour ce module" />
    </Card>
    <Card v-else title="Sélection">
      <div class="flex flex-wrap gap-4 items-end">
        <div class="flex-1 min-w-[200px]">
          <label for="saisie-groupe" class="block text-xs font-semibold text-ln-gray-600 uppercase mb-1">Groupe</label>
          <select
            id="saisie-groupe"
            v-model="selectedGroup"
            class="w-full border border-ln-gray-200 rounded-md-ln py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
            @change="loadClassList"
          >
            <option value="">— Choisir un groupe —</option>
            <option v-for="g in groups" :key="g.name" :value="g.name">
              {{ g.label }} ({{ g.student_count }} {{ g.student_count >= 2 ? 'étudiants' : 'étudiant' }})
            </option>
          </select>
        </div>
        <div>
          <label for="saisie-composante" class="block text-xs font-semibold text-ln-gray-600 uppercase mb-1">Composante</label>
          <select
            id="saisie-composante"
            v-model="selectedComponent"
            class="border border-ln-gray-200 rounded-md-ln py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
            @change="loadClassList"
          >
            <option v-for="c in composantes" :key="c.component" :value="c.component">{{ composante(c.component) }}{{ c.weight_percent ? ` · ${String(c.weight_percent).replace('.', ',')} %` : '' }}</option>
          </select>
        </div>
      </div>
    </Card>

    <!-- Error liste de classe -->
    <BlockError
      v-if="error"
      title="Erreur"
      :message="error"
    />

    <!-- S2 — MANDAT-41, lot 21 : ce qui vient d'être fait, et où en est cette saisie. -->
    <p v-if="fait" role="status" class="flex items-center gap-2 rounded-md-ln border border-ln-success/30 bg-ln-success-bg p-3 text-sm text-ln-gray-900">
      <CheckCircle class="w-4 h-4 flex-shrink-0 text-ln-success" aria-hidden="true" />{{ fait }}
    </p>
    <p v-if="!loading && partie" class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-3 text-sm text-ln-gray-900">
      Ces notes sont parties à la scolarité ({{ etatDe('submission', saisie.status)[1].toLowerCase() }}). Pour les corriger, choisissez « Demander modification » dans « Mes soumissions ».
      <span v-if="sansNote.length" class="mt-1 block">{{ phraseSansNote(sansNote) }}</span>
    </p>
    <div v-else-if="!loading && saisie?.status === 'Rejetée'" role="alert" class="rounded-md-ln border border-ln-warning/40 bg-ln-warning-bg p-3 text-sm text-ln-gray-900">
      <p class="font-semibold">La scolarité vous renvoie ces notes.</p>
      <p class="mt-1">{{ saisie.rejected_reason }}</p>
      <p class="mt-1">Corrigez-les, puis soumettez-les de nouveau.</p>
    </div>

    <p v-if="!loading && selectedGroup && horsModule.length" role="status" class="rounded-md-ln border border-ln-gray-200 bg-ln-gray-50 p-3 text-sm text-ln-gray-900">{{ phraseHorsModule(horsModule) }}</p>

    <!-- Loading liste de classe -->
    <div v-if="loading" class="space-y-4">
      <BlockSkeleton :lines="10" />
    </div>

    <!-- Formulaire (visible quand groupe sélectionné et étudiants chargés) -->
    <div v-else-if="selectedGroup && students.length > 0" class="space-y-6">
      <Card>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr class="border-b border-ln-gray-200">
                <th class="text-left py-3 px-4 text-xs font-semibold text-ln-gray-600 uppercase">Étudiant</th>
                <!-- P24 (PC1B) : l'identifiant de l'étudiant s'intitule « Matricule », jamais « ID ». -->
                <th class="text-left py-3 px-4 text-xs font-semibold text-ln-gray-600 uppercase">Matricule</th>
                <th class="text-center py-3 px-4 text-xs font-semibold text-ln-gray-600 uppercase w-32">Note /20</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="student in students"
                :key="student.student_id"
                class="border-b border-ln-gray-100 last:border-0"
              >
                <td class="py-3 px-4">
                  <!-- MANDAT-14 (P7) : le dossier de l'étudiant (/students/:id) depuis la liste de classe. -->
                  <router-link :to="`/students/${encodeURIComponent(student.student_id)}`"
                               class="font-medium text-ln-blue-800 hover:underline">{{ student.student_name }}</router-link>
                </td>
                <td class="py-3 px-4 text-sm text-ln-gray-500">{{ student.student_id }}</td>
                <td class="py-3 px-4">
                  <!-- MANDAT-14 (lot 6) : chaque champ porte son nom (le placeholder « — » n'en est pas un). -->
                  <input
                    v-model="grades[student.student_id]"
                    :aria-label="`Note de ${student.student_name}`"
                    type="number"
                    min="0"
                    max="20"
                    step="any"
                    :disabled="fermee"
                    class="w-full text-center border border-ln-gray-200 rounded-md-ln py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 focus:border-ln-blue-500 disabled:bg-ln-gray-100 disabled:cursor-not-allowed"
                    placeholder="—"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <!-- Actions -->
      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          :disabled="saving || !hasDraftData || fermee"
          class="inline-flex items-center gap-2 px-4 py-2 border border-ln-gray-200 rounded-md-ln text-sm font-medium text-ln-gray-700 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
          @click="saveDraft"
        >
          <Save class="w-4 h-4" />
          <span v-if="saving">Enregistrement...</span>
          <span v-else>Enregistrer le brouillon</span>
        </button>

        <button
          type="button"
          :disabled="submitting || !canSubmit"
          class="inline-flex items-center gap-2 px-4 py-2 bg-ln-blue-900 text-white rounded-md-ln text-sm font-medium hover:bg-ln-blue-700 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
          @click="openConfirmModal"
        >
          <Send class="w-4 h-4" />
          <span v-if="submitting">Soumission...</span>
          <span v-else>Soumettre les notes</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 px-4 py-2 border border-ln-gray-200 rounded-md-ln text-sm font-medium text-ln-gray-700 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
          @click="downloadCsv"
        >
          <Download class="w-4 h-4" />
          Télécharger CSV
        </button>

        <label class="inline-flex items-center gap-2 px-4 py-2 border border-ln-gray-200 rounded-md-ln text-sm font-medium text-ln-gray-700 hover:bg-ln-gray-50 focus:outline-none cursor-pointer">
          <Upload class="w-4 h-4" />
          <span v-if="csvImporting">Import en cours...</span>
          <span v-else>Importer CSV</span>
          <input
            type="file"
            accept=".csv"
            class="hidden"
            :disabled="csvImporting || fermee"
            @change="importCsv"
          />
        </label>

        <span v-if="isDeadlinePassed" class="flex items-center gap-1 text-sm text-ln-error">
          <AlertTriangle class="w-4 h-4" />
          La date limite est dépassée
        </span>
      </div>

      <!-- Erreurs import CSV -->
      <div v-if="csvImportError" class="p-3 bg-red-50 border border-red-200 rounded-md-ln text-sm text-red-700">
        <p class="font-medium mb-1">Erreurs d'import :</p>
        <pre class="text-xs whitespace-pre-wrap">{{ csvImportError }}</pre>
      </div>
    </div>

    <Card v-else-if="selectedGroup && !error" class="py-8">
      <EmptyState :label="horsModule.length ? 'Aucun étudiant de ce groupe ne suit ce module' : 'Ce groupe n\'a aucun étudiant actif'" />
    </Card>

    <!-- Mes soumissions -->
    <Card title="Mes soumissions" v-if="submissions.length > 0">
      <div class="space-y-3">
        <div
          v-for="sub in submissions"
          :key="sub.name"
          class="flex items-center justify-between py-3 px-4 border border-ln-gray-200 rounded-md-ln"
        >
          <div class="flex items-center gap-3">
            <CheckCircle v-if="seCorrigeParDemande(sub.status)" class="w-5 h-5 text-ln-success" />
            <Save v-else class="w-5 h-5 text-ln-gray-500" />
            <div>
              <div class="font-medium text-ln-gray-900">
                {{ composante(sub.evaluation_component) }}
              </div>
              <div class="text-xs text-ln-gray-500">
                {{ sub.student_group }} · {{ sub.student_count }} {{ sub.student_count >= 2 ? 'étudiants' : 'étudiant' }}
              </div>
              <p v-if="sub.status === 'Rejetée'" class="mt-1 text-sm text-ln-gray-900">{{ sub.rejected_reason || 'La scolarité vous renvoie ces notes.' }}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <StatusBadge
              :status="etatDe('submission', sub.status)[0]"
              :label="etatDe('submission', sub.status)[1]"
            />
            <button
              v-if="seCorrigeParDemande(sub.status)"
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-ln-gray-200 rounded-md text-ln-gray-600 hover:bg-ln-gray-50"
              @click="openModModal(sub)"
            >
              <FilePen class="w-3.5 h-3.5" />
              Demander modification
            </button>
          </div>
        </div>
      </div>
    </Card>

    <!-- Demandes de modification en cours -->
    <Card title="Demandes de modification" v-if="modRequests.length > 0">
      <div class="space-y-2">
        <div
          v-for="req in modRequests"
          :key="req.name"
          class="flex items-center justify-between py-2 px-3 bg-ln-gray-50 rounded-md-ln text-sm"
        >
          <div>
            <span class="font-medium text-ln-gray-900">{{ req.student_name }}</span>
            <span class="text-ln-gray-500 ml-2">
              {{ composante(req.evaluation_component) }} · {{ note(req.current_grade) }} → {{ note(req.requested_grade) }}
            </span>
            <p v-if="req.decision_reason" class="mt-1 text-ln-gray-900">{{ req.decision_reason }}</p>
          </div>
          <StatusBadge
            :status="etatDe('modification_request', req.status)[0]"
            :label="etatDe('modification_request', req.status)[1]"
          />
        </div>
      </div>
    </Card>

    <!-- Modal confirmation soumission -->
    <div
      v-if="showConfirmModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      @click.self="showConfirmModal = false"
    >
      <div class="bg-white rounded-lg border border-ln-gray-200 shadow-elevated max-w-md w-full mx-4 p-6 space-y-4">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-full bg-ln-warning-bg flex items-center justify-center flex-shrink-0">
            <AlertTriangle class="w-5 h-5 text-ln-warning" />
          </div>
          <div>
            <h3 class="text-base font-semibold text-ln-gray-900">Confirmer la soumission</h3>
            <p class="text-sm text-ln-gray-600 mt-1">
              Vous êtes sur le point de soumettre les notes du groupe
              <strong class="text-ln-gray-900">{{ selectedGroup }}</strong>
              ({{ composante(selectedComponent).toLowerCase() }}).
              Ensuite, <strong class="text-ln-gray-900">vous ne les modifiez plus vous-même</strong> : une correction se demande à la scolarité.
            </p>
          </div>
        </div>
        <div class="flex gap-3 justify-end pt-2">
          <button
            type="button"
            class="px-4 py-2 rounded-md border border-ln-gray-200 text-sm font-medium text-ln-gray-700 hover:bg-ln-gray-50 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
            @click="showConfirmModal = false"
          >
            Annuler
          </button>
          <button
            type="button"
            :disabled="submitting"
            class="px-4 py-2 rounded-md bg-ln-blue-900 text-white text-sm font-medium hover:bg-ln-blue-700 focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 disabled:opacity-50"
            @click="submitGrades"
          >
            <span v-if="submitting">Soumission...</span>
            <span v-else>Confirmer et soumettre</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Modal modification de note -->
    <GradeModificationModal
      :is-open="showModModal"
      :course-id="courseId"
      :submission="modTarget"
      @close="showModModal = false"
      @submitted="onModSubmitted"
    />
  </div>
</template>

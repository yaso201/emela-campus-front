<script setup>
// GradeModificationModal — Demande de modification de note (DEC-INSTR-05)
// Réf : D10-NRM-Enseignant.md §4, F-NRM-008/F-NRM-010
import { ref, computed, watch } from 'vue';
import { X, AlertCircle } from 'lucide-vue-next';
import {
  fetchWithRefusal, isRefusalPayload, readPayload, refusFromPayload, refusFromResponse,
} from '@/utils/refus.js';
import { CAS_DE_DEMANDE, composante, manqueALaDemande, note } from '@/components/results/suiviNotes.js';

const props = defineProps({
  isOpen: { type: Boolean, required: true },
  courseId: { type: String, required: true },
  submission: { type: Object, default: null }, // {student_group, evaluation_component, ...}
});

const emit = defineEmits(['close', 'submitted']);

const students = ref([]);
const selectedStudent = ref('');
const requestedGrade = ref('');
const cas = ref(''); // S2 — MANDAT-41, lot 33 (E-41-22) : le formulaire envoyait « Correction », que le serveur refuse à chaque fois
const reason = ref('');
const loading = ref(false);
const rosterLoading = ref(false);
const error = ref('');

const actuelle = computed(() => students.value.find((s) => s.student_id === selectedStudent.value)?.proposed_grade);
const sansNote = computed(() => selectedStudent.value && (actuelle.value === '' || actuelle.value === null || actuelle.value === undefined));
const currentGradeDisplay = computed(() => (!selectedStudent.value ? '—' : sansNote.value ? 'Aucune note envoyée' : note(actuelle.value) + ' / 20'));

const manque = computed(() => manqueALaDemande({
  etudiant: selectedStudent.value, actuelle: actuelle.value, cas: cas.value, demandee: requestedGrade.value, motif: reason.value,
}));
const canSubmit = computed(() => !manque.value && !loading.value);

watch(() => props.isOpen, async (open) => {
  if (!open) { resetForm(); return; }
  if (props.submission) await loadRoster();
});

async function loadRoster() {
  if (!props.submission) return;
  rosterLoading.value = true;
  error.value = '';
  try {
    const formData = new URLSearchParams();
    formData.append('course', props.courseId);
    formData.append('student_group', props.submission.student_group);
    formData.append('evaluation_component', props.submission.evaluation_component);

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
    // MANDAT-24 (E5) : une phrase française par le décodage commun, jamais « HTTP n ».
    if (!response.ok) throw await refusFromResponse(response);
    const json = await response.json();
    students.value = json.message?.students || [];
  } catch (e) {
    error.value = e.message;
  } finally {
    rosterLoading.value = false;
  }
}

async function submit() {
  if (!canSubmit.value) return;
  error.value = '';
  loading.value = true;
  try {
    const formData = new URLSearchParams();
    formData.append('student', selectedStudent.value);
    formData.append('course', props.courseId);
    formData.append('evaluation_component', props.submission?.evaluation_component || '');
    formData.append('current_grade', actuelle.value);
    formData.append('requested_grade', String(requestedGrade.value).replace(',', '.'));
    formData.append('reason', reason.value.trim());
    formData.append('case_type', cas.value);

    const response = await fetchWithRefusal(
      '/api/method/portal_app.api.grade_modification_api.create_grade_modification_request',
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

    // MANDAT-24 (E5) : le refus se dit par le décodage commun (une phrase française, jamais le JSON échappé).
    const data = await readPayload(response);
    if (!response.ok || isRefusalPayload(data)) throw refusFromPayload(response.status, data);

    emit('submitted', data.message);
    emit('close');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  students.value = [];
  selectedStudent.value = '';
  requestedGrade.value = '';
  cas.value = '';
  reason.value = '';
  error.value = '';
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-black/50" @click="$emit('close')" />

      <!-- Panel -->
      <div class="relative bg-white rounded-xl shadow-xl w-full max-w-lg">
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-ln-gray-200">
          <h2 class="text-lg font-semibold text-ln-gray-900">Demander une modification de note</h2>
          <button
            type="button"
            class="p-1.5 text-ln-gray-500 hover:text-ln-gray-600 rounded-md"
            @click="$emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="px-6 py-5 space-y-4">
          <p v-if="submission" class="text-sm text-ln-gray-600">
            <strong>{{ composante(submission.evaluation_component) }}</strong> · {{ submission.student_group }}
          </p>

          <!-- Chargement roster -->
          <div v-if="rosterLoading" class="text-sm text-ln-gray-500 py-2">
            Chargement des étudiants…
          </div>

          <template v-else>
            <!-- Étudiant -->
            <div>
              <label for="demande-etudiant" class="block text-sm font-medium text-ln-gray-700 mb-1.5">Étudiant</label>
              <select
                id="demande-etudiant"
                v-model="selectedStudent"
                class="w-full border border-ln-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
              >
                <option value="">— Choisir un étudiant —</option>
                <option v-for="s in students" :key="s.student_id" :value="s.student_id">
                  {{ s.student_name }} ({{ s.student_id }})
                </option>
              </select>
            </div>

            <!-- Note actuelle -->
            <div>
              <p class="text-sm font-medium text-ln-gray-700 mb-1.5">Note envoyée</p>
              <div class="px-3 py-2 border border-ln-gray-200 rounded-lg bg-ln-gray-50 text-sm text-ln-gray-700">
                {{ currentGradeDisplay }}
              </div>
            </div>

            <!-- Cas : il décide de l'urgence après le jury -->
            <fieldset>
              <legend class="block text-sm font-medium text-ln-gray-700 mb-1.5">Cas</legend>
              <label v-for="c in CAS_DE_DEMANDE" :key="c.valeur" class="flex items-start gap-2 py-1 text-sm text-ln-gray-700">
                <input v-model="cas" type="radio" name="demande-cas" :value="c.valeur" class="mt-1" />
                <span><span class="font-medium text-ln-gray-900">{{ c.valeur }}</span> : {{ c.aide }}</span>
              </label>
            </fieldset>

            <!-- Note demandée -->
            <div>
              <label for="demande-note" class="block text-sm font-medium text-ln-gray-700 mb-1.5">Note demandée</label>
              <input
                id="demande-note"
                v-model="requestedGrade"
                type="text"
                inputmode="decimal"
                placeholder="De 0 à 20"
                class="w-full border border-ln-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25"
              />
            </div>

            <!-- Motif -->
            <div>
              <label for="demande-motif" class="block text-sm font-medium text-ln-gray-700 mb-1.5">Motif</label>
              <textarea
                id="demande-motif"
                v-model="reason"
                rows="3"
                placeholder="Ce qui s’est passé, et où le vérifier"
                class="w-full border border-ln-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 resize-none"
              />
              <p class="mt-1 text-xs text-ln-gray-600" role="status">{{ manque || 'La scolarité décide, et vous prévient.' }}</p>
            </div>
          </template>

          <!-- Erreur -->
          <div
            v-if="error"
            class="p-3 rounded-lg text-sm flex items-start gap-2 bg-red-50 text-red-700"
          >
            <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{{ error }}</span>
          </div>
        </div>

        <!-- Footer -->
        <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-ln-gray-200">
          <button
            type="button"
            class="px-4 py-2 text-sm border border-ln-gray-200 rounded-lg text-ln-gray-600 hover:bg-ln-gray-50"
            @click="$emit('close')"
          >
            Annuler
          </button>
          <button
            type="button"
            :disabled="!canSubmit"
            class="px-4 py-2 text-sm bg-ln-blue-800 text-white rounded-lg hover:bg-ln-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            @click="submit"
          >
            {{ loading ? 'Envoi…' : 'Envoyer la demande' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

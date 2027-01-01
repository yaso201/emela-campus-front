<template>
  <div>
    <div v-if="fait" ref="message" class="mb-4 scroll-mt-24">
      <BatchReport v-if="fait.report" title="Réinscriptions" :report="fait.report" :retryable="false" ok-label="inscrits" ko-label="refusés"
                   footnote="Un refus n’écrit rien : l’étudiant reste dans la liste. Un étudiant déjà inscrit cette année n’est jamais inscrit deux fois." />
      <StateBanner v-else :variant="fait.ok ? 'success' : 'warning'" :lead="fait.ok ? 'Enregistré.' : 'À vérifier.'" :text="fait.texte" />
    </div>

    <BlockState v-if="etat !== 'ready'" :state="etat" :title="etat === 'error' ? 'Les réinscriptions ne se lisent pas' : 'Personne n’attend de réinscription'"
                :message="etat === 'error' ? lecture.error.value?.message : phraseVide" :rows="6" :row-height="44"
                :skeleton-widths="[200, 240, 160, 120]" @retry="lire" />

    <template v-else>
      <StateBanner v-if="data.year_closed" variant="warning" lead="Année close."
                   :text="'L’année ' + data.academic_year + ' est close : aucune inscription ne s’y ouvre.'" />
      <template v-if="items.length">
        <div class="mb-3 flex flex-wrap items-end gap-4">
          <label v-if="filieres.length > 1" class="block w-full max-w-xs text-body-sm font-semibold text-ln-gray-900" for="reins-filiere">Filière
            <select id="reins-filiere" v-model="filiere" :disabled="busy" :class="champ">
              <option value="">Toutes ({{ items.length }})</option>
              <option v-for="f in filieres" :key="f.name" :value="f.name">{{ f.label }} ({{ f.count }})</option>
            </select>
          </label>
          <label class="block w-full max-w-xs text-body-sm font-semibold text-ln-gray-900" for="reins-semestre">Semestre
            <select id="reins-semestre" v-model="semestre" :disabled="busy" :class="champ">
              <option value="">Année entière</option>
              <option v-for="t in data.terms" :key="t" :value="t">{{ t }}</option>
            </select>
          </label>
          <button v-if="!data.year_closed" type="button" class="ln-btn-primary h-11" :disabled="busy || !choisis.length" @click="lancer(choisis)">
            {{ busy && total ? 'Réinscription ' + avancee + ' sur ' + total : 'Réinscrire la sélection (' + choisis.length + ')' }}
          </button>
        </div>
        <p v-if="visibles.length > LOT" class="mb-2 text-caption text-ln-gray-500">
          « Tout cocher » prend les {{ LOT }} premiers étudiants prêts : le serveur borne le rythme des inscriptions.
        </p>
        <DenseTable state="ready" :row-height="44" max-height="none">
          <template #head>
            <tr>
              <th :class="headTh" class="w-10"><input v-if="prets.length" type="checkbox" class="h-4 w-4" :checked="tout" :disabled="busy || data.year_closed"
                                                      aria-label="Tout cocher" @change="cocherTout($event.target.checked)" /></th>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh" class="!text-left">Fondement</th>
              <th :class="headTh" class="!text-left">Filière</th>
              <th :class="headTh" class="!text-left">Niveau d’inscription</th>
              <th :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="e in visibles" :key="cle(e)">
              <td :class="bodyTd" class="w-10"><input v-if="!e.blocked_reason" v-model="coches[cle(e)]" type="checkbox" class="h-4 w-4"
                                                      :disabled="busy || data.year_closed || !niveau[cle(e)]" :aria-label="'Choisir ' + e.student_name" /></td>
              <td :class="bodyTd" class="!text-left"><b class="font-semibold">{{ e.student_name }}</b>
                <span class="block text-caption text-ln-gray-500"><span class="font-mono">{{ e.student }}</span> · {{ e.academic_status_label }}</span></td>
              <td :class="bodyTd" class="!h-auto min-w-[220px] !whitespace-normal !py-2 !text-left">{{ fondement(e) }}
                <span class="block text-caption text-ln-gray-500">{{ detail(e) }}</span></td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ e.program_label }}
                <span class="block text-caption text-ln-gray-500">{{ e.last_year }} · {{ nomDuNiveau(e, e.current_level) }}</span></td>
              <td :class="bodyTd" class="!h-auto min-w-[220px] !whitespace-normal !py-2 !text-left">
                <span v-if="e.blocked_reason" class="text-caption text-ln-error">{{ e.blocked_reason }}</span>
                <template v-else>
                  <select v-model="niveau[cle(e)]" :disabled="busy || data.year_closed" :aria-label="'Niveau d’inscription de ' + e.student_name"
                          class="h-8 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-2 text-body-sm text-ln-gray-900">
                    <option value="">Choisir un niveau</option>
                    <option v-for="n in data.levels[e.program] || []" :key="n.name" :value="n.name">{{ n.level_name }}</option>
                  </select>
                  <span class="mt-0.5 block text-caption text-ln-gray-500">{{ e.level_note }}</span>
                </template>
              </td>
              <td :class="bodyTd">
                <button v-if="!e.blocked_reason && !data.year_closed" type="button" :class="petit" :disabled="busy || !niveau[cle(e)]"
                        :aria-label="'Réinscrire ' + e.student_name" @click="lancer([e])">Réinscrire</button>
              </td>
            </tr>
          </template>
        </DenseTable>
      </template>
      <p v-else class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-6 text-center text-body-sm text-ln-gray-600">{{ phraseVide }}</p>

      <section v-if="reorientes.length" class="mt-6">
        <h2 class="mb-1 text-h3 text-ln-gray-900">Réorientés attendus <span class="tabular text-ln-gray-500">{{ reorientes.length }}</span></h2>
        <p class="mb-2 text-body-sm text-ln-gray-500">Leur inscription d’accueil existe déjà. Constater la rentrée les rend actifs.</p>
        <DenseTable state="ready" :row-height="44" max-height="none">
          <template #head>
            <tr>
              <th :class="headTh" class="!text-left">Étudiant</th>
              <th :class="headTh" class="!text-left">De</th>
              <th :class="headTh" class="!text-left">Vers</th>
              <th :class="headTh" class="!text-left">Acceptée le</th>
              <th :class="headTh"><span class="sr-only">Actes</span></th>
            </tr>
          </template>
          <template #body>
            <tr v-for="r in reorientes" :key="r.key">
              <td :class="bodyTd" class="!text-left"><b class="font-semibold">{{ r.student_name }}</b>
                <span class="block font-mono text-caption text-ln-gray-500">{{ r.student }}</span></td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ r.origin_label }}</td>
              <td :class="bodyTd" class="!whitespace-normal !text-left">{{ r.target_label }}
                <span class="block text-caption text-ln-gray-500">{{ r.academic_term || r.academic_year }}</span></td>
              <td :class="bodyTd" class="!text-left">{{ jour(r.decided_on) || '—' }}</td>
              <td :class="bodyTd"><button type="button" :class="petit" :disabled="busy" :aria-label="'Constater la rentrée de ' + r.student_name"
                                          @click="constater(r)">Constater la rentrée</button></td>
            </tr>
          </template>
        </DenseTable>
      </section>
    </template>
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 15 (T4-03) — qui attend une réinscription pour l'année du bandeau, et les trois actes de la scolarité :
 * la reprise après un congé, le passage délibéré, la rentrée d'un réorienté. Le niveau est PROPOSÉ par la lecture ; la
 * scolarité le choisit. Un étudiant n'est dit inscrit que si la relecture ne l'attend plus.
 */
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { BatchReport, DenseTable, StateBanner, bodyTd, headTh } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useActe } from '../../composables/useActe.js';
import { memeContexte, useResource } from '../../composables/useResource.js';
import { DECISIONS, enMots } from '../notes/decisions.js';
import { activateReorientedStudent, listReenrollments, reenrollFromDeliberation, reenrollFromLeave } from '../../api/groups.js';

const LOT = 25;  // le serveur borne chaque acte à 30 par minute
const champ = 'mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm font-normal text-ln-gray-900 outline-none focus:border-ln-blue-600';
const petit = 'h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400';

const { params } = useAcademicContext();
const lecture = useResource(listReenrollments, { localDenial: true, isEmpty: (d) => !d?.items?.length && !d?.reoriented?.length });
const contexte = () => ({ academic_year: params.value.academic_year });
const lire = () => lecture.load(contexte());
const etat = computed(() => (lecture.state.value === 'denied' ? 'error' : lecture.state.value));
const data = computed(() => lecture.data.value || {});
const items = computed(() => data.value.items || []);
const reorientes = computed(() => data.value.reoriented || []);
const phraseVide = computed(() => 'Aucun retour de congé ni passage délibéré n’attend une inscription en ' + (params.value.academic_year || 'cette année')
  + (data.value.previous_year ? ' (jurys clos de ' + data.value.previous_year + ')' : '') + '.');

const filiere = ref('');
const semestre = ref('');
const niveau = reactive({});
const coches = reactive({});
const cle = (e) => e.kind + ':' + e.key;
const filieres = computed(() => Object.values(items.value.reduce((o, e) => {
  o[e.program] ||= { name: e.program, label: e.program_label, count: 0 };
  o[e.program].count += 1;
  return o;
}, {})));
const visibles = computed(() => items.value.filter((e) => !filiere.value || e.program === filiere.value));
const pret = (e) => !e.blocked_reason && !!niveau[cle(e)];
const prets = computed(() => visibles.value.filter(pret));
const choisis = computed(() => prets.value.filter((e) => coches[cle(e)]));
const tout = computed(() => choisis.value.length > 0 && choisis.value.length === Math.min(prets.value.length, LOT));
function cocherTout(oui) { visibles.value.forEach((e) => { coches[cle(e)] = false; }); if (oui) prets.value.slice(0, LOT).forEach((e) => { coches[cle(e)] = true; }); }

const jour = (d) => (d || '').slice(0, 10).split('-').reverse().join('/');
const nomDuNiveau = (e, n) => (data.value.levels?.[e.program] || []).find((x) => x.name === n)?.level_name || n || 'sans niveau';
const fondement = (e) => (e.kind === 'leave' ? 'Retour de congé' : 'Jury : ' + (enMots(DECISIONS, e.decision) || 'sans décision'));
const detail = (e) => (e.kind === 'leave' ? 'Reprise au ' + jour(e.resume_date) : [e.academic_term, jour(e.decided_on)].filter(Boolean).join(' · ')
  + (e.year_decided ? '' : ' · dernier semestre non délibéré'));

const fait = ref(null);
const message = ref(null);
const total = ref(0);
const avancee = ref(0);
const { busy, jouer } = useActe();
watch(fait, async (v) => { if (v) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });

const relue = (visee) => lecture.state.value !== 'error' && lecture.state.value !== 'denied' && memeContexte(lecture.dataParams.value, visee);
async function lancer(qui) {
  const lot = qui.slice(0, LOT);
  const visee = contexte();
  const lignes = [];
  fait.value = null;
  await jouer(async () => {
    total.value = lot.length;
    for (const [i, e] of lot.entries()) {
      avancee.value = i + 1;
      const commun = { ...visee, academic_term: semestre.value || null, academic_level: niveau[cle(e)] };
      const ligne = { id: cle(e), label: e.student_name };
      try {
        const rendu = e.kind === 'leave' ? await reenrollFromLeave({ leave_request: e.key, ...commun })
          : await reenrollFromDeliberation({ student: e.student, deliberation: e.deliberation, ...commun });
        lignes.push({ ...ligne, status: 'ok', detail: (rendu.created ? '' : 'Déjà inscrit · ') + rendu.name });
      } catch (err) { lignes.push({ ...ligne, status: 'ko', reason: err.message || 'Refusé.' }); }
    }
  }, async () => {
    await lire();
    const encore = new Set(relue(visee) ? items.value.map(cle) : []);
    for (const l of lignes) {
      if (l.status === 'ok' && !relue(visee)) l.detail += ' · non relu';
      if (l.status === 'ok' && encore.has(l.id)) Object.assign(l, { status: 'ko', reason: 'Accepté, mais la relecture l’attend encore : vérifiez au guichet.' });
    }
    const ok = lignes.filter((l) => l.status === 'ok').length;
    fait.value = { report: { total: lignes.length, ok, ko: lignes.length - ok, lines: lignes } };
  });
  total.value = 0;
}
async function constater(r) {
  const visee = contexte();
  fait.value = null;
  try {
    await jouer(() => activateReorientedStudent({ reorientation: r.key }), async () => {
      await lire();
      const ok = relue(visee) && !reorientes.value.some((x) => x.key === r.key);
      fait.value = { ok, texte: ok ? r.student_name + ' est actif dans ' + r.target_label + '.'
        : 'Le serveur a accepté la rentrée de ' + r.student_name + ', mais la relecture ne le montre pas.' };
    });
  } catch (err) { fait.value = { ok: false, texte: err.message || 'La rentrée n’est pas constatée.' }; }
}

// Le niveau proposé se pose une fois par ligne lue ; un choix déjà fait à la main reste. Une autre année repart de zéro.
watch(items, (lignes) => lignes.forEach((e) => { if (niveau[cle(e)] === undefined) niveau[cle(e)] = e.suggested_level || ''; }));
watch(() => params.value.academic_year, (annee) => {
  for (const o of [niveau, coches]) Object.keys(o).forEach((k) => delete o[k]);
  fait.value = null;
  filiere.value = '';
  semestre.value = '';
  if (annee) lire();
}, { immediate: true });
</script>

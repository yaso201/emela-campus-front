<template>
  <div>
    <div v-if="fait" ref="message" class="scroll-mt-24">
      <StateBanner :variant="fait.ok ? 'success' : 'warning'" :lead="fait.ok ? 'Enregistré.' : 'À vérifier.'" :text="fait.texte" />
    </div>

    <div class="mb-4 flex flex-wrap items-end gap-4">
      <label class="block w-full max-w-md text-body-sm font-semibold text-ln-gray-900" for="choix-filiere">Filière
        <select id="choix-filiere" v-model="filiere" :disabled="busy"
                class="mt-2 h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm font-normal text-ln-gray-900 outline-none focus:border-ln-blue-600">
          <option value="" disabled>Choisir une filière</option>
          <option v-for="f in filieres.data.value || []" :key="f.name" :value="f.name">{{ f.program_name }}</option>
        </select>
      </label>
      <label v-if="aPoser" class="flex h-11 items-center gap-2 text-body-sm text-ln-gray-900">
        <input v-model="seulement" type="checkbox" class="h-4 w-4" /> À poser seulement ({{ aPoser }})
      </label>
    </div>

    <StateBanner v-if="filieres.state.value === 'error' || filieres.state.value === 'denied'" variant="error" lead="Les filières ne se lisent pas."
                 :text="filieres.error.value?.message || ''" />
    <p v-else-if="!filiere" class="rounded-md-ln border border-dashed border-ln-gray-300 bg-ln-gray-50 p-6 text-center text-body-sm text-ln-gray-600">
      Choisissez une filière pour lire ses options et les choix de ses étudiants.
    </p>
    <template v-else>
      <ul v-if="pools.length" class="mb-4 rounded-md-ln border border-ln-gray-200 bg-white px-4 py-1">
        <li v-for="p in pools" :key="p.key" class="border-b border-ln-gray-100 py-2 text-body-sm last:border-b-0">
          <b class="font-semibold text-ln-gray-900">{{ p.label }}</b>
          <span class="text-caption text-ln-gray-500"> · {{ p.academic_term || 'sans semestre' }} · {{ regle(p) }}</span>
          <span v-if="p.options.length" class="block text-caption text-ln-gray-500">{{ p.options.map((o) => o.label).join(', ') }}</span>
        </li>
      </ul>
      <DenseTable :state="etat" :row-height="44" max-height="none" :state-title="etat === 'error' ? 'Les choix ne se lisent pas' : titreVide"
                  :state-message="etat === 'error' ? lecture.error.value?.message : detailVide" @retry="lire">
        <template #head>
          <tr>
            <th :class="headTh" class="!text-left">Étudiant</th>
            <th :class="headTh" class="!text-left">Niveau</th>
            <th :class="headTh" class="!text-left">Options retenues</th>
            <th :class="headTh" class="!text-left">Reste à poser</th>
            <th v-if="ecrit" :class="headTh"><span class="sr-only">Actes</span></th>
          </tr>
        </template>
        <template #body>
          <tr v-for="e in lignes" :key="e.student">
            <td :class="bodyTd" class="!text-left"><b class="font-semibold">{{ e.student_name }}</b>
              <span class="block font-mono text-caption text-ln-gray-500">{{ e.student }}</span></td>
            <td :class="bodyTd" class="!text-left">{{ e.academic_level_label || 'sans niveau' }}</td>
            <td :class="bodyTd" class="!whitespace-normal !text-left">
              <span v-for="o in e.options" :key="o.key" class="block">{{ o.label }}
                <span class="text-caption text-ln-gray-500">{{ o.frozen ? 'figée depuis le ' : 'modifiable jusqu’au début du semestre, le ' }}{{ jour(o.fixed_from) }}</span></span>
              <span v-if="!e.options.length" class="text-ln-gray-500">Aucune</span>
            </td>
            <td :class="bodyTd" class="!whitespace-normal !text-left">
              <StatusPill v-for="k in e.pending" :key="k" status="incomplete" :label="nomDuPool(k)" />
              <span v-if="!e.pending.length" class="text-ln-gray-500">{{ e.closed || 'Rien' }}</span>
            </td>
            <td v-if="ecrit" :class="bodyTd">
              <button v-if="choisissables.length && !e.closed" type="button" :disabled="busy" :aria-label="(e.choice ? 'Changer' : 'Poser') + ' le choix de ' + e.student_name"
                      class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                      @click="ouvrir(e)">{{ e.choice ? 'Changer…' : 'Poser…' }}</button>
            </td>
          </tr>
        </template>
      </DenseTable>
    </template>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" :name="fenetre.key" :title="fenetre.title" :subtitle="fenetre.subtitle" :fields="fenetre.fields"
                   modification confirm-label="Enregistrer le choix" refusal-lead="Choix refusé." :error="erreur" :busy="busy"
                   footnote="Les modules suivent au guichet : « Poser les groupes et les MHC obligatoires » y ajoute ceux de l’option retenue, et nomme ceux d’une option quittée, à retirer un à un."
                   @cancel="fermer" @submit="enregistrer" />
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 4 (B-8) — les choix de parcours : les options d'une filière, ce que chaque étudiant a retenu, ce qui
 * reste à poser. L'étudiant choisit, la scolarité fixe (Q-27-1) : l'EM lit, la GA écrit (`write:groups`, la garde du serveur).
 * Une option figée (son semestre a commencé) se montre et repart telle quelle ; le serveur refuserait qu'elle manque.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, bodyTd, headTh } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import { useSession } from '../../composables/useSession.js';
import { useAcademicContext } from '../../composables/useAcademicContext.js';
import { useActe } from '../../composables/useActe.js';
import { memeContexte, useResource } from '../../composables/useResource.js';
import { listPrograms } from '../../api/structure.js';
import { createPathChoice, listPathChoices, updatePathChoice } from '../../api/referentiel.js';

const { can } = useSession();
const { params } = useAcademicContext();
const ecrit = computed(() => can('write:groups'));

const filiere = ref('');
const seulement = ref(false);
const filieres = useResource(listPrograms, { isEmpty: (d) => !d?.length });
const lecture = useResource(listPathChoices, { localDenial: true, isEmpty: (d) => !d?.students?.length });
const contexte = () => ({ program: filiere.value, academic_year: params.value.academic_year });
const lire = () => lecture.load(contexte());

const pools = computed(() => lecture.data.value?.pools || []);
const choisissables = computed(() => pools.value.filter((p) => !p.automatic && !p.unmarked));
const etudiants = computed(() => lecture.data.value?.students || []);
const aPoser = computed(() => etudiants.value.filter((e) => e.pending.length).length);
const lignes = computed(() => (seulement.value && aPoser.value ? etudiants.value.filter((e) => e.pending.length) : etudiants.value));
const etat = computed(() => (lecture.state.value === 'denied' ? 'error' : lecture.state.value));
const titreVide = 'Aucun étudiant inscrit';
const detailVide = computed(() => 'Aucune inscription à cette filière pour ' + (params.value.academic_year || 'cette année') + '.');

const jour = (d) => (d || '').slice(0, 10).split('-').reverse().join('/');
const nomDuPool = (k) => pools.value.find((p) => p.key === k)?.label || k;
const regle = (p) => (p.unmarked ? 'la maquette ne marque pas ses options : rien ne s’y choisit' : p.automatic ? 'toutes les options, d’office'
  : p.to_choose + ' à choisir parmi ' + p.options.length);

const fait = ref(null);
const message = ref(null);
const fenetre = ref(null);   // { key, title, subtitle, fields, etudiant, gardees, blocs }
const erreur = ref('');
const { busy, jouer } = useActe();
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });
function fermer() { fenetre.value = null; erreur.value = ''; }

function ouvrir(e) {
  fait.value = null;
  erreur.value = '';
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const gardees = new Set();
  // Le début lu au calendrier vaut pour l'année affichée : proposé à un étudiant d'un autre niveau, il figerait le choix.
  const duNiveau = (p) => p.levels.includes(e.academic_level);
  // Les pools de son niveau d'abord ; les autres se posent à l'avance.
  const siens = [...choisissables.value].sort((a, b) => duNiveau(b) - duNiveau(a));
  const blocs = siens.map((p, i) => {
    const prises = e.options.filter((o) => p.options.some((x) => x.key === o.key));
    const fige = prises.some((o) => o.frozen);
    if (fige) prises.forEach((o) => gardees.add(o.key));
    return { pool: p, prises, fige, choix: 'choix' + i, debut: 'debut' + i };
  });
  // Une option figée d'un pool que la maquette n'offre plus reste, elle aussi.
  e.options.filter((o) => o.frozen).forEach((o) => gardees.add(o.key));
  fenetre.value = {
    key: 'choix-' + e.student, etudiant: e, blocs, gardees: e.options.filter((o) => gardees.has(o.key)),
    title: 'Choix de parcours — ' + e.student_name,
    subtitle: 'Une option se change jusqu’à la veille de son semestre. Après, elle est figée.',
    fields: [
      ...blocs.flatMap(({ pool: p, prises, fige, choix, debut }) => {
        const label = p.label + (p.academic_term ? ' · ' + p.academic_term : '');
        if (fige) return [{ key: choix, label, fixed: true, initial: prises.map((o) => o.label).join(', '), hint: 'Figé depuis le ' + jour(prises.find((o) => o.frozen).fixed_from) + '.' }];
        const options = p.options.map((o) => ({ value: o.key, label: o.label }));
        return [
          p.to_choose === 1 ? { key: choix, label, type: 'select', aucun: 'Pas encore choisi', options, initial: prises[0]?.key }
            : { key: choix, label, type: 'multiselect', options, initial: prises.map((o) => o.key), hint: p.to_choose + ' options à retenir (touche Ctrl ou Cmd pour en prendre plusieurs).' },
          { key: debut, label: 'Début de ce semestre — ' + p.label, type: 'date', initial: prises[0]?.fixed_from || (duNiveau(p) && p.start_date) || undefined,
           hint: duNiveau(p) ? '' : 'Ce pool n’est pas de son niveau actuel : donnez le début du semestre où l’étudiant le suivra.',
            live: (f) => ([].concat(f[choix] || []).length && f[debut] && f[debut] <= aujourdhui
              ? { text: 'Cette date est passée : le choix sera figé dès l’enregistrement.', tone: 'info' } : null) },
        ];
      }),
      { key: 'notes', label: 'Décision', initial: e.notes || undefined, placeholder: 'Le vœu de l’étudiant, l’avis du responsable' },
    ],
  };
}
async function enregistrer(values) {
  const { etudiant: e, blocs, gardees } = fenetre.value;
  const envoi = (o, fixed_from) => ({ parcours: o.parcours, course_ue: o.course_ue, fixed_from });
  const options = [
    ...gardees.map((o) => envoi(o, o.fixed_from)),
    ...blocs.filter((b) => !b.fige).flatMap((b) => [].concat(values[b.choix] || [])
      .map((k) => envoi(b.pool.options.find((o) => o.key === k), values[b.debut]))),
  ];
  const { program } = contexte();
  erreur.value = '';
  try {
    await jouer(async () => {
      const rendu = await (e.choice ? updatePathChoice({ choice: e.choice, options, notes: values.notes, modified: e.modified })
        : createPathChoice({ student: e.student, program, options, notes: values.notes }));
      fermer();
      return rendu;
    }, async () => {
      await lire();
      const lu = lecture.state.value === 'ready' && memeContexte(lecture.dataParams.value, contexte())
        && etudiants.value.find((x) => x.student === e.student);
      fait.value = lu?.choice ? { ok: true, texte: lu.student_name + ' : ' + (lu.options.map((o) => o.label).join(', ') || 'aucune option retenue') + '.'
        + (lu.pending.length ? ' Reste à poser : ' + lu.pending.map(nomDuPool).join(', ') + '.' : '') }
        : { ok: false, texte: 'Le serveur a accepté le choix, mais la relecture ne le montre pas. Relisez la liste avant de recommencer.' };
    });
  } catch (err) { erreur.value = err.message || 'Le choix n’est pas enregistré.'; }
}

watch([filiere, () => params.value.academic_year], () => {
  fermer();
  fait.value = null;
  seulement.value = false;
  if (filiere.value && params.value.academic_year) lire();
});
onMounted(() => filieres.load({}));
</script>

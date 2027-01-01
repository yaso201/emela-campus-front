<template>
  <div>
    <StructureTabs />
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Structure · <b class="font-semibold text-ln-gray-900">Sites et partenaires</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Sites et partenaires</h1>
      <p class="mt-1 text-body-sm text-ln-gray-500">Leurs codes entrent dans les matricules et les codes d’inscription.</p>
    </header>

    <div v-if="fait" ref="message" class="scroll-mt-24">
      <StateBanner :variant="fait.ok ? 'success' : 'warning'" :lead="fait.ok ? 'Enregistré.' : 'À vérifier.'" :text="fait.texte" />
    </div>

    <section v-for="t in TABLES" :key="t.key" class="mb-8">
      <div class="mb-2 flex items-center gap-3">
        <h2 class="text-micro font-bold uppercase tracking-wider text-ln-gray-500">{{ t.titre }}</h2>
        <button v-if="ecrit" type="button" class="ln-btn-secondary ml-auto" :disabled="busy" @click="ouvrir(t)">+ {{ t.ajouter }}</button>
      </div>
      <DenseTable :state="etat(t)" :row-height="40" max-height="none" :state-title="etat(t) === 'error' ? 'La liste ne se lit pas' : t.vide"
                  :state-message="etat(t) === 'error' ? t.res.error.value?.message : t.videDetail" @retry="t.res.load({})">
        <template #head>
          <tr>
            <th v-for="c in t.colonnes" :key="c.label" :class="headTh" class="!text-left">{{ c.label }}</th>
            <th v-if="ecrit" :class="headTh"><span class="sr-only">Actes</span></th>
          </tr>
        </template>
        <template #body>
          <tr v-for="l in t.res.data.value || []" :key="l.name">
            <td v-for="c in t.colonnes" :key="c.label" :class="bodyTd" class="!text-left">
              <span v-if="c.pastilles" class="flex flex-wrap gap-1.5">
                <StatusPill v-for="p in c.pastilles(l)" :key="p.label" :status="p.status" :label="p.label" />
              </span>
              <template v-else>{{ l[c.key] || '—' }}</template>
            </td>
            <td v-if="ecrit" :class="bodyTd">
              <button type="button" :disabled="busy" :aria-label="'Modifier ' + l.code"
                      class="h-[26px] rounded-sm-ln border border-ln-gray-300 px-2 text-caption font-semibold text-ln-gray-700 disabled:cursor-not-allowed disabled:border-ln-gray-200 disabled:text-ln-gray-400"
                      @click="ouvrir(t, l)">Modifier…</button>
            </td>
          </tr>
        </template>
      </DenseTable>
    </section>

    <CharpenteForm v-if="fenetre" :key="fenetre.key" :name="fenetre.key" :title="fenetre.title" :fields="fenetre.fields"
                   :footnote="fenetre.footnote" :modification="!!fenetre.ligne" :confirm-label="fenetre.ligne ? 'Enregistrer' : 'Créer'"
                   :refusal-lead="fenetre.ligne ? 'Modification refusée.' : 'Création refusée.'"
                   :error="erreur" :busy="busy" @cancel="fermer" @submit="enregistrer" />
  </div>
</template>

<script setup>
/**
 * S1 — MANDAT-40, lot 4 (B-8) — les sites (le pays-site du matricule, DEC-352) et les partenaires (le code d'inscription,
 * DEC-353). Le staff les lit ; la scolarité les écrit (`write:charpente`, la garde du serveur). Un code déjà donné à des
 * étudiants ne se modifie pas, et rien ne se supprime : un site se désactive.
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { DenseTable, StateBanner, StatusPill, bodyTd, headTh } from '../../components/index.js';
import CharpenteForm from '../structure/CharpenteForm.vue';
import StructureTabs from '../structure/StructureTabs.vue';
import { useSession } from '../../composables/useSession.js';
import { useActe } from '../../composables/useActe.js';
import { useResource } from '../../composables/useResource.js';
import { createPartner, createSite, listPartners, listSites, updatePartner, updateSite } from '../../api/referentiel.js';

const { can } = useSession();
const ecrit = computed(() => can('write:charpente'));
const vide = (d) => !d?.length;

const TABLES = [
  {
    key: 'site', titre: 'Sites', ajouter: 'Ajouter un site', res: useResource(listSites, { isEmpty: vide }),
    vide: 'Aucun site', videDetail: 'Sans site par défaut, aucun matricule ne se calcule : ajoutez-en un.',
    creer: createSite, modifier: updateSite, nommer: (l) => 'Le site ' + l.code + ' (' + [l.site, l.pays].filter(Boolean).join(', ') + ')',
    dire: (l) => (l.par_defaut ? ' est le site des nouveaux matricules.' : l.actif ? ' est actif.' : ' est inactif.'),
    colonnes: [{ key: 'code', label: 'Code' }, { key: 'pays', label: 'Pays' }, { key: 'site', label: 'Site' },
      { label: 'État', pastilles: (l) => [l.actif ? { status: 'valide', label: 'Actif' } : { status: 'propose', label: 'Inactif' },
        ...(l.par_defaut ? [{ status: 'valide', label: 'Par défaut' }] : [])] }],
    champs: (l) => [
      { key: 'code', label: 'Code', required: true, fixed: !!l, initial: l?.code, placeholder: '12', hint: l ? 'Des matricules portent ce code : il ne se modifie pas.' : 'Deux chiffres, le premier non nul.' },
      { key: 'pays', label: 'Pays', required: true, initial: l?.pays },
      { key: 'site', label: 'Nom du site', initial: l?.site || undefined },
      { key: 'actif', label: 'Site actif', type: 'check', initial: l ? !!l.actif : true },
      { key: 'par_defaut', label: 'Site par défaut', type: 'check', initial: !!l?.par_defaut,
        hint: 'Celui des nouveaux matricules. Il remplace le précédent ; les matricules déjà donnés ne changent pas.' },
    ],
  },
  {
    key: 'partenaire', titre: 'Partenaires', ajouter: 'Ajouter un partenaire', res: useResource(listPartners, { isEmpty: vide }),
    vide: 'Aucun partenaire', videDetail: 'Un partenaire donne son code aux inscriptions des filières qu’il porte.',
    creer: createPartner, modifier: updatePartner, nommer: (l) => 'Le partenaire ' + l.code, dire: (l) => ' : ' + l.nom + '.',
    colonnes: [{ key: 'code', label: 'Code' }, { key: 'nom', label: 'Nom' }, { key: 'pays', label: 'Pays' }],
    champs: (l) => [
      { key: 'code', label: 'Code', required: true, fixed: !!l, initial: l?.code, placeholder: 'ESI', hint: l ? 'Des codes d’inscription le portent : il ne se modifie pas.' : 'Trois lettres.' },
      { key: 'nom', label: 'Nom', required: true, initial: l?.nom },
      { key: 'pays', label: 'Pays', initial: l?.pays || undefined },
    ],
  },
];
// Un refus de lecture (403) n'est pas une attente : il se dit comme une erreur.
const etat = (t) => (t.res.state.value === 'denied' ? 'error' : t.res.state.value);

const fait = ref(null);
const message = ref(null);
// `shallowRef` : un `ref` déplierait les états de `table.res`, et la relecture ne se lirait plus.
const fenetre = shallowRef(null);   // { key, title, fields, footnote, table, ligne }
const erreur = ref('');
const { busy, jouer } = useActe();
watch(fait, async (f) => { if (f) { await nextTick(); message.value?.scrollIntoView?.({ block: 'nearest' }); } });

function fermer() { fenetre.value = null; erreur.value = ''; }
function ouvrir(table, ligne = null) {
  fait.value = null;
  erreur.value = '';
  fenetre.value = { table, ligne, key: table.key + '-' + (ligne?.name || 'neuf'), fields: table.champs(ligne),
    title: ligne ? 'Modifier ' + ligne.code : table.ajouter, footnote: ligne ? '' : 'Le code est définitif.' };
}
async function enregistrer(values) {
  const { table, ligne } = fenetre.value;
  erreur.value = '';
  try {
    await jouer(async () => {
      const rendu = await (ligne ? table.modifier({ name: ligne.name, values, modified: ligne.modified }) : table.creer({ values }));
      fermer();
      return rendu;
    }, async (rendu) => {
      await table.res.load({});
      const lu = table.res.state.value === 'ready' && table.res.data.value.find((x) => x.name === rendu?.name);
      fait.value = lu ? { ok: true, texte: table.nommer(lu) + table.dire(lu) }
        : { ok: false, texte: 'Le serveur a accepté l’acte, mais la relecture ne le montre pas. Relisez la liste avant de recommencer.' };
    });
  } catch (err) { erreur.value = err.message || 'L’enregistrement a échoué.'; }
}
onMounted(() => { for (const t of TABLES) t.res.load({}); });
</script>

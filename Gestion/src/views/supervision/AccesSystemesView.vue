<template>
  <div>
    <header class="mb-4">
      <p class="mb-2 text-caption text-ln-gray-500">Administration · <b class="font-semibold text-ln-gray-900">Accès des systèmes</b></p>
      <h1 class="text-h1 tracking-tight text-ln-gray-900">Accès des systèmes</h1>
      <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Les systèmes qui lisent ou écrivent ici avec leur clé, et les accès qui ouvrent un boîtier de présence sans réseau.</p>
    </header>

    <BlockState v-if="state !== 'ready'" :state="state === 'denied' ? 'error' : state" :rows="6" :row-height="56" title="Les accès ne se lisent pas"
                :message="error?.message || 'La lecture a échoué.'" @retry="load" />
    <template v-else>
      <div role="status" aria-live="polite">
        <StateBanner v-if="fait" variant="success" lead="Fait." :text="fait" />
      </div>
      <StateBanner v-if="refus" variant="error" lead="Refusé." :text="refus" />

      <section v-if="secret" class="mb-6 rounded-md-ln border border-ln-gray-300 bg-white p-4" aria-labelledby="acces-secret">
        <h2 id="acces-secret" ref="titreSecret" tabindex="-1" class="text-[15px] font-semibold text-ln-gray-900 outline-none">{{ secret.titre }}</h2>
        <p class="mt-1 text-body-sm text-ln-gray-700">Ceci ne s’affiche qu’une fois : personne ne pourra le relire ici. {{ secret.ou }}</p>
        <p class="mt-3 select-all break-all rounded-sm-ln border border-ln-gray-300 bg-ln-gray-50 px-3 py-2 font-mono text-body-sm text-ln-gray-900">{{ secret.valeur }}</p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" class="ln-btn-primary" @click="copier">{{ copie ? 'Copié' : 'Copier' }}</button>
          <button type="button" class="ln-btn-secondary" @click="ranger">C’est rangé</button>
        </div>
      </section>
      <StateBanner v-else-if="!fait && !refus" v-bind="bilanAcces(data.clients)" />

      <section class="mb-8" aria-labelledby="acces-systemes">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <h2 id="acces-systemes" class="text-[15px] font-semibold text-ln-gray-900">Systèmes · {{ data.clients.length }}</h2>
          <button v-if="form !== 'systeme'" type="button" class="ln-btn-secondary" :disabled="occupe" @click="commencer('systeme')">Autoriser un système</button>
        </div>

        <form v-if="form === 'systeme'" class="mt-3 grid max-w-[720px] gap-4 rounded-md-ln border border-ln-gray-300 bg-white p-4" @submit.prevent="creer">
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label :class="LABEL" for="sys-nom">Nom</label><input id="sys-nom" v-model="systeme.nom" :class="CHAMP" autocomplete="off" maxlength="140"></div>
            <div><label :class="LABEL" for="sys-code">Code</label><input id="sys-code" v-model="systeme.code" :class="CHAMP" autocomplete="off" maxlength="50" :placeholder="codeDepuis(systeme.nom)"></div>
          </div>
          <fieldset>
            <legend :class="LABEL">Ce qu’il peut faire</legend>
            <label v-for="d in data.droits" :key="d.cle" class="flex min-h-[44px] cursor-pointer items-center gap-3 text-body-sm text-ln-gray-900">
              <input v-model="systeme.droits" type="checkbox" :value="d.cle" class="h-4 w-4 accent-ln-blue-800"> {{ d.libelle }}
            </label>
          </fieldset>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-if="systeme.droits.includes(IDENTITES)"><label :class="LABEL" for="sys-source">D’où viennent les identités</label>
              <select id="sys-source" v-model="systeme.source" :class="CHAMP"><option value="">Choisir</option><option v-for="s in data.sources" :key="s.cle" :value="s.cle">{{ s.libelle }}</option></select></div>
            <div><label :class="LABEL" for="sys-filiere">Filière</label>
              <select id="sys-filiere" v-model="systeme.filiere" :class="CHAMP"><option value="">Toutes</option><option v-for="p in data.filieres" :key="p.name" :value="p.name">{{ p.program_name || p.name }}</option></select></div>
            <div><label :class="LABEL" for="sys-limite">Appels par minute, au plus</label><input id="sys-limite" v-model.number="systeme.limite" type="number" min="1" max="600" :class="CHAMP"></div>
          </div>
          <p v-if="manque" role="alert" class="text-body-sm text-ln-error">{{ manque }}</p>
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="ln-btn-primary" :disabled="busy">{{ busy ? 'Envoi…' : 'Autoriser et lire sa clé' }}</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="abandonner">Annuler</button>
          </div>
        </form>

        <p v-if="!data.clients.length" class="mt-2 text-body-sm text-ln-gray-600">Aucun système n’est autorisé.</p>
        <ul v-else class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="c in data.clients" :key="c.code" class="px-4 py-3">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 flex-1 basis-[280px]">
                <p class="text-body-sm text-ln-gray-900"><b class="font-semibold">{{ c.nom }}</b> · {{ c.code }}</p>
                <p class="text-body-sm text-ln-gray-700">{{ c.droits.join(', ') || 'Aucun droit.' }}</p>
                <p class="text-caption text-ln-gray-600">{{ traceSysteme(c) }}</p>
              </div>
              <StatusPill :status="etatSysteme(c).ton" :label="etatSysteme(c).texte" />
              <div v-if="!demande || demande.cle !== c.code" class="flex flex-wrap gap-2">
                <button v-if="c.actif" type="button" class="ln-btn-secondary" :disabled="occupe" :aria-label="'Changer la clé : ' + c.nom" @click="demander('cle', c)">Changer la clé</button>
                <button type="button" class="ln-btn-secondary" :disabled="occupe" :aria-label="(c.actif ? 'Suspendre : ' : 'Rouvrir : ') + c.nom" @click="demander(c.actif ? 'suspendre' : 'rouvrir', c)">{{ c.actif ? 'Suspendre' : 'Rouvrir' }}</button>
              </div>
            </div>
            <form v-if="demande && demande.cle === c.code" class="mt-3 max-w-[560px]" @submit.prevent="confirmer(c)">
              <p class="text-body-sm text-ln-gray-700">{{ GESTES[demande.geste].effet }}</p>
              <label :class="[LABEL, 'mt-2']" :for="'motif-' + c.code">Motif</label>
              <input :id="'motif-' + c.code" v-model="demande.motif" :class="CHAMP" autocomplete="off" maxlength="300">
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="submit" class="ln-btn-primary" :disabled="busy || !demande.motif.trim()">{{ busy ? 'Envoi…' : GESTES[demande.geste].libelle }}</button>
                <button type="button" class="ln-btn-secondary" :disabled="busy" @click="abandonner">Annuler</button>
              </div>
            </form>
          </li>
        </ul>
      </section>

      <section aria-labelledby="acces-boitiers">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <h2 id="acces-boitiers" class="text-[15px] font-semibold text-ln-gray-900">Boîtiers sans réseau · {{ data.acces.length }}</h2>
          <button v-if="form !== 'acces'" type="button" class="ln-btn-secondary" :disabled="occupe" @click="commencer('acces')">Donner un accès</button>
        </div>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Quand le réseau manque, une personne ouvre le boîtier avec son secret, un enseignant signe avec son code.</p>

        <form v-if="form === 'acces'" class="mt-3 grid max-w-[720px] gap-4 rounded-md-ln border border-ln-gray-300 bg-white p-4" @submit.prevent="donner">
          <fieldset class="flex flex-wrap gap-x-6">
            <legend :class="LABEL">À qui</legend>
            <label v-for="[v, t] in [['personne', 'Une personne'], ['enseignant', 'Un enseignant']]" :key="v" class="flex min-h-[44px] cursor-pointer items-center gap-3 text-body-sm text-ln-gray-900">
              <input v-model="acces.genre" type="radio" name="acces-genre" :value="v" class="h-4 w-4 accent-ln-blue-800" @change="acces.sujet = ''"> {{ t }}
            </label>
          </fieldset>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-if="acces.genre === 'personne'"><label :class="LABEL" for="acces-adresse">Adresse de son compte</label><input id="acces-adresse" v-model.trim="acces.sujet" type="email" :class="CHAMP" autocomplete="off"></div>
            <div v-else><label :class="LABEL" for="acces-enseignant">Enseignant</label>
              <select id="acces-enseignant" v-model="acces.sujet" :class="CHAMP"><option value="">Choisir</option><option v-for="e in data.enseignants" :key="e.code" :value="e.code">{{ e.nom }}</option></select></div>
            <div><label :class="LABEL" for="acces-boitier">Boîtier</label><input id="acces-boitier" v-model="acces.boitier" list="acces-boitiers-connus" :class="CHAMP" autocomplete="off" maxlength="140">
              <datalist id="acces-boitiers-connus"><option v-for="b in data.boitiers" :key="b" :value="b" /></datalist></div>
          </div>
          <p v-if="manque" role="alert" class="text-body-sm text-ln-error">{{ manque }}</p>
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="ln-btn-primary" :disabled="busy">{{ busy ? 'Envoi…' : 'Donner l’accès' }}</button>
            <button type="button" class="ln-btn-secondary" :disabled="busy" @click="abandonner">Annuler</button>
          </div>
        </form>

        <p v-if="!data.acces.length" class="mt-2 text-body-sm text-ln-gray-600">Aucun accès n’est donné.</p>
        <ul v-else class="mt-2 divide-y divide-ln-gray-200 rounded-md-ln border border-ln-gray-200 bg-white">
          <li v-for="a in data.acces" :key="a.name" class="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
            <div class="min-w-0 flex-1 basis-[280px]">
              <p class="text-body-sm font-semibold text-ln-gray-900">{{ a.nom }}</p>
              <p class="text-caption text-ln-gray-600">{{ traceAcces(a) }}</p>
            </div>
            <StatusPill :status="etatAcces(a).ton" :label="etatAcces(a).texte" />
            <div v-if="!demande || demande.cle !== a.name" class="flex flex-wrap gap-2">
              <button type="button" class="ln-btn-secondary" :disabled="occupe" :aria-label="(a.actif ? 'Renouveler : ' : 'Rouvrir : ') + a.nom + ', ' + a.boitier" @click="demander('renouveler', a)">{{ a.actif ? 'Renouveler' : 'Rouvrir' }}</button>
              <button v-if="a.actif" type="button" class="ln-btn-secondary" :disabled="occupe" :aria-label="'Fermer : ' + a.nom + ', ' + a.boitier" @click="demander('fermer', a)">Fermer</button>
            </div>
            <div v-else class="basis-full">
              <p class="text-body-sm text-ln-gray-700">{{ GESTES[demande.geste].effet }}</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button type="button" class="ln-btn-primary" :disabled="busy" @click="confirmer(a)">{{ busy ? 'Envoi…' : GESTES[demande.geste].libelle }}</button>
                <button type="button" class="ln-btn-secondary" :disabled="busy" @click="abandonner">Annuler</button>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <section class="mt-8" aria-labelledby="acces-documentation">
        <h2 id="acces-documentation" class="text-[15px] font-semibold text-ln-gray-900">Pour brancher un système</h2>
        <p class="mt-1 max-w-[70ch] text-body-sm text-ln-gray-600">Ce qu’un système peut demander, comment il présente sa clé, et ce qu’il reçoit. Le fichier s’envoie à l’équipe qui le branche.</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <a :href="lienDocumentation" target="_blank" rel="noopener" class="ln-btn-secondary">Lire la documentation</a>
          <a :href="lienFichierOpenApi" download class="ln-btn-secondary">Télécharger le fichier</a>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
/** S2 — MANDAT-42, lot 6 (DEC-397, D28) : les systèmes autorisés et leur clé, les accès aux boîtiers sans réseau. La clé `grant_role`
 *  (System Manager) est la garde des sept points d'entrée. Tant qu'une clé neuve est à l'écran, aucun autre geste ne part : elle ne se
 *  relit pas. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { StateBanner, StatusPill } from '../../components/index.js';
import BlockState from '../../components/internal/BlockState.vue';
import { IDENTITES, accesVide, bilanAcces, codeDepuis, envoiSysteme, etatAcces, etatSysteme, manqueAcces, manqueSysteme, secretDAcces, secretDeCle, systemeVide, traceAcces, traceSysteme } from './acces.js';
import { useResource } from '../../composables/useResource.js';
import { useActe } from '../../composables/useActe.js';
import { changeExternalClientKey, createExternalClient, getExternalClients, getOfflineAccess, grantOfflineAccess, lienDocumentation, lienFichierOpenApi, revokeOfflineAccess, setExternalClientActive } from '../../api/supervision-acces.js';

const LABEL = 'mb-1 block text-caption font-medium text-ln-gray-700';
const CHAMP = 'h-11 w-full rounded-sm-ln border border-ln-gray-300 bg-white px-3 text-body-sm text-ln-gray-900 outline-none focus:border-ln-blue-600';
const GESTES = {
  cle: { libelle: 'Changer la clé', effet: 'La clé d’aujourd’hui ne passera plus, tout de suite : ce système s’arrête jusqu’à ce qu’il ait la nouvelle.' },
  suspendre: { libelle: 'Suspendre', effet: 'Ses appels seront refusés, tout de suite. Sa clé reste la même s’il rouvre.' },
  rouvrir: { libelle: 'Rouvrir', effet: 'Ses appels passeront de nouveau, avec la même clé.' },
  renouveler: { libelle: 'Donner un nouveau secret', effet: 'L’ancien ne vaudra plus dès que le boîtier aura lu le nouveau.' },
  fermer: { libelle: 'Fermer l’accès', effet: 'Le boîtier refusera cette personne dès sa prochaine lecture.' },
};

const { state, data, error, load } = useResource(async () => { const [c, a] = await Promise.all([getExternalClients(), getOfflineAccess()]); return { ...c, ...a }; }, { isEmpty: () => false });
const { busy, jouer } = useActe();
const form = ref('');
const demande = ref(null);
const systeme = ref(systemeVide());
const acces = ref(accesVide());
const manque = ref('');
const refus = ref('');
const fait = ref('');
const secret = ref(null);
const copie = ref(false);
const titreSecret = ref(null);
const occupe = computed(() => busy.value || Boolean(secret.value));

function abandonner() { form.value = ''; demande.value = null; manque.value = ''; refus.value = ''; }
function commencer(quoi) { abandonner(); fait.value = ''; systeme.value = systemeVide(); acces.value = accesVide(); form.value = quoi; }
function demander(geste, x) { abandonner(); fait.value = ''; demande.value = { geste, cle: x.code || x.name, motif: '' }; }
function ranger() { secret.value = null; copie.value = false; fait.value = ''; }
async function copier() {
  try { await navigator.clipboard.writeText(secret.value.valeur); copie.value = true; } catch { refus.value = 'La copie ne marche pas dans ce navigateur : sélectionnez le texte.'; }
}

async function acte(faire) {
  refus.value = ''; fait.value = '';
  try {
    await jouer(async () => {
      const r = await faire();
      abandonner();
      if (r.secret) { secret.value = r.secret; copie.value = false; }
      fait.value = r.dit;
    }, load);
    if (secret.value) { await nextTick(); titreSecret.value?.focus(); }
  } catch (e) { refus.value = e.message || 'La demande n’a pas abouti.'; }
}
function creer() {
  manque.value = manqueSysteme(systeme.value);
  if (!manque.value) acte(async () => { const r = await createExternalClient(envoiSysteme(systeme.value)); return { secret: secretDeCle(r), dit: `${r.nom} est autorisé.` }; });
}
function donner() {
  manque.value = manqueAcces(acces.value);
  if (manque.value) return;
  const { genre, sujet, boitier } = acces.value;
  const nom = genre === 'enseignant' ? data.value.enseignants.find((e) => e.code === sujet)?.nom || sujet : sujet;
  acte(async () => ({ secret: secretDAcces(await grantOfflineAccess({ genre, sujet, boitier: boitier.trim() }), nom), dit: `L’accès de ${nom} est ouvert.` }));
}
function confirmer(x) {
  const { geste, motif } = demande.value;
  acte({
    cle: async () => ({ secret: secretDeCle(await changeExternalClientKey({ code: x.code, motif })), dit: `La clé de ${x.nom} a changé.` }),
    suspendre: async () => { await setExternalClientActive({ code: x.code, actif: 0, motif }); return { dit: `${x.nom} est suspendu.` }; },
    rouvrir: async () => { await setExternalClientActive({ code: x.code, actif: 1, motif }); return { dit: `${x.nom} est rouvert.` }; },
    renouveler: async () => ({ secret: secretDAcces(await grantOfflineAccess({ genre: x.genre, sujet: x.sujet, boitier: x.boitier, renouveler: 1 }), x.nom), dit: `L’accès de ${x.nom} est ouvert.` }),
    fermer: async () => { await revokeOfflineAccess({ genre: x.genre, name: x.name }); return { dit: `L’accès de ${x.nom} est fermé.` }; },
  }[geste]);
}
onMounted(load);
</script>

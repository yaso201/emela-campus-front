<template>
  <AppShell :nav-groups="navGroups" :bottom-items="bottomItems" :current="current"
            :user="person" :roles="roles.map(nomDuRole)" :has-personal-space="spaces.personal"
            :unread="counts.overdue > 0" :rail="rail" :compact="compact"
            @navigate="go" @switch-space="switchSpace" @search="search" @logout="logout" @toggle-nav="compactNavOpen = !compactNavOpen">
    <template #context>
      <ContextBar :year="year" :term="term" :note="note" :loading="!ctxReady"
                  :candidates="needsTermChoice ? candidateTerms : []" @pick="pick" @choose="setTerm" />
    </template>

    <!-- ⚠️ Ce bandeau vit dans la COQUILLE, qui ne se démonte jamais : il doit être
         effacé explicitement au changement de route. Les douze bandeaux équivalents
         des vues tombent d'eux-mêmes — leur composant se démonte. Celui-ci non. -->
    <StateBanner v-if="pending" variant="warning" lead="Acte non disponible." :text="pending" />

    <!-- S1 — MANDAT-39 (D-GESTION-RELECTURE-MUETTE-01) : l'écran gardé pendant une relecture la dit, sans bouger la page. -->
    <div role="status" aria-live="polite" class="pointer-events-none fixed bottom-20 right-4 z-30 md:bottom-4">
      <p v-if="relectureDite" class="rounded-sm-ln border border-ln-gray-200 bg-white px-3 py-2 text-caption text-ln-gray-700 shadow-elevated">
        Mise à jour de l’écran…
      </p>
    </div>

    <div :aria-busy="relectureDite">
      <!-- RÈGLE 5, portée une fois : un refus de droit rend le refus expliqué à
           la place de la page, où que le refus soit né. Aucune vue n'y pense. -->
      <template v-if="denial">
        <AccessDenied :title="denialTitle" :message="denial.message"
                      :until-label="denialUntil" :allowed="denialAllowed"
                      :missing-channel="denialChannel" />
        <!-- MANDAT-33 (D-GESTION-CONTEXTE-REFUS-SESSION-01) : un refus de la SESSION ou du CONTEXTE se relit d'ici (après
             une reconnexion dans un autre onglet, par exemple) ; changer d'écran le relit aussi. -->
        <p v-if="denial.globalDenial" class="mt-3 flex flex-wrap items-center gap-3 text-body-sm text-ln-gray-700">
          Reconnexion faite dans un autre onglet ?
          <button type="button" class="ln-btn-secondary min-h-[44px]" :disabled="relecture" @click="relireRefus">
            {{ relecture ? 'Relecture…' : 'Relire la session' }}
          </button>
        </p>
      </template>

      <!-- MANDAT-33 (D-GESTION-APPEL-SANS-CONTEXTE-01) : la vue attend la session et le contexte (lus, refusés ou en
           échec dit). Avant, elle était montée avant eux et lisait sans année, sans semestre ou sans filière. -->
      <div v-else-if="!coquillePrete" data-etat="chargement" role="status" aria-live="polite"
           class="rounded-md-ln border border-ln-gray-200 p-4">
        <span class="ln-skeleton block h-2.5 w-1/3 rounded-full"></span>
        <span class="ln-skeleton mt-4 block h-2.5 w-2/3 rounded-full"></span>
        <p class="mt-4 text-caption text-ln-gray-600">Lecture de votre session et de l’année en cours…</p>
      </div>

      <!-- MANDAT-33 (relecture du lot A) : une session qui n'a pas pu s'ouvrir (serveur muet, panne) SE DIT, avec sa
           reprise — sinon la vue montait sans droits ni portée, et la navigation se vidait sans un mot. -->
      <div v-else-if="sessionEnEchec" data-etat="erreur" role="alert"
           class="rounded-md-ln border border-ln-error/20 bg-ln-error-bg px-6 py-8 text-center">
        <p class="text-body-sm text-ln-gray-900">{{ phraseSession }}</p>
        <button type="button" class="ln-btn-secondary mt-3 min-h-[44px]" :disabled="relecture" @click="relireSession">
          {{ relecture ? 'Relecture…' : 'Réessayer' }}
        </button>
      </div>

      <router-view v-else />
    </div>

    <!-- MANDAT-14 (C7) : la recherche du bandeau est BRANCHÉE — étudiants et personnel, par le serveur.
         Un étudiant trouvé ouvre ses actes de gestion ; aucun écran n'invente un « dossier étudiant ». -->
    <div v-if="searchOpen" class="fixed inset-0 z-40 flex items-start justify-center bg-ln-gray-900/40 p-4 pt-20"
         @click.self="searchOpen = false">
      <section role="dialog" aria-modal="true" aria-label="Chercher une personne"
               class="w-full max-w-xl overflow-hidden rounded-md-ln border border-ln-gray-200 bg-white shadow-lg">
        <header class="flex items-center gap-3 border-b border-ln-gray-200 bg-ln-gray-50 px-4 py-3">
          <h2 class="text-h2 text-ln-gray-900">Chercher une personne</h2>
          <button type="button" class="ml-auto text-caption font-semibold text-ln-gray-600" @click="searchOpen = false">Fermer</button>
        </header>
        <div class="flex flex-col gap-3 px-4 py-3">
          <PeopleSearch id="bandeau-recherche" :initial="searchInitial" :selected="searchPicked?.student || searchPicked?.user || ''"
                        label="Nom, matricule ou courriel" @pick="searchPicked = $event" />
          <div v-if="searchPicked" class="rounded-sm-ln border border-ln-blue-200 bg-ln-blue-50 px-3 py-2 text-body-sm">
            <template v-if="searchPicked.type === 'student'">
              <b class="font-semibold text-ln-gray-900">{{ searchPicked.student_name }}</b> — {{ searchPicked.student }}
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-if="can('instruct:dossiers')" type="button" class="ln-btn-primary"
                        @click="openDossierFor(searchPicked.student)">Ouvrir un dossier pour cet étudiant…</button>
                <router-link :to="{ name: 'dossiers' }" class="ln-btn-secondary" @click="searchOpen = false">Voir les dossiers</router-link>
              </div>
            </template>
            <template v-else>
              <b class="font-semibold text-ln-gray-900">{{ searchPicked.full_name }}</b> — {{ (searchPicked.role_labels || searchPicked.roles).join(', ') }}
              <p class="mt-1 text-caption text-ln-gray-600">Un membre du personnel se désigne depuis l’acte qui l’appelle (siège de commission, de conseil).</p>
            </template>
          </div>
        </div>
      </section>
    </div>
  </AppShell>
</template>

<script setup>
/**
 * Coquille — session, contexte, navigation, refus expliqué.
 * Elle ne connaît aucun écran : elle route ce que nav.js déclare.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AppShell, ContextBar, AccessDenied, StateBanner } from './components/index.js';
import PeopleSearch from './components/PeopleSearch.vue';
import { NAV, BOTTOM_KEYS } from './nav.js';
import { nomDuRole } from './views/dossiers/roles.js';
import { useSession } from './composables/useSession.js';
import { closeSession } from './api/session.js';
import {
  useAcademicContext, coquilleReglee, relireApresRefus, sessionFailurePhrase,
} from './composables/useAcademicContext.js';
import { denial, clearDenial, relectureEnCours } from './composables/useResource.js';
import { workQueueCounts } from './api/queues.js';
import { useCompteurs } from './composables/useCompteurs.js';

const route = useRoute();
const router = useRouter();
const { person, roles, spaces, open, can, ready: sessionReady, failure: sessionFailure } = useSession();
const {
  year, term, note, params, ready: ctxReady, load: loadCtx, setYear, setTerm, years, yearTerms,
  candidateTerms, needsTermChoice, failure: ctxFailure, denied: ctxDenied,
} = useAcademicContext();

/** MANDAT-33 : la vue n'est rendue qu'une fois la session et le contexte réglés (`coquilleReglee`). */
const coquillePrete = computed(() => coquilleReglee({
  sessionPrete: sessionReady.value, sessionEchec: !!sessionFailure.value,
  contextePret: ctxReady.value, contexteEchec: !!ctxFailure.value, contexteRefuse: ctxDenied.value,
}) && !detour.value);
/** S1 — MANDAT-39 : la file « À traiter » n'est servie qu'au personnel de gestion et à l'administration des accès. L'assistante de
 *  scolarité, qui n'a que les présences, arrive sur son écran, et la barre ne lui propose pas une file que le serveur refuse. */
const FILE = '/a-traiter';
const litLaFile = computed(() => can('read:structure') || can('grant_role'));
const accueil = computed(() => (litLaFile.value ? FILE
  : NAV.flatMap((g) => g.items).find((i) => !i.hidden && i.need && can(i.need))?.path || FILE));
const detour = computed(() => sessionReady.value && route.path === FILE && accueil.value !== FILE);
watch(detour, (oui) => { if (oui) router.replace(accueil.value); }, { immediate: true });
/** MANDAT-33 : la session n'a pas pu s'ouvrir, et ce n'est pas un refus (qui se dit par `AccessDenied`). */
const sessionEnEchec = computed(() => !sessionReady.value && !!sessionFailure.value && !denial.value);
const phraseSession = computed(() => sessionFailurePhrase(sessionFailure.value));
const relecture = ref(false);
async function relireSession() {
  relecture.value = true;
  try { await Promise.allSettled([open(), loadCtx()]); } finally { relecture.value = false; }
}
async function relireRefus() {
  relecture.value = true;
  try { await relireApresRefus(open, () => sessionReady.value); } finally { relecture.value = false; }
}

// S1 — MANDAT-39 : une relecture brève ne se dit pas, elle clignoterait à chaque acte. `aria-busy` suit le même délai : la
// zone porte les annonces des écrans, et occupée au moment même d'un succès, elle le ferait taire.
const relectureDite = ref(false);
let minuterie;
watch(relectureEnCours, (court) => {
  clearTimeout(minuterie);
  if (court) minuterie = setTimeout(() => { relectureDite.value = true; }, 400);
  else relectureDite.value = false;
});

const { counts, relire: relireLesPastilles, relireSiAncien } = useCompteurs(workQueueCounts);   // S2 — MANDAT-42, lot 19 : relues après chaque acte
const width = ref(window.innerWidth);
const compactNavOpen = ref(false);

onMounted(async () => {
  window.addEventListener('resize', () => { width.value = window.innerWidth; });
  // MANDAT-33 : `allSettled` — un échec de la session se dit (`sessionEnEchec`), il ne rejette plus sans être capté.
  await Promise.allSettled([open(), loadCtx()]);
  await relireLesPastilles();
});

/** Le bandeau d'acte non branché — effacé au changement de route, voir ci-dessous. */
const pending = ref('');

/**
 * Le refus appartient à la page qui l'a provoqué : on change d'écran, il tombe.
 *
 * ⚠️ ET LE BANDEAU D'ACTE NON BRANCHÉ AUSSI — il ne tombait pas.
 *
 * J'ai transplanté le patron `pending` / `notBuilt` d'un composant de ROUTE vers la
 * COQUILLE. Les douze bandeaux équivalents des vues tombent d'eux-mêmes parce que
 * leur composant se démonte — c'est ce que dit `RepartitionView` : « le bandeau tombe
 * au prochain chargement ». **Cette phrase est fausse ici** : `App.vue` ne se démonte
 * jamais.
 *
 * `StateBanner` n'a aucune échappatoire (ni bouton de fermeture, ni événement) : le
 * bandeau restait donc épinglé au-dessus de TOUS les écrans pour la session entière.
 * Pire que le `noop()` qu'il remplaçait — le silence était réparable d'un second clic.
 */
watch(() => route.fullPath, () => {
  clearDenial();
  relireSiAncien();   // S2 — MANDAT-42, lot 19
  pending.value = '';
  // MANDAT-33 (D-GESTION-CONTEXTE-REFUS-SESSION-01) : un refus GLOBAL n'est plus définitif — la session et le contexte
  // sont relus ; lus, le refus tombe et la vue revient (sans refus global, l'appel ne fait rien).
  relireApresRefus(open, () => sessionReady.value);
});

const compact = computed(() => width.value < 768);
// Rail automatique sur les écrans denses : c'est ce qui fait tenir le tableau
// de délibération dans 1280 px (lot 8, A1).
// Le rail est une propriété de LARGEUR, pas d'écran : il se déclenche sur un
// écran dense ET une fenêtre étroite. Cette liste doit grandir avec chaque
// grappe — un écran dense oublié ici perd 208 px sans raison.
const DENSE = [
  'grades', 'planning', 'council',
  'service', 'service-validate', 'service-charge', 'service-signals', 'service-progress',
  'structure',
  'groups', 'enrollment',
  'council-session', 'council-preconisations', 'council-absences',
  'documents', 'graduation', 'closure', 'admin',
];
const rail = computed(() => DENSE.includes(route.name) && width.value < 1440);
const current = computed(() => String(route.name || ''));

const navGroups = computed(() =>
  NAV.map((group) => ({
    key: group.key,
    title: group.title,
    items: group.items
      .filter((item) => !item.hidden)                     // déclarée pour le routeur, pas pour la barre
      .filter((item) => !item.need || can(item.need) || (!!item.ouNeed && can(item.ouNeed)))     // règle 3 : non rendu, jamais grisé
      .filter((item) => item.path !== FILE || litLaFile.value || accueil.value === FILE)
      .map((item) => ({
        ...item,
        count: item.countKey ? counts.value[item.countKey] || 0 : counts.value.by_domain?.[item.key] || 0,
        overdue: item.key === 'queue' && counts.value.overdue > 0,
      })),
  })).filter((g) => g.items.length));

const bottomItems = computed(() =>
  navGroups.value.flatMap((g) => g.items).filter((i) => BOTTOM_KEYS.includes(i.key)));

function go(key) {
  if (key === 'home') return router.push(accueil.value);
  if (key === 'notifications') return;
  const target = NAV.flatMap((g) => g.items).find((i) => i.key === key);
  if (target) router.push(target.path);
}

/** La bascule transmet le contexte académique — il ne se perd pas au passage. */
function switchSpace() {
  const q = new URLSearchParams({ year: params.value.academic_year || '', term: params.value.term || '' });
  window.location.assign('/espace-personnel?' + q.toString());
}

function pick(which) {
  // Sélection minimale : la coquille tourne en rond dans la liste reçue. Le
  // sélecteur riche appartient au bandeau, il viendra avec la grappe 2.
  if (which === 'year') {
    const i = years.value.findIndex((y) => y.id === year.value?.id);
    setYear(years.value[(i + 1) % years.value.length]?.id);
  } else {
    // D-GESTION-SEMESTRE-AUTRE-ANNEE-01 : on tourne dans les semestres de l'année choisie, jamais au-delà.
    const i = yearTerms.value.findIndex((t) => t.id === term.value?.id);
    setTerm(yearTerms.value[(i + 1) % yearTerms.value.length]?.id);
  }
}
/**
 * MANDAT-14 (C7, D-RECHERCHE-PERSONNE-01) : LA RECHERCHE EST BRANCHÉE sur `search_people`.
 *
 * Avant, le bouton de recherche de `AppShell` (rendu sur tous les écrans) disait qu'il n'était pas branché. Il
 * ouvre maintenant la recherche d'une personne — étudiants et personnel, par le serveur ; un lecteur sans
 * `read:people` reçoit la phrase qui le dit. `?chercher=` l'ouvre directement (preuves du lot 6).
 */
const searchOpen = ref(Boolean(new URLSearchParams(location.search).get('chercher')));
const searchInitial = new URLSearchParams(location.search).get('chercher') || '';
const searchPicked = ref(null);
function search() {
  if (!can('read:people')) {
    pending.value = 'La recherche d’une personne est réservée au personnel de gestion.';
    return;
  }
  searchOpen.value = true;
}
function openDossierFor(student) {
  searchOpen.value = false;
  router.push({ name: 'dossiers', query: { ouvrir: student } });
}

/**
 * AN-09 — la déconnexion est un acte SERVEUR : la session Frappe est invalidée
 * (`/api/method/logout`), puis rechargement de /gestion — le serveur, ne voyant
 * plus de session, redirige vers la connexion. Le shell étant servi
 * `Cache-Control: no-store`, le retour-arrière ne rend aucun contenu.
 */
async function logout() {
  try { await closeSession(); } catch { /* la session peut déjà être morte — on sort quand même */ }
  window.location.assign('/gestion');
}

const d = computed(() => denial.value?.details || {});
const denialTitle = computed(() => (d.value.status ? 'Accès limité — ' + d.value.status : 'Accès non ouvert'));
const denialUntil = computed(() =>
  d.value.days_left != null ? 'Cette limitation court encore ' + d.value.days_left + ' jours.' : '');
const denialAllowed = computed(() => d.value.allowed || []);
const denialChannel = computed(() => d.value.missing_channel || '');
</script>

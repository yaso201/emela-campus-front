import { createRouter, createWebHashHistory } from 'vue-router';
import { NAV_ITEMS } from './nav.js';
import { clearScopeFailure } from './composables/useResource.js';
import WorkQueueView from './views/WorkQueueView.vue';
import AtelierView from './views/AtelierView.vue';
import StructureView from './views/StructureView.vue';
import RepartitionView from './views/RepartitionView.vue';
import PlanningView from './views/PlanningView.vue';
import DeliberationView from './views/DeliberationView.vue';
import DossiersView from './views/DossiersView.vue';
import AwaitingDeciderView from './views/AwaitingDeciderView.vue';
import GradeControlView from './views/GradeControlView.vue';
import ExamView from './views/ExamView.vue';
import RepartitionValidationView from './views/RepartitionValidationView.vue';
import TeacherLoadView from './views/TeacherLoadView.vue';
import ServiceSignalsView from './views/ServiceSignalsView.vue';
import ServiceProgressView from './views/ServiceProgressView.vue';
import GroupsView from './views/GroupsView.vue';
import EnrollmentView from './views/EnrollmentView.vue';
import PendingView from './views/PendingView.vue';
import CouncilCandidatesView from './views/CouncilCandidatesView.vue';
import CouncilSessionView from './views/CouncilSessionView.vue';
import CouncilRecommendationsView from './views/CouncilRecommendationsView.vue';
import CouncilAbsenceView from './views/CouncilAbsenceView.vue';
import DocumentsView from './views/DocumentsView.vue';
import ClosureView from './views/ClosureView.vue';
import GraduationView from './views/GraduationView.vue';
import RolesView from './views/RolesView.vue';
import CalendarView from './views/CalendarView.vue';
import CatalogueView from './views/CatalogueView.vue';
import ReliquatsView from './views/ReliquatsView.vue';
import ReferentielView from './views/referentiel/ReferentielView.vue'; // S1 — MANDAT-40, lot 4
import PlansView from './views/structure/PlansView.vue'; // S1 — MANDAT-40, lot 11
import MoodleView from './views/structure/MoodleView.vue'; // S1 — MANDAT-40, lot 22
import SupervisionView from './views/supervision/SupervisionView.vue'; // S2 — MANDAT-42, lot 1
import AccesSystemesView from './views/supervision/AccesSystemesView.vue'; // S2 — MANDAT-42, lot 6
import ComptesEtudiantsView from './views/comptes/ComptesEtudiantsView.vue'; // S2 — MANDAT-42, lot 2
import HorsAdmissionView from './views/etudiants/HorsAdmissionView.vue'; // S2 — MANDAT-42, lot 7
import ServicesPortailView from './views/etudiants/ServicesPortailView.vue'; // S2 — MANDAT-42, lot 7
import VerificationsView from './views/verification/VerificationsView.vue'; // S2 — MANDAT-42, lot 3
import StagesView from './views/StagesView.vue'; // S1 — MANDAT-40, lot 26
import ObligatoiresView from './views/referentiel/ObligatoiresView.vue'; // S1 — MANDAT-40, lot 35
import QuestionnairesView from './views/referentiel/QuestionnairesView.vue'; // S1 — MANDAT-40, lot 48
import BlocagesView from './views/BlocagesView.vue'; // S1 — MANDAT-40, lot 32
import SignatairesView from './views/documents/SignatairesView.vue'; // S2 — MANDAT-41, lot 4
import SupportView from './views/support/SupportView.vue'; // S2 — MANDAT-41, lot 6
import AnnuaireView from './views/support/AnnuaireView.vue'; // S2 — MANDAT-41, lot 7
import IndicateursView from './views/pilotage/IndicateursView.vue'; // S2 — MANDAT-41, lot 10
import CampagnesView from './views/pilotage/CampagnesView.vue';
import MemePersonneView from './views/comptes/MemePersonneView.vue'; // S2 — MANDAT-42, lot 7
// S1 — MANDAT-39 : le socle de l'école.
import SallesView from './views/administration/SallesView.vue';
import DepartementsView from './views/administration/DepartementsView.vue';
import PersonnelView from './views/administration/PersonnelView.vue';
import EnseignantsView from './views/administration/EnseignantsView.vue';
import EtablissementView from './views/administration/EtablissementView.vue';
import SeancesPresenceView from './views/administration/SeancesPresenceView.vue';
import JustificatifsView from './views/administration/JustificatifsView.vue';
import SeuilsView from './views/administration/SeuilsView.vue';
import NotificationsView from './views/administration/NotificationsView.vue';
import CodesFilieresView from './views/administration/CodesFilieresView.vue';
import BoitiersView from './views/administration/BoitiersView.vue';
import PerimetresView from './views/administration/PerimetresView.vue';

/**
 * Le routeur DÉRIVE de la navigation déclarée : ajouter un écran, c'est ajouter
 * une entrée dans nav.js, jamais une route dans une vue.
 *
 * Historique à dièse : l'application est servie en même origine, sans que la
 * desserte ait à réécrire les URL profondes. L'agent de développement passera à
 * createWebHistory quand la réécriture sera en place.
 */
const VIEWS = {
  WorkQueueView, AtelierView, StructureView, CalendarView, CatalogueView,
  RepartitionView, RepartitionValidationView, TeacherLoadView,
  ServiceSignalsView, ServiceProgressView,
  GroupsView, EnrollmentView,
  PlanningView,
  DeliberationView, GradeControlView, ExamView, ReliquatsView,
  DossiersView, AwaitingDeciderView,
  CouncilCandidatesView, CouncilSessionView, CouncilRecommendationsView, CouncilAbsenceView,
  DocumentsView, ClosureView, GraduationView, RolesView,
  ReferentielView, MoodleView, StagesView, BlocagesView, ObligatoiresView, QuestionnairesView, PlansView, // S1 — MANDAT-40
  // S1 — MANDAT-39 (la virgule sépare ce commentaire des noms, pour le lecteur de la carte),
  SallesView, DepartementsView, PersonnelView, EnseignantsView, EtablissementView, SeancesPresenceView, JustificatifsView, SeuilsView, NotificationsView, CodesFilieresView, BoitiersView, PerimetresView,
  SupervisionView, AccesSystemesView, ComptesEtudiantsView, VerificationsView, HorsAdmissionView, ServicesPortailView, // S2 — MANDAT-42
  // S2 — MANDAT-41 (la virgule sépare ce commentaire des noms, pour le lecteur de la carte),
  SignatairesView, SupportView, AnnuaireView, IndicateursView, CampagnesView,
  MemePersonneView, // S2 — MANDAT-42, lot 7
};

const routes = NAV_ITEMS.map((item) => {
  const component = VIEWS[item.view] || PendingView;
  return {
    path: item.path,
    name: item.key,
    component,
    // Les props ne vont qu'à PendingView, seule vue qui les déclare. Les passer
    // à une vue sans defineProps les ferait retomber en ATTRIBUTS sur sa racine
    // — dont un title, qui devient une infobulle native sur toute la page.
    ...(component === PendingView
      ? { props: { navKey: item.key, title: item.label, grappe: item.grappe } }
      : {}),
    meta: { need: item.need || null, grappe: item.grappe },
  };
});

routes.push({ path: '/', redirect: '/a-traiter' });
routes.push({ path: '/:pathMatch(.*)*', redirect: '/a-traiter' });

export const router = createRouter({ history: createWebHashHistory(), routes });

// MANDAT-24 (E2) : l'échec de la liste des filières appartient à la PAGE qui l'a lue — il tombe au changement de route,
// et la page suivante relit la liste. L'échec de l'année et du semestre, lui, appartient à la session : il reste.
// Audit G4 (M1) : seulement sur une navigation RÉUSSIE vers une autre page. Le même menu recliqué (navigation
// dupliquée) ou une navigation échouée effaçait la panne sans que rien ne relise la liste : squelette perpétuel.
router.afterEach((to, from, failure) => { if (!failure && to.path !== from.path) clearScopeFailure(); });

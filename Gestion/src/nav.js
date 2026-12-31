/**
 * Navigation déclarée — PAR OBJET, jamais par acteur (lot 1 §2 : le cumul de
 * rôles rend les modes intenables). Une seule déclaration : le routeur en
 * dérive ses routes, le châssis en dérive ses entrées. Aucune route en dur
 * dans une vue.
 *
 * `need` est la permission qui rend l'entrée VISIBLE. Absente, l'entrée n'est
 * pas rendue — jamais rendue puis grisée (règle 3).
 * `ouNeed` en est une seconde, qui suffit aussi : le directeur des études et la Direction closent le jury sans l'instruire
 * (S1, MANDAT-40, lot 50). L'écran leur était servi, et la barre ne le leur montrait pas.
 * hidden déclare une route SANS entrée de barre : un écran atteint par lien
 * depuis un autre écran doit quand même être déclaré ici, sinon le lien tombe
 * dans la redirection fourre-tout et l'utilisateur atterrit ailleurs sans un mot.
 * `grappe` dit à quelle livraison l'écran appartient : celles qui ne sont pas
 * encore produites le disent, plutôt que d'ouvrir une page vide.
 */
import {
  IconInbox, IconTree, IconShare, IconUsers, IconCalendar, IconGrade,
  IconShield, IconLife, IconDoc, IconAward, IconLock, IconCog,
} from './icons.js';

export const NAV = [
  {
    key: 'top',
    items: [
      { key: 'queue', label: 'À traiter', path: '/a-traiter', icon: IconInbox, view: 'WorkQueueView', grappe: 1, countKey: 'total', hint: 'La file de travail : tout ce qui attend un geste de gestion.' },
    ],
  },
  {
    key: 'domains',
    title: 'Domaines',
    items: [
      { key: 'structure', label: 'Structure', path: '/structure', icon: IconTree, view: 'StructureView', need: 'read:structure', grappe: 2, hint: 'Maquette pédagogique : unités, modules, cycle Brouillon→Proposé→Validé.' },
      // E3' (MANDAT-10) — les deux autres écrans de « Structure » (Lot 1) : atteints par les onglets de la rubrique,
      // déclarés ici pour que leurs liens ne tombent pas dans la redirection fourre-tout.
      { key: 'calendar', label: 'Calendrier académique', path: '/structure/calendrier', icon: IconCalendar, view: 'CalendarView', need: 'read:structure', grappe: 2, hidden: true, hint: 'Années, semestres et leur parité, jours fériés, année courante.' },
      { key: 'catalogue', label: 'Catalogue des filières', path: '/structure/filieres', icon: IconTree, view: 'CatalogueView', need: 'read:structure', grappe: 2, hidden: true, hint: 'Filières, niveaux et parcours.' },
      // S1 — MANDAT-40, lot 4 (B-8) : les codes du matricule et de l'inscription.
      { key: 'referentiel', label: 'Sites et partenaires', path: '/structure/referentiels', icon: IconTree, view: 'ReferentielView', need: 'read:structure', grappe: 2, hidden: true, hint: 'Sites et partenaires : les codes du matricule et de l’inscription.' },
      // S1 — MANDAT-40, lot 11 : le préalable de la couverture du service.
      { key: 'group-plans', label: 'Plans de groupes', path: '/structure/plans-de-groupes', icon: IconTree, view: 'PlansView', need: 'read:structure', grappe: 2, hidden: true, hint: 'Groupes et séances que chaque module demande pour son effectif.' },
      // S1 — MANDAT-40, lot 22 : sans espace, les inscrits d'un module n'entrent pas dans Moodle.
      { key: 'moodle-spaces', label: 'Espaces Moodle', path: '/structure/espaces-moodle', icon: IconTree, view: 'MoodleView', need: 'read:structure', grappe: 2, hidden: true, hint: 'L’espace de cours Moodle que chaque module ouvre à ses inscrits.' },
      // S1 — MANDAT-39, lot 19 (T4-58) : là où mène l'alerte de DEC-207.
      { key: 'codes-filieres', label: 'Codes des filières', path: '/structure/codes', icon: IconTree, view: 'CodesFilieresView', need: 'run:reconciliation', grappe: 2, hint: 'Les codes du campus, comparés à ceux de l’admission et du site.' },
      { key: 'service', label: 'Répartition', path: '/repartition', icon: IconShare, view: 'RepartitionView', need: 'read:service', grappe: 3, hint: 'Lignes de service prévisionnelles de la filière.' },
      { key: 'service-validate', label: 'Valider les répartitions', path: '/repartition/validation', icon: IconShare, view: 'RepartitionValidationView', need: 'validate:service', grappe: 3, hint: 'Validation des répartitions proposées (Directeur des Études).' },
      // Le bilan porte SON SUJET dans l'URL : un bilan de charge sans enseignant
      // dans la route affiche fatalement quelqu'un d'autre, et le lien ressemble
      // à un succès. Segment facultatif — l'écran sans sujet le dit.
      { key: 'service-charge', label: 'Bilan de charge', path: '/repartition/charge/:teacher?', icon: IconShare, view: 'TeacherLoadView', need: 'read:service', grappe: 3, hidden: true, hint: 'Charge d’un enseignant, toutes filières.' },
      { key: 'service-signals', label: 'Signaux de répartition', path: '/repartition/signaux', icon: IconShare, view: 'ServiceSignalsView', need: 'read:service', grappe: 3, hidden: true, hint: 'Signaux : couverture, dépassement de norme, planning hors répartition.' },
      { key: 'service-progress', label: 'Prévu contre réalisé', path: '/repartition/realise', icon: IconShare, view: 'ServiceProgressView', need: 'read:service', grappe: 3, hidden: true, hint: 'Prévu contre réalisé, ligne à ligne.' },
      { key: 'groups', label: 'Groupes', path: '/groupes', icon: IconUsers, view: 'GroupsView', need: 'read:groups', grappe: 4, hint: 'Groupes d’étudiants : création, peuplement, membres.' },
      { key: 'enrollment', label: 'Inscriptions', path: '/groupes/inscriptions', icon: IconUsers, view: 'EnrollmentView', need: 'read:groups', grappe: 4, hidden: true, hint: 'Inscriptions : rapport, reprises, orphelins Moodle.' },
      { key: 'planning', label: 'Planning', path: '/planning', icon: IconCalendar, view: 'PlanningView', need: 'read:planning', grappe: 5, hint: 'Séances de la semaine : publication et statuts.' },
      { key: 'grades', label: 'Notes', path: '/notes', icon: IconGrade, view: 'GradeControlView', need: 'control:grades', ouNeed: 'decide:grade_changes', grappe: 6, hint: 'Contrôle des soumissions de notes.' },
      { key: 'deliberation', label: 'Délibération', path: '/notes/deliberation', icon: IconGrade, view: 'DeliberationView', need: 'read:deliberation', grappe: 6, hint: 'Délibérations de jury : tableau, décisions, clôture avec PV.' },
      // MANDAT-16 (L4-E, G-E1 à G-E5) : les reliquats d'UE (DEC-370) — la scolarité et la direction (`read:debts`).
      { key: 'debts', label: 'Reliquats d’UE', path: '/notes/reliquats', icon: IconGrade, view: 'ReliquatsView', need: 'read:debts', grappe: 6, hint: 'Reliquats d’UE après le jury : prescription, résultat, validation, échéances.' },
      { key: 'exams', label: 'Examens', path: '/planning/examens', icon: IconCalendar, view: 'ExamView', need: 'write:exams', grappe: 6, hidden: true, hint: 'Épreuves : composition des listes de candidats, publication.' },
      { key: 'dossiers', label: 'Dossiers', path: '/dossiers', icon: IconShield, view: 'DossiersView', need: 'read:dossiers', ouNeed: 'read:reorientations', grappe: 7, hint: 'Les dossiers en procédure, toutes natures.' },
      // AN-06 (M1) : la clé DÉDIÉE `read:stalled_dossiers` gouverne cette entrée —
      // `read:dossiers` la servait à GA/RF que la garde serveur refusait ensuite
      // (bouton mort). Porteurs matrice : DE, Direction, Director.
      { key: 'awaiting-decider', label: 'En attente d’un autre décideur', path: '/dossiers/sans-decideur', icon: IconShield, view: 'AwaitingDeciderView', need: 'read:stalled_dossiers', grappe: 7, hidden: true, hint: 'Dossiers bloqués faute d’un second décideur.' },
      // Le conseil pédagogique porte QUATRE écrans, et un seul est dans la barre.
      // Les trois autres sont atteints par lien depuis lui — déclarés ici pour que
      // ces liens ne tombent pas dans la redirection fourre-tout.
      { key: 'council', label: 'Conseil pédagogique', path: '/conseil', icon: IconLife, view: 'CouncilCandidatesView', need: 'read:council', grappe: 8, hint: 'Candidats au conseil pédagogique de suivi.' },
      { key: 'council-session', label: 'Séance du conseil', path: '/conseil/seance', icon: IconLife, view: 'CouncilSessionView', need: 'read:council', grappe: 8, hidden: true, hint: 'Séance du conseil : examen des cas retenus.' },
      { key: 'council-preconisations', label: 'Préconisations', path: '/conseil/preconisations', icon: IconLife, view: 'CouncilRecommendationsView', need: 'read:council', grappe: 8, hidden: true },
      { key: 'council-absences', label: 'Seuils d’absence', path: '/conseil/absences', icon: IconLife, view: 'CouncilAbsenceView', need: 'read:council', grappe: 8, hidden: true, hint: 'Seuils d’absence franchis, signaux et avertissements.' },
      { key: 'documents', label: 'Documents', path: '/documents', icon: IconDoc, view: 'DocumentsView', need: 'emit:documents', grappe: 9, hint: 'Demandes de documents officiels : émission, refus motivé.' },
      // S2 — MANDAT-41, lot 4 (DEC-395) : le Directeur tient la liste ; la scolarité choisit un signataire en émettant.
      { key: 'signataires', label: 'Signataires', path: '/documents/signataires', icon: IconDoc, view: 'SignatairesView', need: 'write:signatories', grappe: 9, hint: 'Qui signe les pièces officielles, lesquelles et jusqu’à quand.' },
      // S1 — MANDAT-40, lot 35 : la scolarité rédige, le Director approuve, la qualité relit.
      { key: 'obligatoires', label: 'Documents obligatoires', path: '/documents/obligatoires', icon: IconDoc, view: 'ObligatoiresView', need: 'read:mandatory_documents', grappe: 9, hint: 'Règlement et chartes que chacun valide avant d’entrer au portail.' },
      // S1 — MANDAT-40, lot 48 : la qualité rédige, la scolarité choisit lequel sert. Sans lui, aucune évaluation ne s'ouvre.
      { key: 'questionnaires', label: 'Questionnaires d’évaluation', path: '/evaluations/questionnaires', icon: IconDoc, view: 'QuestionnairesView', need: 'read:questionnaires', grappe: 9, hint: 'Les questions posées aux étudiants sur chaque enseignement.' },
      // S2 — MANDAT-41, lot 10 : ce que le Desk seul montrait. Le serveur dit ce que chacun lit d'une campagne, et quelles familles d'indicateurs.
      { key: 'campagnes', label: 'Campagnes d’évaluation', path: '/evaluations/campagnes', icon: IconDoc, view: 'CampagnesView', need: 'read:campaigns', ouNeed: 'grant_role', grappe: 9, hint: 'Qui a répondu, qui est bloqué, et ce que les étudiants disent des enseignements.' },
      { key: 'indicateurs', label: 'Indicateurs', path: '/pilotage/indicateurs', icon: IconGrade, view: 'IndicateursView', need: 'read:indicators', ouNeed: 'grant_role', grappe: 9, hint: 'Les chiffres de l’école : effectifs, réussite, présences, planning.' },
      // S1 — MANDAT-40, lot 26 : l'instruction de la scolarité (EM) ; S2 — MANDAT-41, lot 6 (Q-40-20) : le Director les lit. Le serveur
      // nomme les actes du lecteur, stage par stage.
      { key: 'stages', label: 'Stages', path: '/stages', icon: IconDoc, view: 'StagesView', need: 'read:internships', grappe: 9, hint: 'Stages : entreprise, soutenance, évaluation, note.' },
      // S2 — MANDAT-41, lot 6 (DEC-394, Q-39-19) : chaque service lit les demandes qui lui sont adressées, et y répond.
      { key: 'support', label: 'Support', path: '/support', icon: IconInbox, view: 'SupportView', need: 'answer:support', grappe: 9, hint: 'Ce que les étudiants et le personnel demandent à vos services.' },
      // S1 — MANDAT-40, lot 32 : la comptabilité et le Director, seuls.
      { key: 'blocages', label: 'Blocages financiers', path: '/blocages', icon: IconLock, view: 'BlocagesView', need: 'lift:financial_block', grappe: 9, hint: 'Étudiants bloqués pour leurs frais : lever par dérogation.' },
      { key: 'graduation', label: 'Diplomation', path: '/diplomation', icon: IconAward, view: 'GraduationView', need: 'read:graduation', grappe: 10, hint: 'Dossiers de diplomation : jury, mentions, émission.' },
      // S1 — MANDAT-39 : le socle de l'école, une entrée de barre et ses onglets (SocleTabs). La garde serveur admet le
      // seul porteur de `write:charpente` (GA), en lecture comme en écriture.
      { key: 'socle-salles', label: 'Établissement', path: '/administration/salles', icon: IconCog, view: 'SallesView', need: 'write:charpente', grappe: 11, hint: 'Salles, départements et enseignants.' },
      { key: 'socle-departements', label: 'Départements', path: '/administration/departements', icon: IconCog, view: 'DepartementsView', need: 'write:charpente', grappe: 11, hidden: true, hint: 'Départements : création, rattachement, activité.' },
      { key: 'socle-enseignants', label: 'Enseignants', path: '/administration/enseignants', icon: IconCog, view: 'EnseignantsView', need: 'write:charpente', grappe: 11, hidden: true, hint: 'Enseignants : création, modification, désactivation.' },
      { key: 'socle-etablissement', label: 'Fiche de l’établissement', path: '/administration/etablissement', icon: IconCog, view: 'EtablissementView', need: 'write:charpente', grappe: 11, hidden: true, hint: 'Établissement : coordonnées et références administratives.' },
      { key: 'socle-notifications', label: 'Notifications', path: '/administration/notifications', icon: IconCog, view: 'NotificationsView', need: 'write:charpente', grappe: 11, hidden: true, hint: 'Courriels et SMS qui n’ont pas pu partir : renvoyer. Rappels envoyés la nuit : relire.' },
      { key: 'presences', label: 'Présences', path: '/presences/seances', icon: IconCalendar, view: 'SeancesPresenceView', need: 'assign:replacement', grappe: 5, hint: 'Séances de présence : l’appel, et le remplaçant d’un absent.' },
      { key: 'justificatifs', label: 'Justificatifs', path: '/presences/justificatifs', icon: IconDoc, view: 'JustificatifsView', need: 'decide:absences', grappe: 5, hint: 'Justificatifs d’absence : décider, déposer pour un étudiant.' },
      { key: 'seuils', label: 'Seuils d’absence', path: '/presences/seuils', icon: IconDoc, view: 'SeuilsView', need: 'decide:absences', grappe: 5, hint: 'Revues du seuil de congés, et assiduité d’un étudiant.' },
      // Lot 24 : sans groupe déclaré, « Présences » est refusée à un responsable de programme.
      { key: 'perimetres', label: 'Groupes suivis', path: '/presences/perimetres', icon: IconCalendar, view: 'PerimetresView', need: 'create:attendance_scope', grappe: 5, hint: 'Les groupes dont chaque responsable de programme suit les présences.' },
      // Lot 23 : la responsable de la scolarité et le directeur (garde INFRA_READ_ROLES).
      { key: 'boitiers', label: 'Clés des boîtiers', path: '/presences/boitiers', icon: IconCog, view: 'BoitiersView', need: 'read:attendance_infra', grappe: 5, hint: 'Les clés des boîtiers de présence : à jour, ou à renouveler.' },
      // fin S1 — MANDAT-39
    ],
  },
  {
    key: 'bottom',
    items: [
      { key: 'closure', label: 'Clôture', path: '/cloture', icon: IconLock, view: 'ClosureView', need: 'close:year', grappe: 9, hint: 'Clôture d’année : semestres en cours, registre, réouverture.' },
      { key: 'admin', label: 'Administration', path: '/administration', icon: IconCog, view: 'RolesView', need: 'grant_role', grappe: 11 },
      // S1 — MANDAT-39 : les comptes du personnel, à l'administration des accès seule.
      { key: 'socle-personnel', label: 'Personnel', path: '/administration/personnel', icon: IconCog, view: 'PersonnelView', need: 'grant_role', grappe: 11, hint: 'Comptes du personnel : création, profil, désactivation.' },
      // S2 — MANDAT-41, lot 7 (D27) : qui répond au support, et sous quel délai ; à l'administration technique (garde TENEURS).
      { key: 'annuaire-support', label: 'Annuaire du support', path: '/administration/support', icon: IconInbox, view: 'AnnuaireView', need: 'grant_role', grappe: 11, hint: 'Les services qu’on peut contacter, qui y répond, sous quel délai.' },
      // S2 — MANDAT-42, lot 7 (DEC-394, Q-39-8) : « c'est la même personne », à l'administration des accès.
      { key: 'fiches-a-relier', label: 'Fiches à relier', path: '/administration/fiches-a-relier', icon: IconUsers, view: 'MemePersonneView', need: 'grant_role', grappe: 11, hint: 'Une même adresse sur plusieurs fiches : dire si c’est la même personne.' },
      // S2 — MANDAT-42, lot 1 (DEC-397) : la supervision des intégrations, à l'administration technique (garde System Manager).
      { key: 'integrations', label: 'Intégrations', path: '/administration/integrations', icon: IconShare, view: 'SupervisionView', need: 'grant_role', grappe: 11, hint: 'Ce qui circule avec Moodle, les boîtiers et la gestion : état, échecs, relance.' },
      // Lot 6 (D28) : les systèmes autorisés, leur clé, les accès aux boîtiers sans réseau.
      { key: 'acces-systemes', label: 'Accès des systèmes', path: '/administration/acces-systemes', icon: IconLock, view: 'AccesSystemesView', need: 'grant_role', grappe: 11, hint: 'Les systèmes autorisés et leur clé, les accès aux boîtiers sans réseau.' },
      // Lot 7 (D19) : les tuiles que l'établissement ajoute à l'accueil de l'espace.
      { key: 'services-portail', label: 'Services du portail', path: '/administration/services-portail', icon: IconCog, view: 'ServicesPortailView', need: 'grant_role', grappe: 11, hint: 'Les tuiles de l’accueil des étudiants et des enseignants.' },
      // Lot 2 (DEC-391) : la scolarité relie chaque fiche à son compte, et invite.
      { key: 'comptes-etudiants', label: 'Comptes étudiants', path: '/administration/comptes-etudiants', icon: IconUsers, view: 'ComptesEtudiantsView', need: 'write:charpente', grappe: 11, hint: 'Fiches sans compte, invitations, comptes jamais ouverts.' },
      // Lot 7 (DEC-394, C-10) : l'étudiant qui n'a pas de candidature.
      { key: 'hors-admission', label: 'Étudiants hors admission', path: '/administration/etudiants-hors-admission', icon: IconUsers, view: 'HorsAdmissionView', need: 'write:charpente', grappe: 11, hint: 'Créer un étudiant sans candidature, sous un motif.' },
      // Lot 3 (DEC-390) : le doute d'un vérificateur, à qui émet les pièces.
      { key: 'verifications', label: 'Vérifications', path: '/verifications', icon: IconDoc, view: 'VerificationsView', need: 'emit:documents', grappe: 9, hint: 'Un tiers doute d’une pièce : la comparer au registre, répondre.' },
      // fin S2 — MANDAT-42
      { key: 'atelier', label: 'Atelier des composants', path: '/atelier', icon: IconCog, view: 'AtelierView', grappe: 0, hint: 'Atelier : démonstrateur de la grille temporelle.' },
    ],
  },
];

/** À plat, pour le routeur. */
export const NAV_ITEMS = NAV.flatMap((g) => g.items);

/** Les quatre cibles de la barre inférieure mobile — jamais six comprimées. */
export const BOTTOM_KEYS = ['queue', 'planning', 'grades', 'dossiers'];

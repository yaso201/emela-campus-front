/**
 * VOCABULAIRE-PERMISSIONS-02 — campus/DEC-CAMPUS §29 amendé.
 *
 * La liste canonique des clés, et rien d'autre : ni titulaires, ni portées.
 *
 * ⚠️ CE SONT LES GARDES SERVEUR QUI FONT FOI. La version 01 dérivait d'une
 * lecture de la matrice des rôles et portait cinq écarts — dont une clé,
 * `arbitrate:dossiers`, qui couvrait deux actes aux acteurs distincts et violait
 * donc le principe qu'elle servait. Les gardes sont éprouvées ; la matrice ne
 * l'était pas.
 *
 * ⚠️ Une permission dit CE QU'ON PEUT FAIRE, jamais SUR QUOI : la portée est un
 * objet distinct, déjà résolu par la session. Un responsable de formation porte
 * `read:structure` comme le staff à qui la garde l'ouvre — c'est la portée qui le
 * limite à sa filière, pas la permission.
 *
 * ⚠️ Une permission n'est PAS une garde : elle rend une action visible ou
 * absente (règle 3). Le refus qui fait autorité reste au serveur, à l'acte. Et
 * une permission plus large qu'une garde produit un bouton mort — pire qu'un
 * bouton absent.
 *
 * Ce fichier existe pour qu'aucun écran n'invente une clé. L'audit refuse toute
 * clé absente de cette liste : c'est le filet matrice↔gardes, côté interface.
 */
export const PERMISSIONS = [
  // Structure, charpente et calendrier.
  // La charpente — années, semestres, filières — n'est PAS la maquette : elle a
  // sa clé, portée par le gestionnaire académique.
  'read:structure', 'write:structure', 'validate:structure',
  'write:charpente', 'write:calendar',
  // MANDAT-12 (Q11) : écrire un module (Course) — la garde serveur MODULE_WRITER_ROLES (GA, EM).
  'write:modules',

  // Groupes et inscriptions
  'read:groups', 'write:groups',

  // Répartition de service — écrire et valider sont deux droits : un responsable
  // de formation répartit sans valider, le directeur des études valide sans
  // répartir.
  'read:service', 'write:service', 'validate:service',

  // Planning et examens. Planifier et publier restent deux clés bien que
  // l'acteur soit le même aujourd'hui : publier vaut CONVOCATION, l'acte a des
  // effets externes. Déroger change d'acteur au milieu du geste.
  'read:planning', 'write:planning', 'publish:planning', 'derogate:planning',
  'write:exams',

  // Notes et délibération
  'control:grades', 'deliberate', 'close:deliberation',
  // S2 — MANDAT-41, lot 5 (DEC-392) : la page se lit par ceux qui instruisent et ceux qui siègent ; clore revient à la présidence du jury.
  'read:deliberation',
  // MANDAT-14 (C15) : les inscriptions aux MHC (étape 5) — l'EM, le GA et le DE
  // les lisent (garde MHC_READ_ROLES ; Q5 et P12 du verdict PC1), l'EM seul
  // décide (MHC_DECISION_ROLES). Lire n'est pas décider : deux clés.
  'read:mhc', 'decide:mhc',

  // Dossiers. `arbitrate:leave` et `decide:appeal` étaient une seule clé jusqu'à
  // la version 02 : l'arbitrage d'un congé appartient au Director, la décision
  // d'appel disciplinaire à la Direction. Deux actes, deux acteurs, deux clés.
  'read:dossiers', 'instruct:dossiers', 'decide:dossiers',
  // AN-06 (M1) : clé DÉDIÉE de la file « sans décideur » — porteurs matrice :
  // DE, Direction, Director (STALLED_DOSSIERS_BEARERS, permission_matrix.py).
  'read:stalled_dossiers',
  'arbitrate:leave', 'decide:appeal',

  // Conseil pédagogique — préparer n'est pas tenir.
  'read:council', 'prepare:council', 'hold:council',

  // Documents
  'emit:documents',
  // MANDAT-16 (L4-E) : les reliquats — lire (GA, EM, DE, Direction, Director) ; prescrire (GA). Les autres actes se
  // montrent par reliquat (`available_acts` rendus par le serveur pour le lecteur).
  'read:debts', 'prescribe:debts',

  // Diplomation — présenter une éligibilité n'est pas la décider.
  'read:graduation', 'present:graduation', 'decide:graduation',

  // Clôture et administration. `close:year` appartient au **Director**, non à la
  // Direction : deux rôles de nom voisin, confondus dans la version 01.
  'close:year', 'grant_role',

  // MANDAT-14 (C7, D-RECHERCHE-PERSONNE-01) : chercher une personne (étudiants
  // et personnel) — le personnel de gestion (garde PEOPLE_SEARCH_ROLES), un RF
  // dans la portée de sa filière.
  'read:people',

  // S1 — MANDAT-39 (lot 13) : lire les séances de présence et y désigner un remplaçant (garde REPLACEMENT_ROLES).
  'assign:replacement',
  // Lot 14 : créer la séance de présence d'une séance du planning (garde CREATION_ROLES, le DocPerm « create »).
  'create:attendance',
  // Lot 15 : instruire les absences justifiées (garde ABSENCE_DECISION_ROLES).
  'decide:absences',
  // Lot 19 : comparer les codes des filières (garde RUN_ROLES de structure_reconciliation).
  'run:reconciliation',
  // Lot 23 : lire l'état des clés des boîtiers de présence (garde INFRA_READ_ROLES).
  'read:attendance_infra',
  // Lot 24 : déclarer les groupes d'un responsable de programme (garde PERIMETRE_ROLES, le DocPerm d'écriture).
  'create:attendance_scope',

  // S1 — MANDAT-40 (lot 32) : lever un blocage financier, et lire ceux qui sont actifs (garde ROLES_DE_LA_DEROGATION).
  'lift:financial_block',
  // S1 — MANDAT-40 (lot 35) : lire les documents obligatoires (EM, Quality Manager, Director) ; les actes viennent du serveur.
  'read:mandatory_documents',
  // S1 — MANDAT-40 (lot 48) : lire les questionnaires d'évaluation et choisir lequel sert (EM, Quality Manager) ; la rédaction vient du serveur.
  'read:questionnaires',

  // S2 — MANDAT-41 (lot 4, DEC-395) : tenir la liste des signataires des pièces, au Directeur (garde TENEURS).
  'write:signatories',
  // Lot 6 (DEC-394) : lire les stages (EM, Director ; garde LECTEURS de `internship_app.api.suivi`) ; répondre aux demandes de support
  // (les rôles que l'annuaire des services charge d'un service ; garde REPONDANTS).
  'read:internships', 'answer:support',
  // Lot 6, droits : décider des demandes de modification de note, dans ses filières pour le Program Manager (Q-39-16) ; lire les réorientations
  // de ses filières, au Responsable de formation (Q-40-14).
  'decide:grade_changes', 'read:reorientations',
  // S2 — MANDAT-41 (lot 10) : lire les indicateurs (EM, RF, Quality Manager, Director) ; suivre les campagnes d'évaluation (les mêmes, et GA).
  'read:indicators',
  'read:campaigns',
];

/** Pour une recherche en temps constant, dans l'audit comme à l'exécution. */
export const PERMISSION_SET = new Set(PERMISSIONS);

/**
 * Vrai si la clé appartient au vocabulaire. Aucun écran n'appelle ceci — c'est
 * l'audit qui s'en sert. Un écran pose une question à la session (`can()`), il
 * ne valide pas son propre vocabulaire.
 */
export const isKnownPermission = (key) => PERMISSION_SET.has(key);

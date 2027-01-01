/**
 * Grappes 9 à 11 · fin de cycle — DOCUMENTS, CLÔTURE, DIPLOMATION, RÔLES.
 *
 * Quatre domaines dans un module, parce qu'ils partagent une même mécanique de
 * fin de parcours et non parce qu'ils se ressemblent. Ce qu'ils ont en commun :
 *
 *   — un ACTE terminal qui produit un objet opposable (un document émis, une
 *     année close, un diplôme au registre, une dotation de rôle) ;
 *   — et une réserve : chacun reste réversible ou continuable APRÈS son acte, et
 *     c'est ce que les écrans doivent dire.
 *
 * ⚠️ Les statuts portés ici sont le vocabulaire du SERVEUR ; les vues les
 * traduisent en pastilles avec un libellé explicite.
 */

/* ══════════════ GRAPPE 9 · DOCUMENTS ══════════════ */

/**
 * LE CATALOGUE EST RESTREINT AU SOUS-ENSEMBLE DEMANDABLE.
 *
 * ⚠️ `requestable: false` n'est pas un droit manquant : c'est un document qui
 * n'appartient PAS à cette file. Le diplôme et l'attestation de réussite sont
 * émis par la diplomation, à l'issue du cursus — les faire apparaître comme
 * demandables ici enverrait l'étudiant frapper à la mauvaise porte, et l'agent
 * refuserait une demande qu'il n'aurait jamais dû recevoir.
 *
 * Ils figurent donc dans le catalogue, EXPLIQUÉS et non masqués : masquer
 * laisserait croire à un oubli.
 */
const CATALOGUE = [
  { key: 'releve_s', label: 'Relevé de notes semestriel', requestable: true,
    condition: 'Le semestre doit être délibéré.',
    source: 'Scolarité' },
  { key: 'releve_a', label: 'Relevé de notes annuel', requestable: true,
    condition: 'Les deux semestres de l’année doivent être délibérés.',
    source: 'Scolarité' },
  { key: 'attestation_inscription', label: 'Attestation d’inscription', requestable: true,
    condition: 'Une inscription active sur l’année demandée.',
    source: 'Scolarité' },
  { key: 'certificat_scolarite', label: 'Certificat de scolarité', requestable: true,
    condition: 'Une inscription active sur l’année demandée.',
    source: 'Scolarité' },
  { key: 'diplome', label: 'Diplôme', requestable: false,
    condition: 'Émis par la diplomation, à l’issue du cursus — jamais sur demande ici.',
    source: 'Diplomation' },
  { key: 'attestation_reussite', label: 'Attestation de réussite', requestable: false,
    condition: 'Émise par la diplomation avec la décision du jury — jamais sur demande ici.',
    source: 'Diplomation' },
];

/**
 * ⚠️ AUCUN CHAMP D'EXEMPLAIRE. Il n'y a rien à compter, rien à retirer : un
 * document émis porte un CODE DE VÉRIFICATION PUBLIQUE et se télécharge autant de
 * fois que nécessaire.
 *
 * ⚠️ ET LE CODE NAÎT DE L'ÉMISSION. `verification_code` vaut `null` tant que le
 * document n'est pas émis — l'afficher avant l'acte promettrait un code qui
 * n'existe pas encore, et l'agent le lirait comme une pièce du dossier.
 */
const REQUESTS = [
  { name: 'DOC-2027-0188', student: 'ETU-24-0203', student_name: 'Yasmine Toko',
    program_label: 'L2 Génie logiciel', doc: 'releve_s', doc_label: 'Relevé semestriel S1',
    received_on: '14 mars à 09 h 12', purpose: 'Dossier de candidature',
    issuable: true, blocked_reason: null, verification_code: null,
    issued_on: null, issued_by: null, refused_on: null, refusal_reason: null,
    status: 'recue', status_label: 'À traiter',
    checks: [
      { label: 'Période demandée', value: 'Semestre 1' },
      { label: 'Délibération', value: 'Tenue le 12 février 2027' },
      { label: 'Crédits portés', value: '30' },
      { label: 'Note en contrôle', value: 'Aucune' },
    ],
    lines: [
      { code: 'UE 3.1', label: 'Développement logiciel', ects: 9, average: '13,25', outcome: 'Acquise' },
      { code: 'UE 3.2', label: 'Mathématiques appliquées', ects: 6, average: '11,00', outcome: 'Acquise' },
      { code: 'UE 3.3', label: 'Compétences transversales', ects: 3, average: '14,50', outcome: 'Acquise' },
      { code: 'UE 3.4', label: 'Systèmes et réseaux', ects: 9, average: '9,75', outcome: 'Compensée' },
      { code: 'UE 3.5', label: 'Anglais professionnel', ects: 3, average: '12,00', outcome: 'Acquise' },
    ] },
  { name: 'DOC-2027-0187', student: 'ETU-24-0112', student_name: 'Ange Sossou',
    program_label: 'L3 Génie logiciel', doc: 'releve_a', doc_label: 'Relevé annuel 2025-2026',
    received_on: '13 mars à 16 h 40', purpose: 'Employeur',
    issuable: true, blocked_reason: null, verification_code: null,
    issued_on: null, issued_by: null, refused_on: null, refusal_reason: null,
    status: 'recue', status_label: 'À traiter',
    checks: [
      { label: 'Période demandée', value: 'Année 2025-2026' },
      { label: 'Délibération', value: 'Tenue le 30 juillet 2026' },
      { label: 'Crédits portés', value: '60' },
      { label: 'Note en contrôle', value: 'Aucune' },
    ],
    lines: [] },
  { name: 'DOC-2027-0186', student: 'ETU-24-0189', student_name: 'Fabrice Ahodékon',
    program_label: 'L1 Math-Info', doc: 'releve_s', doc_label: 'Relevé semestriel S1',
    received_on: '12 mars à 11 h 02', purpose: 'Bourse',
    issuable: false,
    blocked_reason: 'Le semestre 1 de L1 Math-Info n’est pas délibéré : le jury est prévu le '
      + '28 juillet 2027. Un relevé engage l’établissement sur des notes définitives — '
      + 'celles-ci peuvent encore changer.',
    verification_code: null,
    issued_on: null, issued_by: null, refused_on: null, refusal_reason: null,
    status: 'incomplete', status_label: 'Semestre non délibéré',
    checks: [
      { label: 'Période demandée', value: 'Semestre 1' },
      { label: 'Délibération', value: 'Non tenue' },
      { label: 'Crédits portés', value: '—' },
      { label: 'Note en contrôle', value: '4 en attente' },
    ],
    lines: [] },
  { name: 'DOC-2027-0185', student: 'ETU-24-0147', student_name: 'Grâce Aïvodji',
    program_label: 'M1 Systèmes d’information', doc: 'releve_a', doc_label: 'Relevé annuel 2026-2027',
    received_on: '11 mars à 08 h 21', purpose: 'Dossier de candidature',
    issuable: false,
    blocked_reason: 'Un relevé annuel exige les deux semestres délibérés. Le semestre 1 l’est ; '
      + 'le semestre 2 le sera après le jury du 28 juillet 2027.',
    verification_code: null,
    issued_on: null, issued_by: null, refused_on: null, refusal_reason: null,
    status: 'incomplete', status_label: '1 semestre sur 2',
    checks: [
      { label: 'Période demandée', value: 'Année 2026-2027' },
      { label: 'Délibération', value: '1 semestre sur 2' },
      { label: 'Crédits portés', value: '30 sur 60' },
      { label: 'Note en contrôle', value: 'Aucune' },
    ],
    lines: [] },
  { name: 'DOC-2027-0184', student: 'ETU-23-0091', student_name: 'Serge Bocco',
    program_label: 'L2 Génie logiciel', doc: 'attestation_inscription',
    doc_label: 'Attestation d’inscription', received_on: '10 mars à 14 h 55', purpose: null,
    issuable: true, blocked_reason: null, verification_code: 'ATT-2C07-55BX',
    issued_on: '10 mars', issued_by: 'A. Kponou', refused_on: null, refusal_reason: null,
    status: 'valide', status_label: 'Émise le 10 mars',
    checks: [
      { label: 'Période demandée', value: 'Année 2026-2027' },
      { label: 'Inscription', value: 'Active' },
      { label: 'Crédits portés', value: '—' },
      { label: 'Note en contrôle', value: 'Sans objet' },
    ],
    lines: [] },
  { name: 'DOC-2026-0902', student: 'ETU-24-0164', student_name: 'Rachid Ouédraogo',
    program_label: 'L2 Génie logiciel', doc: 'releve_a', doc_label: 'Relevé annuel 2025-2026',
    received_on: '4 septembre à 10 h 08', purpose: null,
    issuable: false, blocked_reason: null, verification_code: null,
    issued_on: null, issued_by: null, refused_on: '5 septembre',
    refusal_reason: 'Demande prématurée — l’année 2025-2026 n’était pas complète à la demande. '
      + 'Vous pouvez la reformuler.',
    status: 'renvoyee', status_label: 'Refusée le 5 septembre',
    checks: [], lines: [] },
];

/**
 * LES DEUX CATÉGORIES DE REFUS, déclarées et non rédigées à la main.
 *
 * ⚠️ La distinction n'est pas cosmétique : « prématurée » dit à l'étudiant qu'il
 * pourra reformuler, « irrecevable » dit que non. Les confondre laisse quelqu'un
 * attendre indéfiniment, ou renoncer à tort.
 */
export const REFUSAL_CATEGORIES = [
  { key: 'prematuree', label: 'La demande est prématurée', reformulable: true,
    examples: 'Semestre non délibéré, année incomplète.' },
  { key: 'irrecevable', label: 'La demande est irrecevable', reformulable: false,
    examples: 'Période hors scolarité, document inexistant, document émis par un autre service.' },
];

/* MANDAT-14 (G-M4, C1) — LA FORME DU SERVEUR, `document_requests.list_document_requests` :
 * `{items, count, counts, pending, oldest_pending, refusal_categories, catalogue, may_be_truncated}`.
 * Les libellés, le catalogue et le vocabulaire des refus sont ceux du serveur ; le monde est celui du simulacre
 * (« nous sommes le 10 septembre 2026 ») : l'année 2025-2026 est close, son relevé s'émet ; le premier semestre de
 * 2026-2027 court, son relevé attend. P18 : les matricules à la forme du simulacre. */
const C1_BASE = { student: null, programs: ['L-GL'], program_label: 'Licence Génie logiciel', academic_term: null,
  eligibility_note: null, issuable: null, blocked_reason: null, refusal_category: null, refusal_label: null,
  reformulable: null, refusal_reason: null, refused_on: null, issued_document: null, issued_on: null,
  verification_code: null, document_uuid: null };
const NOTE_S7 = 'Relevé semestriel INDISPONIBLE pour l’instant : le semestre 2026-2027 (S7) n’est pas encore '
  + 'publié (délibération non clôturée). La demande reste en file.';
const C1_ITEMS = [
  { ...C1_BASE, name: 'DRQ-2026-00091', student: 'ETU-25-0133', student_name: 'Marie Kponou',
    document_type: 'releve_officiel_semestriel', doc_label: 'Relevé officiel semestriel', academic_year: '2025-2026',
    academic_term: '2025-2026 (S2)', status: 'Demandée', status_label: 'En attente de traitement',
    requested_on: '2026-09-04', eligibility_note: 'Le semestre est publié.', issuable: true },
  { ...C1_BASE, name: 'DRQ-2026-00092', student: 'ETU-25-0087', student_name: 'Ange Sossou',
    document_type: 'releve_annuel', doc_label: 'Relevé annuel', academic_year: '2025-2026', status: 'Demandée',
    status_label: 'En attente de traitement', requested_on: '2026-09-07',
    eligibility_note: 'Les deux semestres sont publiés.', issuable: true },
  { ...C1_BASE, name: 'DRQ-2026-00094', student: 'ETU-24-0147', student_name: 'Grâce Aïvodji',
    programs: ['M-SI'], program_label: 'Master Systèmes d’information', document_type: 'releve_officiel_semestriel',
    doc_label: 'Relevé officiel semestriel', academic_year: '2026-2027', academic_term: '2026-2027 (S7)',
    status: 'Demandée', status_label: 'En attente de traitement', requested_on: '2026-09-09',
    eligibility_note: NOTE_S7, issuable: false, blocked_reason: NOTE_S7 },
  { ...C1_BASE, name: 'DRQ-2026-00089', student: 'ETU-24-0164', student_name: 'Rachid Ouédraogo',
    programs: ['L-SIG', 'L-GL'], program_label: 'Licence Systèmes d’information et gestion, Licence Génie logiciel',
    document_type: 'releve_annuel', doc_label: 'Relevé annuel', academic_year: '2025-2026', status: 'Émise',
    status_label: 'Émise', requested_on: '2026-09-01', eligibility_note: 'Les deux semestres sont publiés.',
    issued_document: 'AID-2026-00131', issued_on: '2026-09-03', verification_code: 'LNM-4H2P-9XQ7',
    document_uuid: '9b0e5d7c-2a41-4f6e-8c3b-71d2e0a4f915', document_number: 'RA-2526-000131', version: 1, specimen: false,
    signatory_name: 'Dossa SPÉCIMEN', signatory_quality: 'Le Directeur' },
  { ...C1_BASE, name: 'DRQ-2026-00087', student: 'ETU-23-0091', student_name: 'Serge Bocco',
    document_type: 'releve_annuel', doc_label: 'Relevé annuel', academic_year: '2026-2027', status: 'Refusée',
    status_label: 'Refusée', requested_on: '2026-09-01', refusal_category: 'prematuree',
    refusal_label: 'La demande est prématurée', reformulable: true, refused_on: '2026-09-02',
    refusal_reason: 'L’année 2026-2027 commence : le relevé annuel se demande après les deux jurys.' },
];
const C1_CATALOGUE = [
  { document_type: 'releve_officiel_semestriel', label: 'Relevé officiel semestriel', requestable: true, reason: null },
  { document_type: 'releve_annuel', label: 'Relevé annuel', requestable: true, reason: null },
  { document_type: 'attestation_scolarite', label: 'Certificat de scolarité', requestable: false,
    reason: 'Ne se demande pas par cette file : la scolarité le délivre directement, il ne dépend que de l’inscription.' },
  { document_type: 'attestation_reussite', label: 'Attestation de réussite', requestable: false,
    reason: 'Délivrée par la diplomation, après la décision du jury de diplôme.' },
  { document_type: 'diplome', label: 'Diplôme', requestable: false,
    reason: 'Délivré par la diplomation, après la décision du jury de diplôme.' },
  { document_type: 'supplement_diplome', label: 'Supplément au diplôme', requestable: false,
    reason: 'Préparé, pas encore délivré : la description du programme manque.' },
];

/** 🟢 `list_document_requests(status, limit)` — la forme C1 (MANDAT-14). */
export function documentRequests(params = {}) {
  const counts = { 'Demandée': 3, 'Émise': 1, 'Refusée': 1 };
  const base = { refusal_categories: REFUSAL_CATEGORIES, catalogue: C1_CATALOGUE, may_be_truncated: false };
  if (params.__empty) {
    return { ...base, items: [], count: 0, counts: { 'Demandée': 0, 'Émise': 0, 'Refusée': 0 }, pending: 0,
      oldest_pending: null };
  }
  const items = params.status ? C1_ITEMS.filter((r) => r.status === params.status) : C1_ITEMS;
  return { ...base, items, count: 5, counts, pending: counts['Demandée'], oldest_pending: '2026-09-04' };
}

/** 🟢 `get_document_request(name)` — une demande, la même forme ; un nom inconnu lève. */
export function documentRequest(params = {}) {
  if (params.__empty) return null;
  const row = C1_ITEMS.find((r) => r.name === params.name);
  if (!row) {
    throw Object.assign(new Error('Demande inconnue : ' + params.name), { code: 'NOT_FOUND' });
  }
  return row;
}

/* ══════════════ GRAPPE 9 · CLÔTURE D'ANNÉE ══════════════ */

// MANDAT-16 (G-E6, D-FRONT-CLOTURE-LECTURE-01) : la clôture ne montre plus que ce que `get_year_status` rend. Les
// anomalies, continuations et « ce que la clôture produit » de cette fixture, que personne ne calcule, sont retirés ;
// la forme du serveur vit dans `fixtures-l4e.js` (`yearStatus`, `reopenYear`).

/* ══════════════ GRAPPE 10 · DIPLOMATION ══════════════ */

/**
 * L'ÉLIGIBILITÉ EST PRÉSENTÉE, JAMAIS DÉCIDÉE (Art. 45).
 *
 * ⚠️ `eligible` est un CONSTAT calculé, et le jury reste souverain : il peut
 * attribuer le diplôme à un dossier non éligible par indulgence motivée. L'écran
 * ne doit donc jamais présenter `eligible: false` comme un refus — c'est une pièce
 * au dossier, pas une conclusion.
 *
 * ⚠️ ET LA MENTION EST UN DÉRIVÉ IMPOSÉ (Art. 49) : bornes exactes, aucun arrondi,
 * absente sous 10,00. Elle s'affiche, elle ne se saisit jamais. Le contrôleur la
 * pose au dossier DIPLÔMÉ (`graduation_dossier.py`, `MENTION_TABLE`) ; ailleurs elle
 * est vide. MANDAT-16 (X5) : la table de ce simulacre s'arrêtait à « Très bien » et
 * n'avait pas « Excellent » (≥ 18) — elle est celle du contrôleur, mot pour mot.
 */
const MENTIONS = [
  { from: 18, label: 'Excellent' },
  { from: 16, label: 'Très Bien' },
  { from: 14, label: 'Bien' },
  { from: 12, label: 'Assez Bien' },
  { from: 10, label: 'Passable' },
];

/** La mention, dérivée de la moyenne. Aucun arrondi : la borne est stricte. */
export function mentionOf(average) {
  if (average == null || average < 10) return null;
  const hit = MENTIONS.find((m) => average >= m.from);
  return hit ? hit.label : null;
}

/**
 * MANDAT-16 (X5, D-FRONT-DIPLOMATION-LECTURE-01) — LA FORME DE `list_graduation_dossiers`.
 *
 * Ce que ce simulacre portait et que le dossier ne garde nulle part est retiré : la
 * « situation financière » et le « certificat de licence » (aucun champ, aucune
 * condition de `_compute_eligibility`), le jury nommé et daté d'une session (le jury
 * est celui DU dossier, sans date d'ouverture gardée), la condition des félicitations
 * à 16 (le service dit 18). Les conditions sont celles que le dossier garde : crédits
 * (avec les crédits reconnus), semestres validés, MHC validés, et, pour une licence,
 * les examens nationaux attestés.
 */
const SEATS = {
  presidence: 'Présidence (directeur de l\'institution)',
  de: 'Directeur des Études',
  rf: 'Responsable de formation',
};
const JURY = [
  { seat: SEATS.presidence, user: 'direction@lanem.bj', person: 'R. Dossou-Yovo' },
  { seat: SEATS.de, user: 'e.gbaguidi@lanem.bj', person: 'Étienne Gbaguidi' },
  { seat: SEATS.rf, user: 'm.lawson@lanem.bj', person: 'Marie Lawson' },
];

/** Les conditions de l'Art. 45, rédigées comme le serveur les rédige (`_graduation_conditions`). */
function conditionsOf(r) {
  if (r.status === 'Brouillon') return [];
  const out = [
    { label: 'Crédits du cursus acquis', value: r.credits_earned + ' / ' + r.required_credits,
      met: r.credits_earned >= r.required_credits,
      note: r.credits_recognized ? 'Dont ' + r.credits_recognized + ' reconnus par la commission (Art. 42.14).' : null },
    { label: 'Tous les semestres du cursus validés', value: r.all_semesters_validated ? 'Oui' : 'Non',
      met: r.all_semesters_validated, note: null },
    { label: 'Modules hors crédits obligatoires validés', value: r.all_mhc_validated ? 'Oui' : 'Non',
      met: r.all_mhc_validated, note: null },
  ];
  if (r.national_exam_required) {
    out.push({ label: 'Examens nationaux (Art. 45.1)',
      value: r.exam_attested_on ? 'Attestés le ' + r.exam_attested_on + ' par Aïcha Kponou' : 'Non attestés',
      met: !!r.exam_attested_on,
      note: 'Attestation saisie et tracée : une donnée, jamais un calcul.' });
  }
  return out;
}

const STATUS_LABEL = {
  Brouillon: () => 'Brouillon · éligibilité à présenter',
  'Présenté': (r) => 'Présenté ' + (r.eligibility_met ? 'éligible' : 'non éligible') + ' · jury à ouvrir',
  'En jury': (r) => 'Au jury · ' + (r.eligibility_met ? 'éligible' : 'non éligible'),
  'Ajourné': () => 'Ajourné · nouvelle présentation',
  'Non-attribué': () => 'Non attribué',
  'Émis': () => 'Diplômé · diplôme émis',
  'Diplômé': () => 'Diplômé · émission à suivre',
};
const DECIDED = ['Diplômé', 'Ajourné', 'Non-attribué', 'Émis'];

/** Une ligne de la lecture, à partir de ce que le dossier garde. */
function row(r) {
  const presented = r.status !== 'Brouillon';
  const opened = ['En jury', ...DECIDED].includes(r.status);
  return {
    name: r.name, student: r.student, student_name: r.student_name,
    program: r.program, program_label: r.program_label,
    status: r.status, status_label: STATUS_LABEL[r.status](r),
    presented, presented_on: presented ? r.presented_on : null,
    eligibility_as_of: presented ? r.as_of : null,
    eligibility_met: !!r.eligibility_met, eligible: presented ? !!r.eligibility_met : null,
    conditions: conditionsOf(r),
    credits_earned: r.credits_earned, required_credits: r.required_credits,
    annual_average: presented ? r.annual_average : null,
    mention: ['Diplômé', 'Émis'].includes(r.status) ? mentionOf(r.annual_average) : null,
    decision: DECIDED.includes(r.status) ? (r.status === 'Émis' ? 'Diplômé' : r.status) : null,
    decided_on: r.decided_on || null, decided_by: r.decided_on ? 'direction@lanem.bj' : null,
    decided_by_name: r.decided_on ? 'R. Dossou-Yovo' : null,
    decision_reason: r.decision_reason || null, adjournment_deadline: r.adjournment_deadline || null,
    felicitations: !!r.felicitations_on,
    felicitations_note: r.felicitations_on
      ? 'Acte du jury (Art. 49.1), le ' + r.felicitations_on + ' par R. Dossou-Yovo. La condition calculable — '
        + 'moyenne ≥ 18 — ' + (r.annual_average >= 18 ? 'est atteinte' : 'n\'est pas atteinte')
        + ' ; le parcours sans redoublement est vérifié par le jury, le système ne le connaît pas.'
      : null,
    documents: ['Diplômé', 'Émis'].includes(r.status) ? [
      { kind: 'Attestation de réussite', type: 'attestation_reussite', due: '15 jours après la décision',
        registry: r.attestation || null, code: r.attestation ? r.attestation_code : null,
        issued_on: r.attestation ? r.attestation_on : null },
      { kind: 'Diplôme', type: 'diplome', due: '3 mois, après l\'attestation', registry: null, code: null, issued_on: null },
    ] : [],
    jury: { opened, members: opened ? JURY : [] },
  };
}

const DOSSIERS = [
  { name: 'GRAD-2027-00041', student: 'ETU-22-0007', student_name: 'Aline Hounkpè',
    program: 'L3-GL', program_label: 'L3 Génie logiciel', status: 'Diplômé',
    credits_earned: 180, required_credits: 180, credits_recognized: 0,
    all_semesters_validated: true, all_mhc_validated: true, national_exam_required: true,
    exam_attested_on: '08/07/2027', eligibility_met: true, presented_on: '2027-07-10', as_of: '2027-07-28',
    annual_average: 15.82, decided_on: '2027-07-28', felicitations_on: '28/07/2027',
    attestation: 'ADOC-2027-00041', attestation_code: '9K217DMB', attestation_on: '2027-07-30' },
  { name: 'GRAD-2027-00042', student: 'ETU-22-0019', student_name: 'Kossi Amoussou',
    program: 'L3-GL', program_label: 'L3 Génie logiciel', status: 'Ajourné',
    credits_earned: 174, required_credits: 180, credits_recognized: 6,
    all_semesters_validated: false, all_mhc_validated: true, national_exam_required: true,
    exam_attested_on: '08/07/2027', eligibility_met: false, presented_on: '2027-07-10', as_of: '2027-07-28',
    annual_average: 11.4, decided_on: '2027-07-28', adjournment_deadline: '2027-09-30',
    decision_reason: 'Six crédits manquants sur l’unité 5.4. Nouvelle présentation à la '
      + 'session de rattrapage de septembre.' },
  { name: 'GRAD-2027-00043', student: 'ETU-22-0033', student_name: 'Bénédicte Zinsou',
    program: 'L3-SI', program_label: 'L3 Systèmes d’information', status: 'En jury',
    credits_earned: 180, required_credits: 180, credits_recognized: 0,
    all_semesters_validated: true, all_mhc_validated: true, national_exam_required: true,
    exam_attested_on: null, eligibility_met: false, presented_on: '2027-07-10', as_of: '2027-07-20',
    annual_average: 13.05 },
  { name: 'GRAD-2027-00044', student: 'ETU-22-0058', student_name: 'Firmin Adjovi',
    program: 'L3-GL', program_label: 'L3 Génie logiciel', status: 'En jury',
    credits_earned: 180, required_credits: 180, credits_recognized: 0,
    all_semesters_validated: true, all_mhc_validated: true, national_exam_required: true,
    exam_attested_on: '08/07/2027', eligibility_met: true, presented_on: '2027-07-10', as_of: '2027-07-20',
    annual_average: 12.6 },
  { name: 'GRAD-2027-00045', student: 'ETU-22-0071', student_name: 'Rachidatou Bello',
    program: 'L3-SI', program_label: 'L3 Systèmes d’information', status: 'Brouillon',
    credits_earned: 0, required_credits: 0, credits_recognized: 0,
    all_semesters_validated: false, all_mhc_validated: false, national_exam_required: false,
    eligibility_met: false },
].map(row);

/**
 * `list_graduation_dossiers(status?)` — la forme du serveur : `dossiers`, les
 * décomptes sur TOUS les dossiers, les trois issues et la règle du jury.
 *
 * ⚠️ LE JURY EST UNE COMPOSITION, pas un bouton (Art. 46) : une présidence, un
 * directeur des études, au moins un responsable de formation. Le contrôleur la
 * vérifie à l'ouverture du jury ; la lecture rend le jury DU dossier, l'écran ne
 * recompte pas la règle.
 */
const OUTCOMES = [
  { decision: 'Diplômé', label: 'Diplômé', needs_reason: false, needs_deadline: false,
    note: 'Sur un dossier non éligible, la décision reste possible : elle devient une '
      + 'indulgence, et le motif devient obligatoire.' },
  { decision: 'Ajourné', label: 'Ajourné', needs_reason: true, needs_deadline: true,
    note: 'Motif obligatoire, et le délai du complément fixé par le jury.' },
  { decision: 'Non-attribué', label: 'Non attribué', needs_reason: true, needs_deadline: false,
    note: 'Motif obligatoire ; le recours de l\'Art. 53 reste ouvert.' },
];
const JURY_RULE = 'le directeur de l\'institution (présidence, un siège), le directeur des études '
  + '(un siège) et au moins un responsable de formation.';

export function graduationDossiers(params = {}) {
  const base = { outcomes: OUTCOMES, jury_rule: JURY_RULE };
  if (params.__empty) return { ...base, count: 0, eligible: 0, decided: 0, dossiers: [] };
  const rows = params.status ? DOSSIERS.filter((r) => r.status === params.status) : DOSSIERS;
  return {
    ...base,
    dossiers: rows,
    count: DOSSIERS.length,
    eligible: DOSSIERS.filter((r) => r.presented && r.eligibility_met).length,
    decided: DOSSIERS.filter((r) => r.decision).length,
  };
}

/** `get_graduation_dossier(name)` — un nom inconnu lève : jamais un dossier voisin. */
export function graduationDossier(params = {}) {
  if (params.__empty) return null;
  const found = DOSSIERS.find((r) => r.name === params.name);
  if (!found) {
    throw Object.assign(new Error('Dossier de diplomation inconnu : ' + params.name), { code: 'NOT_FOUND' });
  }
  return found;
}

/* ══════════════ GRAPPE 11 · ATTRIBUTION DES RÔLES ══════════════ */

/**
 * `scope.kind` PORTE TOUT L'ÉCRAN (T5, note de `list_role_grants`).
 *
 * Quatre valeurs, et ce ne sont pas quatre nuances d'une même chose :
 *   — `nature`   : le rôle est global, il n'y a rien à cloisonner ;
 *   — `liaison`  : une filière est liée, le cloisonnement joue ;
 *   — `annulee`  : une filière est liée MAIS un cumul la neutralise. La liaison
 *                  reste enregistrée et reprendra effet si le cumul cesse ;
 *   — `nulle`    : rôle cloisonnable sans liaison — la personne NE VOIT RIEN,
 *                  et ne le sait probablement pas.
 *
 * ⚠️ Une simple liste de filières obligerait l'écran à deviner pourquoi elle est vide.
 * `reason` est rédigé au serveur : l'écran l'affiche tel quel plutôt que de
 * réimplémenter la matrice des rôles dans un navigateur.
 */
const GRANTS = [
  { person: 'PER-0007', name: 'Aïcha Kponou', email: 'a.kponou@lanem.bj',
    profile: 'Staff polyvalent',
    roles: ['Gestionnaire académique', 'Responsable de formation', 'Education Manager',
      'Directeur des Études'],
    scope: { kind: 'annulee', program: 'L2 Génie logiciel',
      reason: 'Les rôles Gestionnaire académique et Education Manager portent sur toutes les '
        + 'filières. Tant qu’elle les détient, la liaison à L2 Génie logiciel est sans effet — '
        + 'elle est enregistrée et reprendra si le cumul cesse.' },
    granted_on: '28 août 2026', granted_by: 'É. Gbaguidi',
    warnings: ['cumul_cloisonnement', 'proposition_validation'],
    status: 'incomplete', status_label: 'Cumul · cloisonnement annulé' },
  { person: 'PER-0012', name: 'Marie Lawson', email: 'm.lawson@lanem.bj',
    profile: 'Formation', roles: ['Responsable de formation'],
    scope: { kind: 'nulle', program: null,
      reason: 'Aucune filière liée. Le rôle est cloisonnable : sans liaison, elle ne voit rien — '
        + 'et rien ne le lui dit.' },
    granted_on: '28 août 2026', granted_by: 'É. Gbaguidi',
    warnings: ['portee_nulle'],
    status: 'anomalie', status_label: 'Portée nulle' },
  { person: 'PER-0003', name: 'Étienne Gbaguidi', email: 'e.gbaguidi@lanem.bj',
    profile: 'Direction des Études', roles: ['Directeur des Études'],
    scope: { kind: 'nature', program: null,
      reason: 'Rôle global par nature : il n’y a rien à cloisonner.' },
    granted_on: '2 juillet 2026', granted_by: 'Administration technique',
    warnings: [], status: 'valide', status_label: 'Conforme' },
  { person: 'PER-0001', name: 'Prudence Mensah', email: 'p.mensah@lanem.bj',
    profile: 'Direction', roles: ['Direction'],
    scope: { kind: 'nature', program: null,
      reason: 'Rôle global par nature : il n’y a rien à cloisonner.' },
    granted_on: '2 juillet 2026', granted_by: 'Administration technique',
    warnings: [], status: 'valide', status_label: 'Conforme' },
  { person: 'PER-0021', name: 'Sylvain Tossou', email: 's.tossou@lanem.bj',
    profile: 'Scolarité', roles: ['Gestionnaire académique', 'Intégration · rôle technique'],
    scope: { kind: 'nature', program: null,
      reason: 'Rôle global par nature : il n’y a rien à cloisonner.' },
    granted_on: '14 janvier 2027', granted_by: 'Administration technique',
    warnings: ['role_technique'],
    status: 'anomalie', status_label: 'Rôle technique sur un compte humain' },
  { person: 'PER-0044', name: 'Firmin Dossou', email: 'f.dossou@lanem.bj',
    profile: 'Formation', roles: ['Responsable de formation'],
    scope: { kind: 'liaison', program: 'L1 Math-Info',
      reason: 'Liaison armée : le cloisonnement joue, il ne voit que L1 Math-Info.' },
    granted_on: '4 septembre 2026', granted_by: 'É. Gbaguidi',
    warnings: [], status: 'valide', status_label: 'Conforme' },
];

/**
 * Les avertissements, RÉDIGÉS AU SERVEUR et acquittés par code.
 *
 * ⚠️ `exige_accuse` fait de la confirmation une DONNÉE, pas un clic : elle doit
 * voyager jusqu'au serveur et y être stockée, sinon elle n'aura existé que dans un
 * navigateur.
 */
export const GRANT_WARNINGS = {
  cumul_cloisonnement: {
    code: 'cumul_cloisonnement', exige_accuse: true,
    message: 'Ce cumul annule le cloisonnement. Les rôles portant sur toutes les filières '
      + 'neutralisent la liaison : la personne verra l’ensemble de l’établissement.' },
  proposition_validation: {
    code: 'proposition_validation', exige_accuse: true,
    message: 'Ce profil réunit la proposition et la validation d’une maquette. La même personne '
      + 'propose et valide : le maker-checker ne tient plus, et rien sur la maquette ne s’y '
      + 'accroche — contrairement aux dossiers, où l’exclusion par instructeur joue.' },
  portee_nulle: {
    code: 'portee_nulle', exige_accuse: false,
    message: 'Rôle cloisonnable sans filière liée : fermé par défaut. Le serveur ne compense pas '
      + 'ce vide par une portée implicite — il le renvoie comme anomalie.' },
  role_technique: {
    code: 'role_technique', exige_accuse: false,
    message: 'Rôle réservé aux comptes d’intégration. Il n’est pas attribuable à une personne, et '
      + 'le serveur le refuse même si une interface le proposait.' },
};

/** `list_role_grants(...)` — 🔴 aucun de ces points d'entrée n'existe (trou T5). */
export function roleGrants(params = {}) {
  // F3-FORMES : la FORME SERVEUR de list_role_holders — LISTE NUE de
  // porteurs {user, full_name, enabled, roles, decision_bearer_roles,
  // scope_report{origin, programs, note}, granted_on, granted_by}.
  // L'adaptateur (roles.js) reconstruit la forme écran.
  if (params.__empty) return [];
  const ORIGIN = { nature: 'par nature', liaison: 'par liaison',
    annulee: 'annulée par un cumul', nulle: 'nulle' };
  return GRANTS.map((g) => ({
    user: g.email, full_name: g.name, enabled: 1,
    roles: g.roles,
    decision_bearer_roles: g.roles.filter((r) =>
      ['Directeur des Études', 'Direction', 'Education Manager'].includes(r)),
    scope_report: {
      origin: ORIGIN[g.scope.kind] || g.scope.kind,
      programs: g.scope.program ? [g.scope.program] : null,
      note: g.scope.reason,
    },
    granted_on: '2026-08-28 14:12:00', granted_by: 'e.gbaguidi@lanem.bj',
  }));
}

/** Forme serveur de list_role_profiles (les gabarits applicables). */
export function roleProfiles() {
  return ['Scolarité', 'Formation', 'Études', 'Direction des Études',
    'Direction', 'Staff polyvalent'].map((p) => ({ profile: p }));
}

/**
 * `list_grant_anomalies()` — 🔴 trou T5. CALCULÉES, jamais stockées.
 *
 * ⚠️ Le troisième type existera dès le premier jour : les rôles attribués à la main
 * dans le Desk avant cet écran n'ont aucun accusé. Les afficher comme anomalies est
 * la seule façon de les régulariser.
 */
export function grantAnomalies(params = {}) {
  // F3-FORMES : la FORME SERVEUR — {count, holders_with_anomalies:[{user,
  // full_name, anomalies:[{type, message}]}], note}. Types RÉELS serveur.
  if (params.__empty) return { count: 0, holders_with_anomalies: [], note: '' };
  const flat = [
    { type: 'portee_nulle', user: 'm.lawson@lanem.bj', full_name: 'Marie Lawson',
      message: 'Responsable de formation sans filière liée depuis le 28 août 2026.' },
    { type: 'cumul_sans_accuse', user: 'a.kponou@lanem.bj', full_name: 'Aïcha Kponou',
      message: 'Cumul proposition / validation de maquette, sans accusé enregistré.' },
    { type: 'maker_checker_sans_accuse', user: 's.tossou@lanem.bj', full_name: 'Sylvain Tossou',
      message: 'Rôle d’intégration porté par un compte nominatif.' },
  ];
  const by = {};
  for (const a of flat) {
    by[a.user] = by[a.user] || { user: a.user, full_name: a.full_name, anomalies: [] };
    by[a.user].anomalies.push({ type: a.type, message: a.message });
  }
  return { count: flat.length, holders_with_anomalies: Object.values(by),
           note: 'Anomalies CALCULÉES, jamais stockées.' };
}

/**
 * `list_grant_journal(...)` — 🔴 trou T5.
 *
 * ⚠️ « AVANT ET APRÈS » plutôt que « rôle ajouté » : un an plus tard, la question
 * est l'état, pas le geste. Et le journal est une TRACE, jamais une garde — celui
 * qui détient les accès système contournerait toute garde applicative.
 */
export function grantJournal(params = {}) {
  // F3-FORMES : la FORME SERVEUR — liste NUE de get_assignment_journal :
  // {acted_on, acted_by, target_user, action, roles_before/after,
  // scopes_before/after, warnings_acknowledged, reason}.
  if (params.__empty) return [];
  return [
    { acted_on: '2026-08-28 14:12:00', acted_by: 'e.gbaguidi@lanem.bj',
      target_user: 'a.kponou@lanem.bj', action: 'add_role',
      roles_before: ['Gestionnaire académique', 'Responsable de formation (L2 GL)'],
      roles_after: ['Gestionnaire académique', 'Responsable de formation (L2 GL)', 'Education Manager'],
      scopes_before: ['L2 Génie logiciel'], scopes_after: ['L2 Génie logiciel'],
      warnings_acknowledged: ['cumul_cloisonnement'], reason: null },
    { acted_on: '2026-08-27 09:40:00', acted_by: 'e.gbaguidi@lanem.bj',
      target_user: 'j.yovo@lanem.bj', action: 'apply_profile',
      roles_before: [], roles_after: ['Responsable de formation'],
      scopes_before: [], scopes_after: [],
      warnings_acknowledged: [], reason: 'Prise de poste.' },
    { acted_on: '2026-08-26 16:05:00', acted_by: 'direction@lanem.bj',
      target_user: 's.tossou@lanem.bj', action: 'remove_role',
      roles_before: ['Education Manager', 'Directeur des Études'],
      roles_after: ['Education Manager'],
      scopes_before: [], scopes_after: [],
      warnings_acknowledged: [], reason: 'Fin de l’intérim.' },
  ];
}

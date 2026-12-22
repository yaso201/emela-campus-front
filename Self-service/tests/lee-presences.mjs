// tests/lee-presences.mjs — les écrans des présences de MANDAT-34 (lot B).
//
// Sur le comportement, jamais sur une ligne citée (V-LEARN-M24-08) : les fonctions des pages sont appelées pour de
// vrai (leur texte compilé, leurs dépendances en paramètres) ; les gabarits sont lus par leur arbre
// (`@vue/compiler-sfc`) et leurs liaisons évaluées. Les clics, sur la version servie, complètent la preuve
// (RAPPORT-MANDAT-34, G2).
//
// - D-FRONT-ACCEPTATION-INCOMPLETE-VERTE-01 : une acceptation dont des présences restent à requalifier
//   (`seances_non_requalifiees`) se lit en avertissement, jamais sous « C’est fait ».
// - D-PRESENCE-FOCUS-APRES-ACTE-01 : D3, après « Confirmer l’annulation », le focus va à la carte (ou au titre de la
//   liste), et un refus du serveur le reçoit là où il se lit ; D4, « Déclarer », « Justifier » et « Refuser… » se
//   ferment aussi par Échap, et leur fermeture rend le focus à leur bouton (ou à un repli nommé).
// - D-FRONT-PAPIER-PHRASE-EFFACEE-01 : la phrase de la ressaisie reste après le rechargement de la feuille ; tardive,
//   elle se lit en avertissement ; chaque ligne dit « Ressaisie tardive ».
//
//   Exécution : `node --test tests/lee-*.mjs`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@vue/compiler-sfc';

const SRC = new URL('../src/', import.meta.url);
const sfc = (rel) => parse(readFileSync(new URL(rel, SRC), 'utf8'), { filename: rel }).descriptor;
const ABSENCES = sfc('pages/AttendanceLeavesPage.vue');
const PAPIER = sfc('pages/AttendancePaperPage.vue');

// ── L'arbre d'un gabarit ─────────────────────────────────────────────────────────────────────────────────────────

const ELEMENT = 1;
const TEXTE = 2;
const INTERPOLATION = 5;
const ATTRIBUT = 6;
const DIRECTIVE = 7;

function* noeuds(node) {
  yield node;
  for (const enfant of node.children || []) yield* noeuds(enfant);
  for (const branche of node.branches || []) yield* noeuds(branche);
}

const elements = (descriptor) => [...noeuds(descriptor.template.ast)].filter((n) => n.type === ELEMENT);
const dans = (el) => [...noeuds(el)].filter((n) => n.type === ELEMENT);

function attribut(el, nom) {
  const a = el.props.find((p) => p.type === ATTRIBUT && p.name === nom);
  return a ? (a.value?.content ?? '') : undefined;
}

function liaison(el, nom) {
  const d = el.props.find((p) => p.type === DIRECTIVE && p.name === 'bind' && p.arg?.content === nom);
  return d ? d.exp?.content : undefined;
}

function sur(el, evenement, modificateur) {
  const d = el.props.find((p) => p.type === DIRECTIVE && p.name === 'on' && p.arg?.content === evenement
    && (!modificateur || p.modifiers.some((m) => (m.content ?? m) === modificateur)));
  return d ? d.exp?.content : undefined;
}

const siDe = (el) => el.props.find((p) => p.type === DIRECTIVE && p.name === 'if')?.exp?.content || '';

function texte(el) {
  return [...noeuds(el)]
    .map((n) => (n.type === TEXTE ? n.content : n.type === INTERPOLATION ? `{{${n.content.content}}}` : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Une expression du gabarit, évaluée dans une portée donnée (les noms qu'elle lit). Le texte est celui de la page du
 *  dépôt, lu par le test : jamais une entrée venue d'ailleurs. */
function evaluer(expression, portee) {
  assert.ok(expression, 'l’expression manque');
  const noms = Object.keys(portee);
  return new Function(...noms, `return (${expression});`)(...noms.map((n) => portee[n]));
}

// ── Les fonctions des pages, appelées pour de vrai ───────────────────────────────────────────────────────────────

/** Une fonction du script d'une page : son texte, ses seules dépendances en paramètres. Absente (sur `main`), le test
 *  tombe en échec, pas en erreur. */
function fonctionDe(descriptor, nom, dependances = []) {
  const m = descriptor.scriptSetup.content.match(
    new RegExp(`\\n(async )?function ${nom}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n\\}\\n`),
  );
  assert.ok(m, `${nom} manque à la page (ou n’a plus la forme \`function ${nom}(…) {…}\`)`);
  const fabrique = new Function(...dependances, `return ${m[1] || ''}function ${nom}(${m[2]}) {\n${m[3]}\n};`);
  const dependanceManquante = (erreur) => {
    if (erreur instanceof ReferenceError) assert.fail(`${nom} lit une dépendance que le test ne lui donne pas : ${erreur.message}`);
    throw erreur;
  };
  return (...valeurs) => {
    const fonction = fabrique(...valeurs);
    return (...args) => {
      try {
        const rendu = fonction(...args);
        // une fonction `async` lève par sa promesse
        return rendu instanceof Promise ? rendu.catch(dependanceManquante) : rendu;
      } catch (erreur) {
        return dependanceManquante(erreur);
      }
    };
  };
}

/** Le corps d'une fonction du script (pour les seuls gestes qui ne s'appellent pas hors de Vue). */
function corps(descriptor, nom) {
  const m = descriptor.scriptSetup.content.match(new RegExp(`\\n(?:async )?function ${nom}\\([^)]*\\) \\{\\n([\\s\\S]*?)\\n\\}\\n`));
  assert.ok(m, `${nom} manque à la page`);
  return m[1].replace(/^\s*\/\/.*$/gm, '');
}

/** Le script, sans la fonction nommée (pour chercher ailleurs ce qu'elle seule doit faire). */
function horsDe(descriptor, nom) {
  const script = descriptor.scriptSetup.content;
  const sans = script.replace(new RegExp(`\\n(?:async )?function ${nom}\\([^)]*\\) \\{\\n[\\s\\S]*?\\n\\}\\n`), '\n');
  assert.notEqual(sans, script, `${nom} manque à la page`);
  return sans;
}

/** Une constante du script (un littéral). */
function constante(descriptor, nom) {
  const m = descriptor.scriptSetup.content.match(new RegExp(`\\nconst ${nom} = ([\\s\\S]*?);\\n`));
  assert.ok(m, `${nom} manque à la page`);
  return new Function(`return (${m[1]});`)();
}

const ref = (value) => ({ value });

/** Un document simulé : des éléments par identifiant, qui notent qui reçoit le focus. */
function documentSimule(elements) {
  const focus = [];
  const parId = Object.fromEntries(Object.entries(elements).map(([id, desactive]) => [
    id, { id, disabled: desactive, focus() { focus.push(id); } },
  ]));
  return { focus, document: { getElementById: (id) => parId[id] || null } };
}

// ── D-FRONT-ACCEPTATION-INCOMPLETE-VERTE-01 ──────────────────────────────────────────────────────────────────────

test('D-FRONT-ACCEPTATION-INCOMPLETE-VERTE-01 : des présences restent à requalifier, l’acceptation se lit en avertissement', () => {
  const issue = fonctionDe(ABSENCES, 'issueDeLAcceptation')();
  const item = { student_name: 'A. Etudiant' };
  const phrase = 'A. Etudiant : demande AJ-1 acceptée ; l’étudiant est averti. La séance du 2 décembre ; à reprendre…';
  assert.deepEqual(issue({ message: phrase, seances_non_requalifiees: [{ attendance_session: 'S1' }] }, item),
    { success: '', aReprendre: phrase });
  assert.deepEqual(issue({ message: 'fait', seances_non_requalifiees: [] }, item), { success: 'fait', aReprendre: '' });
  assert.deepEqual(issue({ message: 'fait' }, item), { success: 'fait', aReprendre: '' });
  assert.deepEqual(issue(undefined, item), { success: 'A. Etudiant : demande acceptée.', aReprendre: '' });
  // l'acceptation écrit l'issue, les deux messages
  const c = corps(ABSENCES, 'accept');
  assert.match(c, /issueDeLAcceptation\(out, item\)/);
  assert.match(c, /success\.value = issue\.success/);
  assert.match(c, /aReprendre\.value = issue\.aReprendre/);
});

test('D-FRONT-ACCEPTATION-INCOMPLETE-VERTE-01 : un seul bloc de message, vert sans reste, « Attention » avec', () => {
  const blocs = elements(ABSENCES).filter((el) => el.tag === 'AlertBlock' && attribut(el, 'data-message-acte') !== undefined);
  assert.equal(blocs.length, 1, 'le bloc du message de l’acte');
  const bloc = blocs[0];
  const lire = (portee) => ({
    montre: evaluer(siDe(bloc), portee),
    severite: evaluer(liaison(bloc, 'severity'), portee),
    titre: evaluer(liaison(bloc, 'title'), portee),
    phrase: evaluer(liaison(bloc, 'description'), portee),
  });
  assert.deepEqual(lire({ success: '', aReprendre: 'reste' }),
    { montre: 'reste', severite: 'warning', titre: 'Acceptée, présences à reprendre', phrase: 'reste' });
  assert.deepEqual(lire({ success: 'fait', aReprendre: '' }),
    { montre: 'fait', severite: 'success', titre: 'C’est fait', phrase: 'fait' });
  // aucun autre bloc ne dit le succès : « C’est fait » n'a qu'une source
  const autres = elements(ABSENCES).filter((el) => el.tag === 'AlertBlock' && el !== bloc && /success|aReprendre/.test(
    `${siDe(el)} ${liaison(el, 'description') || ''}`));
  assert.deepEqual(autres, []);
  // tout ce qui efface le message efface aussi l'avertissement
  const effacer = fonctionDe(ABSENCES, 'effacerLeMessage', ['success', 'aReprendre']);
  const s = ref('fait'); const r = ref('reste');
  effacer(s, r)();
  assert.deepEqual([s.value, r.value], ['', '']);
  assert.doesNotMatch(horsDe(ABSENCES, 'effacerLeMessage'), /success\.value = ''/, 'un effacement oublie l’avertissement');
});

// ── D-PRESENCE-FOCUS-APRES-ACTE-01 — le repli du focus ───────────────────────────────────────────────────────────

test('D3, D4 : le focus va à l’élément, s’il est là et disponible ; sinon au repli ; en dernier, au message', async () => {
  const nextTick = async () => {};
  const MESSAGE = 'message-de-l-acte';
  const cas = [
    [{ cible: false, repli: false, [MESSAGE]: false }, ['cible']],
    [{ cible: true, repli: false }, ['repli']],
    [{ repli: false }, ['repli']],
    // un rechargement refusé ôte les listes (`mode` vide) : le message de l'acte reste
    [{ cible: true, [MESSAGE]: false }, [MESSAGE]],
    [{}, []],
  ];
  for (const [presents, attendu] of cas) {
    const { focus, document } = documentSimule(presents);
    await fonctionDe(ABSENCES, 'rendreLeFocus', ['nextTick', 'document', 'MESSAGE'])(nextTick, document, MESSAGE)(
      'cible', 'repli');
    assert.deepEqual(focus, attendu, JSON.stringify(presents));
  }
});

test('D3, D4 : les replis nommés sont focalisables par programme, et leur focus se voit (anneau opaque, 3:1)', () => {
  const els = elements(ABSENCES);
  const titre = els.find((el) => attribut(el, 'id') === 'titre-demandes');
  assert.equal(attribut(titre, 'tabindex'), '-1', 'le titre « Mes demandes »');
  const message = els.find((el) => attribut(el, 'data-message-acte') !== undefined);
  assert.equal(liaison(message, 'id'), 'MESSAGE');
  assert.equal(constante(ABSENCES, 'MESSAGE'), 'message-de-l-acte');
  assert.equal(attribut(message, 'tabindex'), '-1', 'le message de l’acte');
  const carte = els.find((el) => el.tag === 'li' && /^req in requests$/.test(
    el.props.find((p) => p.type === DIRECTIVE && p.name === 'for')?.exp?.content || ''));
  assert.equal(liaison(carte, 'id'), 'carteId(req)');
  assert.equal(attribut(carte, 'tabindex'), '-1', 'la carte de la demande');
  assert.equal(fonctionDe(ABSENCES, 'carteId')()({ name: 'AJ-1' }), 'demande-AJ-1');
  for (const el of [titre, message, carte]) assert.equal(liaison(el, 'class'), 'focusRepli');
  const anneau = constante(ABSENCES, 'focusRepli');
  assert.match(anneau, /(?:^|\s)focus-visible:ring-2(?:\s|$)/);
  const couleur = anneau.match(/focus-visible:ring-(ln-[a-z]+-\d+)(\/\d+)?(?=\s|$)/);
  assert.ok(couleur && !couleur[2], `l’anneau est translucide ou sans jeton : ${anneau}`);
  // ln-blue-600 (#1E62C4) sur les fonds où il se pose : la carte et le titre (blanc), les blocs de message
  const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const contraste = (a, b) => { const [x, y] = [lum(rvb(a)), lum(rvb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const config = readFileSync(new URL('../tailwind.config.js', import.meta.url), 'utf8');
  const jeton = (nom) => {
    const [, famille, nuance] = nom.match(/^(ln-[a-z]+(?:-bg)?)(?:-(\d+))?$/);
    const m = nuance
      ? config.match(new RegExp(`'${famille}':\\s*\\{[^}]*?${nuance}:\\s*'(#[0-9A-Fa-f]{6})'`))
      : config.match(new RegExp(`'${famille}':\\s*'(#[0-9A-Fa-f]{6})'`));
    assert.ok(m, `jeton ${nom} introuvable`);
    return m[1];
  };
  for (const fond of ['#FFFFFF', jeton('ln-success-bg'), jeton('ln-warning-bg'), jeton('ln-error-bg')]) {
    const r = contraste(jeton(couleur[1]), fond);
    assert.ok(r >= 3, `${couleur[1]} sur ${fond} = ${r.toFixed(2)}:1`);
  }
});

// ── D3 : « Confirmer l’annulation » ──────────────────────────────────────────────────────────────────────────────

test('D3 : l’acte fait, le focus va à la carte de la demande, ou au titre de la liste si elle l’a quittée', async () => {
  const appels = [];
  const actionError = ref('');
  const act = async (cle, fn) => { appels.push(cle); await fn(); };
  const success = ref('');
  const runAct = fonctionDe(ABSENCES, 'runAct',
    ['act', 'callAttendanceApi', 'success', 'load', 'actionError', 'rendreLeFocus', 'carteId'])(
    act, async () => ({ message: 'Annulée.' }), success, async () => {}, actionError,
    (id, repli) => appels.push(['focus', id, repli]), (req) => `demande-${req.name}`,
  );
  await runAct({ name: 'AJ-1' }, { act: 'cancel', method: 'm', label: 'Annuler la demande' });
  assert.deepEqual(appels, ['cancel:AJ-1', ['focus', 'demande-AJ-1', 'titre-demandes']]);
  // refusé : rien ne prend le focus ici (`act` le donne au refus)
  appels.length = 0;
  actionError.value = 'Refusé.';
  await runAct({ name: 'AJ-1' }, { act: 'cancel', method: 'm', label: 'Annuler la demande' });
  assert.deepEqual(appels, ['cancel:AJ-1']);
});

test('D3 : un refus du serveur reçoit le focus là où il se lit — dans son formulaire, ou en haut', async () => {
  // `act` sur un refus : le focus va au bloc d'erreur de l'acte si son formulaire est à l'écran, sinon en haut.
  for (const [pres, attendu] of [[true, 'erreur-cancel:AJ-1'], [false, 'erreur-page']]) {
    const vus = [];
    const actionError = ref('');
    const act = fonctionDe(ABSENCES, 'act',
      ['acting', 'effacerLErreur', 'effacerLeMessage', 'erreurDe', 'actionError', 'focusById', 'errorNearForm'])(
      ref(''), () => {}, () => {}, (k, err) => { actionError.value = err.message; }, actionError,
      (id) => vus.push(id), ref(pres),
    );
    await act('cancel:AJ-1', async () => { throw new Error('Déjà décidée.'); });
    assert.deepEqual(vus, [attendu]);
  }
  // Chaque bloc d'erreur porte l'identifiant que vise `act` : `erreur-` et la clé de son acte.
  const portee = { a: { act: 'cancel' }, req: { name: 'AJ-1' }, item: { name: 'AJ-2' } };
  const blocs = elements(ABSENCES).filter((el) => el.tag === 'AlertBlock' && /actionErrorAt === /.test(siDe(el)));
  assert.equal(blocs.length, 4, 'déclarer, justifier, la confirmation, le refus');
  for (const bloc of blocs) {
    const cle = evaluer(siDe(bloc).split('actionErrorAt === ')[1], portee);
    const id = attribut(bloc, 'id') ?? evaluer(liaison(bloc, 'id'), portee);
    assert.equal(id, `erreur-${cle}`, siDe(bloc));
    assert.equal(attribut(bloc, 'tabindex'), '-1', siDe(bloc));
  }
  const enHaut = elements(ABSENCES).find((el) => el.tag === 'AlertBlock' && /!errorNearForm/.test(siDe(el)));
  assert.equal(attribut(enHaut, 'id'), 'erreur-page');
  assert.equal(attribut(enHaut, 'tabindex'), '-1');
});

// ── D4 : les panneaux ────────────────────────────────────────────────────────────────────────────────────────────

test('D4 : « Déclarer » et « Justifier » se ferment par Échap, « Fermer » et « Annuler », par le même geste', () => {
  for (const nom of ['prevue', 'justificatif']) {
    const panneau = elements(ABSENCES).find((el) => attribut(el, 'data-panel') === nom);
    assert.equal(sur(panneau, 'keydown', 'esc'), 'fermerPanneau', `${nom} : Échap`);
    const fermetures = dans(panneau).filter((el) => el.tag === 'button'
      && (attribut(el, 'aria-label') === 'Fermer' || texte(el) === 'Annuler'));
    assert.equal(fermetures.length, 2, `${nom} : « Fermer » et « Annuler »`);
    for (const el of fermetures) assert.equal(sur(el, 'click'), 'fermerPanneau', `${nom} : ${texte(el) || 'Fermer'}`);
  }
  assert.doesNotMatch(ABSENCES.template.content, /panel = ''/, 'une fermeture ne rend pas le focus');
});

test('D4 : refermé, le panneau rend le focus à SON bouton ; le texte tapé reste', () => {
  const OUVREURS = constante(ABSENCES, 'OUVREURS');
  // chaque bouton d'ouverture porte l'identifiant que vise la fermeture
  for (const [nom, id] of Object.entries(OUVREURS)) {
    const bouton = elements(ABSENCES).find((el) => attribut(el, 'id') === id);
    assert.ok(bouton, `le bouton ${id}`);
    assert.equal(sur(bouton, 'click'), `openPanel('${nom}')`);
  }
  for (const nom of ['declare', 'justify']) {
    const panel = ref(nom);
    const vus = [];
    const fermer = (acting) => fonctionDe(ABSENCES, 'fermerPanneau', ['panel', 'OUVREURS', 'rendreLeFocus', 'acting'])(
      panel, OUVREURS, (id, repli) => vus.push([id, repli]), ref(acting))();
    // pendant l'envoi, le panneau reste : sa réponse (et son refus) s'y lira
    fermer(nom);
    assert.equal(panel.value, nom, 'le panneau se ferme pendant l’envoi');
    assert.deepEqual(vus, []);
    fermer('');
    assert.equal(panel.value, '');
    assert.deepEqual(vus, [[OUVREURS[nom], 'titre-demandes']]);
  }
  // la fermeture ne vide aucun formulaire
  assert.doesNotMatch(corps(ABSENCES, 'fermerPanneau'), /Form\.|reason/);
});

test('D4 : envoyé, le panneau rend le focus à son bouton (désactivé : au titre de la liste)', () => {
  for (const [fonction, ouvreur] of [['submitDeclare', 'declare'], ['submitJustify', 'justify']]) {
    assert.match(corps(ABSENCES, fonction),
      new RegExp(`if \\(!actionError\\.value\\) rendreLeFocus\\(OUVREURS\\.${ouvreur}, 'titre-demandes'\\);`), fonction);
  }
});

test('D4 : « Refuser… » se ferme par Échap et « Annuler », rend le focus à « Refuser… », garde le motif', () => {
  const formulaire = elements(ABSENCES).find((el) => el.tag === 'form' && /refuse\(item\)/.test(sur(el, 'submit') || ''));
  assert.equal(sur(formulaire, 'keydown', 'esc'), 'fermerRefus(item)');
  const annuler = dans(formulaire).find((el) => el.tag === 'button' && texte(el) === 'Annuler');
  assert.equal(sur(annuler, 'click'), 'fermerRefus(item)');
  const refuser = elements(ABSENCES).find((el) => el.tag === 'button' && /^startRefuse\(/.test(sur(el, 'click') || ''));
  assert.equal(evaluer(liaison(refuser, 'id'), { item: { name: 'AJ-2' } }), 'refuser-AJ-2');

  const refusing = ref('AJ-2');
  const vus = [];
  const fermer = (acting) => fonctionDe(ABSENCES, 'fermerRefus', ['refusing', 'rendreLeFocus', 'MESSAGE', 'acting'])(
    refusing, (id, repli) => vus.push([id, repli]), 'message-de-l-acte', ref(acting))({ name: 'AJ-2' });
  fermer('refuse:AJ-2');
  assert.equal(refusing.value, 'AJ-2', 'le refus se ferme pendant l’envoi');
  fermer('');
  assert.equal(refusing.value, '');
  assert.deepEqual(vus, [['refuser-AJ-2', 'message-de-l-acte']]);

  // Le motif tapé reste quand on rouvre le refus de la même demande ; une autre demande repart à vide.
  const etat = { refusing: ref(''), motifPour: ref(''), refuseReason: ref('') };
  const startRefuse = fonctionDe(ABSENCES, 'startRefuse',
    ['refusing', 'motifPour', 'refuseReason', 'effacerLErreur', 'focusById'])(
    etat.refusing, etat.motifPour, etat.refuseReason, () => {}, () => {});
  startRefuse({ name: 'AJ-2' });
  etat.refuseReason.value = 'Pièce illisible';
  etat.refusing.value = ''; // Échap
  startRefuse({ name: 'AJ-2' });
  assert.equal(etat.refuseReason.value, 'Pièce illisible', 'Échap a jeté le motif');
  startRefuse({ name: 'AJ-2' }); // refermé par « Refuser… »
  startRefuse({ name: 'AJ-3' });
  assert.equal(etat.refuseReason.value, '', 'le motif d’une demande passe à une autre');
});

// ── D-FRONT-PAPIER-PHRASE-EFFACEE-01 ─────────────────────────────────────────────────────────────────────────────

test('D-FRONT-PAPIER-PHRASE-EFFACEE-01 : le rechargement de la feuille garde la phrase ; une autre séance l’efface', () => {
  const recharge = corps(PAPIER, 'loadSession');
  assert.doesNotMatch(recharge, /success\.value\s*=|effacerLeMessage\(|ressaisieTardive\.value\s*=/,
    'loadSession efface le message de l’acte');
  for (const nom of ['selectSession', 'loadManualSession', 'printSheet', 'handleScanFileChange', 'submitRows']) {
    assert.match(corps(PAPIER, nom), /effacerLeMessage\(\);/, nom);
  }
  const effacer = fonctionDe(PAPIER, 'effacerLeMessage', ['success', 'ressaisieTardive']);
  const s = ref('fait'); const t = ref(true);
  effacer(s, t)();
  assert.deepEqual([s.value, t.value], ['', false]);
  assert.doesNotMatch(horsDe(PAPIER, 'effacerLeMessage'), /success\.value = ''/, 'un effacement oublie la marque tardive');
});

test('D-FRONT-PAPIER-PHRASE-EFFACEE-01 : une ressaisie tardive se lit en avertissement, sa phrase du serveur', () => {
  assert.match(corps(PAPIER, 'submitRows'), /ressaisieTardive\.value = Boolean\(result\?\.late_reentry\);/);
  const bloc = elements(PAPIER).find((el) => el.tag === 'AlertBlock' && attribut(el, 'data-message-papier') !== undefined);
  assert.ok(bloc, 'le bloc du message de la page papier');
  assert.equal(siDe(bloc), 'success');
  assert.equal(liaison(bloc, 'description'), 'success');
  assert.equal(evaluer(liaison(bloc, 'severity'), { ressaisieTardive: true }), 'warning');
  assert.equal(evaluer(liaison(bloc, 'title'), { ressaisieTardive: true }), 'Ressaisie tardive');
  assert.equal(evaluer(liaison(bloc, 'severity'), { ressaisieTardive: false }), 'success');
  assert.equal(evaluer(liaison(bloc, 'title'), { ressaisieTardive: false }), 'Mode papier');
});

test('D-FRONT-PAPIER-PHRASE-EFFACEE-01 : chaque ligne garde sa marque du délai, et dit « Ressaisie tardive »', () => {
  const hydrate = fonctionDe(PAPIER, 'hydrateEntries')();
  const lignes = hydrate({
    roster: [{ student_id: 'E1', student_name: 'Un' }, { student_id: 'E2', student_name: 'Deux' },
      { student_id: 'E3', student_name: 'Trois' }],
    existing_entries: [{ student_id: 'E1', status: 'Present', within_deadline: false },
      { student_id: 'E2', status: 'Absent', within_deadline: true }],
  });
  assert.deepEqual(lignes.map((l) => l.within_deadline), [false, true, undefined]);
  const marques = elements(PAPIER).filter((el) => attribut(el, 'data-ressaisie-tardive') !== undefined);
  assert.equal(marques.length, 2, 'le tableau et les cartes');
  for (const el of marques) {
    assert.equal(siDe(el), 'row.within_deadline === false');
    assert.equal(texte(el), 'Ressaisie tardive');
    // la marque se lit en texte : l'icône est décorative
    const icone = dans(el).find((n) => n.tag === 'Clock');
    assert.equal(attribut(icone, 'aria-hidden'), 'true');
  }
});

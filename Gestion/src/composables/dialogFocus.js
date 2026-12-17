/**
 * MANDAT-14 (D-FRONT-DIALOGUES-FOCUS-01) — LE FOCUS DES FENÊTRES, UNE FOIS POUR TOUTES.
 *
 * Le front de gestion compte une vingtaine de fenêtres (`role="dialog"`, `role="alertdialog"`) : formulaires
 * d'ouverture de dossier, de séance, de module, confirmations en ligne. Aucune ne prenait le focus, aucune ne se
 * fermait par Échap, aucune ne rendait le focus au bouton qui l'avait ouverte : au clavier, on perdait sa place.
 *
 * Plutôt qu'une correction par fenêtre (qu'une fenêtre de plus oublierait), un observateur unique :
 *   - à l'APPARITION d'une fenêtre : elle défile dans la vue, et le focus va à son élément `[autofocus]`, sinon à
 *     son premier élément focalisable, sinon à elle-même ;
 *   - ÉCHAP déclenche son bouton d'échappée — `[data-dialog-cancel]`, sinon le bouton « Annuler », « Fermer »,
 *     « Revenir » ou « Retour » : la fenêtre se ferme par SON geste, rien n'est contourné ;
 *   - TABULATION : dans une fenêtre MODALE (`aria-modal="true"`), le focus tourne à l'intérieur ; une confirmation
 *     en ligne ne piège pas la page ;
 *   - à la DISPARITION : le focus revient à l'élément qui l'avait avant l'ouverture, s'il est encore là.
 * Rien n'est ajouté au design system partagé : c'est un comportement du front de gestion.
 *
 * MANDAT-24 (E4, D-FRONT-ECHAP-SAISIE-01) : ÉCHAP NE JETTE PLUS UNE SAISIE SANS DEMANDER. Une fenêtre « porte une
 * saisie » quand l'UTILISATEUR (`isTrusted` : une mise à jour de Vue n'émet aucun événement) a tapé ou choisi dans un
 * de ses champs depuis son ouverture ; un champ de recherche ne compte pas (la recherche de la coquille se ferme
 * toujours d'un Échap). Sur Échap, une telle fenêtre ouvre une confirmation du système (Q-24-7 : `alertdialog`, jetons
 * `ln-*`, jamais `window.confirm`) : « Continuer la saisie » a le focus, et Échap sur elle vaut ce bouton (le focus
 * revient au champ, la saisie est intacte) ; « Fermer sans enregistrer » déclenche l'échappée d'origine. Le clic sur
 * « Annuler » ne change pas : c'est un geste explicite. LIMITE : le drapeau survit à un enregistrement fait dans la
 * même fenêtre ; un Échap après un enregistrement demandera donc confirmation.
 */
const SELECTOR = '[role="dialog"], [role="alertdialog"]';
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), '
  + 'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
// Le libellé EXACT d'une échappée : « Annuler la séance… » commence par « Annuler » mais c'est un ACTE — Échap ne
// doit jamais le déclencher. Une échappée au libellé plus long se marque `data-dialog-cancel`.
export const ESCAPE_LABEL = /^(annuler|fermer|revenir|retour|fermer le rapport)$/i;

const opened = new Map();   // fenêtre → élément qui avait le focus avant elle
// MANDAT-24 (E4) : les fenêtres où l'utilisateur a saisi depuis leur ouverture ; la confirmation ouverte pour une
// fenêtre source (source → { overlay, dialog }), liée à elle et retirée avec elle.
const touched = new WeakSet();
const confirmations = new Map();
let confirmationSeq = 0;

/** MANDAT-24 (E4) : la confirmation du système, avant de jeter une saisie. */
export const DISCARD_CONFIRMATION = {
  title: 'Fermer sans enregistrer ?',
  description: 'Ce que vous avez saisi sera perdu.',
  keep: 'Continuer la saisie',
  discard: 'Fermer sans enregistrer',
  overlayClass: 'fixed inset-0 z-[60] flex items-center justify-center bg-ln-gray-900/40 p-4',
  boxClass: 'w-full max-w-md rounded-md-ln border border-ln-gray-200 bg-white p-5 shadow-lg',
  keepClass: 'ln-btn-primary',
  discardClass: 'ln-btn-danger',
  // Audit G4 : la cible tactile du projet (44 px), sur les deux boutons.
  targetClass: 'min-h-[44px]',
};

/**
 * MANDAT-24 (E4) : une saisie DE L'UTILISATEUR dans un champ — l'événement est de confiance (une mise à jour de Vue ou
 * d'un script n'en est pas), et le champ n'est pas une recherche.
 */
export function isUserInput(event) {
  const target = event?.target;
  if (!event?.isTrusted || !target) return false;
  if (target.isContentEditable) return true;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  const type = String(target.type || 'text').toLowerCase();
  return tag === 'INPUT' && type !== 'search' && type !== 'hidden';
}

/**
 * MANDAT-24 (E4) : la décision d'Échap. `none` : rien (pas d'échappée, ou une échappée désactivée, qui reste inerte) ;
 * `click` : l'échappée est déclenchée (sans saisie, ou sur la confirmation elle-même) ; `confirm` : la saisie serait
 * jetée — la confirmation s'ouvre.
 */
export function escapeDecision({ button, carries, isConfirmation = false }) {
  if (!button || button.disabled) return 'none';
  return carries && !isConfirmation ? 'confirm' : 'click';
}

/** MANDAT-24 (E4) : la fenêtre porte-t-elle une saisie de l'utilisateur ? */
export function carriesInput(dialog) {
  return touched.has(dialog);
}

const isConfirmation = (dialog) => [...confirmations.values()].some((c) => c.dialog === dialog);

function focusables(dialog) {
  return [...dialog.querySelectorAll(FOCUSABLE)].filter((e) => e.getClientRects().length > 0);
}

export function escapeButton(dialog) {
  return dialog.querySelector('[data-dialog-cancel]')
    || [...dialog.querySelectorAll('button')].find((b) => ESCAPE_LABEL.test((b.textContent || '').trim()))
    || null;
}

function open(dialog) {
  if (opened.has(dialog)) return;
  opened.set(dialog, document.activeElement);
  requestAnimationFrame(() => {
    if (!document.contains(dialog)) return;
    if (typeof dialog.scrollIntoView === 'function') dialog.scrollIntoView({ block: 'nearest' });
    if (dialog.contains(document.activeElement) && document.activeElement !== dialog) return;
    const target = dialog.querySelector('[autofocus]') || focusables(dialog)[0];
    if (target) {
      target.focus({ preventScroll: true });
    } else {
      if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
      dialog.focus({ preventScroll: true });
    }
  });
}

function close(dialog) {
  const before = opened.get(dialog);
  opened.delete(dialog);
  touched.delete(dialog);
  const active = document.activeElement;
  const lost = !active || active === document.body || !document.contains(active);
  if (lost && before && document.contains(before) && typeof before.focus === 'function') {
    before.focus({ preventScroll: true });
  }
}

/** La fenêtre ouverte en dernier, encore présente. */
function topmost() {
  const live = [...opened.keys()].filter((d) => document.contains(d));
  return live[live.length - 1] || null;
}

/** MANDAT-24 (E4) : retire la confirmation d'une fenêtre source ; le geste qui la retire rend le focus. */
function removeConfirmation(source) {
  const c = confirmations.get(source);
  if (!c) return;
  confirmations.delete(source);
  opened.delete(c.dialog);
  c.overlay.remove();
  source.inert = false;
}

/** MANDAT-24 (E4) : la confirmation, posée hors des nœuds de Vue, au-dessus de la fenêtre source. */
function confirmDiscard(source, escape) {
  if (confirmations.has(source)) return;
  const C = DISCARD_CONFIRMATION;
  const returnTo = document.activeElement;
  const n = ++confirmationSeq;
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const overlay = make('div', C.overlayClass);
  const box = make('section', C.boxClass);
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', `ln-confirmation-titre-${n}`);
  box.setAttribute('aria-describedby', `ln-confirmation-texte-${n}`);
  const title = make('h2', 'text-h3 text-ln-gray-900', C.title);
  title.id = `ln-confirmation-titre-${n}`;
  const text = make('p', 'mt-1.5 text-body-sm text-ln-gray-600', C.description);
  text.id = `ln-confirmation-texte-${n}`;
  const actions = make('div', 'mt-5 flex flex-wrap justify-end gap-2');
  const keep = make('button', `${C.keepClass} ${C.targetClass}`, C.keep);
  keep.type = 'button';
  keep.setAttribute('data-dialog-cancel', '');
  keep.setAttribute('autofocus', '');
  const discard = make('button', `${C.discardClass} ${C.targetClass}`, C.discard);
  discard.type = 'button';
  actions.append(keep, discard);
  box.append(title, text, actions);
  overlay.append(box);

  // « Continuer la saisie » : la confirmation tombe, le focus revient au champ, la saisie est intacte.
  keep.addEventListener('click', () => {
    removeConfirmation(source);
    if (returnTo && document.contains(returnTo) && typeof returnTo.focus === 'function') returnTo.focus({ preventScroll: true });
  });
  // « Fermer sans enregistrer » : l'échappée d'origine est déclenchée — la fenêtre se ferme par SON geste.
  // Audit G4 (B1) : la saisie n'est oubliée qu'à la fermeture (`close`) ; si l'échappée n'a pas fermé la fenêtre
  // (désactivée, ou un « Retour » qui change de section), le focus y revient, et le prochain Échap demande encore.
  discard.addEventListener('click', () => {
    removeConfirmation(source);
    if (!escape.disabled) escape.click();
    setTimeout(() => {
      const ouverte = document.contains(source) && source.getClientRects().length > 0;
      if (!ouverte) { touched.delete(source); return; }   // fermée (ou masquée par `v-show`) : la saisie est jetée
      // Revue (17/12) : un « Retour » qui change de section ôte le champ ; le focus va alors au premier contrôle de la
      // fenêtre (ou à la fenêtre elle-même, comme `open`), jamais au corps de la page.
      const cible = returnTo && source.contains(returnTo) && typeof returnTo.focus === 'function'
        ? returnTo : focusables(source)[0];
      if (cible) { cible.focus({ preventScroll: true }); return; }
      if (!source.hasAttribute('tabindex')) source.setAttribute('tabindex', '-1');
      source.focus({ preventScroll: true });
    }, 0);
  });

  confirmations.set(source, { overlay, dialog: box });
  document.body.append(overlay);
  // Audit G4 : la fenêtre source est inerte sous la confirmation (VoiceOver et Safari ne respectent pas toujours
  // `aria-modal` seul) ; `removeConfirmation` la rend active.
  source.inert = true;
  open(box);   // la fenêtre du dessus : le focus va à « Continuer la saisie »
}

function onInput(event) {
  if (!isUserInput(event)) return;
  const dialog = typeof event.target.closest === 'function' ? event.target.closest(SELECTOR) : null;
  if (dialog && opened.has(dialog) && !isConfirmation(dialog)) touched.add(dialog);
}

function onKeydown(event) {
  const dialog = topmost();
  if (!dialog) return;
  if (event.key === 'Escape') {
    const button = escapeButton(dialog);
    const decision = escapeDecision({ button, carries: touched.has(dialog), isConfirmation: isConfirmation(dialog) });
    if (decision === 'none') return;
    event.preventDefault();
    if (decision === 'confirm') confirmDiscard(dialog, button);
    else button.click();
    return;
  }
  if (event.key !== 'Tab' || dialog.getAttribute('aria-modal') !== 'true') return;
  const items = focusables(dialog);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (!dialog.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function scan() {
  // MANDAT-24 (E4) : une confirmation dont la fenêtre source s'est fermée tombe avec elle.
  for (const source of [...confirmations.keys()]) {
    if (!document.contains(source)) removeConfirmation(source);
  }
  document.querySelectorAll(SELECTOR).forEach(open);
  for (const dialog of [...opened.keys()]) {
    if (!document.contains(dialog)) close(dialog);
  }
}

/** À appeler une fois, après le montage de l'application. Rend la fonction qui le défait (tests). */
export function installDialogFocus() {
  const observer = new MutationObserver(scan);
  observer.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', onKeydown);
  // MANDAT-24 (E4) : la saisie de l'utilisateur, lue à la capture (une vue qui arrête la propagation n'y échappe pas).
  document.addEventListener('input', onInput, true);
  document.addEventListener('change', onInput, true);
  scan();
  return () => {
    observer.disconnect();
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('input', onInput, true);
    document.removeEventListener('change', onInput, true);
    for (const source of [...confirmations.keys()]) removeConfirmation(source);
    opened.clear();
  };
}

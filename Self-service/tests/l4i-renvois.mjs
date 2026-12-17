// L4I (MANDAT-24) · E8 — les renvois spatiaux de l'espace (D-ESPACE-RENVOIS-SPATIAUX-01 ; WCAG 1.3.3, 2.4.6 ;
// Q-24-4, VERDICT-MANDAT-24-PC1). Un texte à l'écran ne désigne pas un contrôle par sa PLACE (« ci-dessous », « à
// droite ») : au téléphone, au lecteur d'écran ou au zoom, la place change ; il le nomme par son libellé.
// Le contrat balaie le texte des gabarits de `src/**/*.vue` (commentaires écartés), hors présences — elles ne sont pas
// à ce mandat — et hors `IOSInstallModal.vue`, statué conforme au § 1.2 du rapport (les contrôles de Safari y sont
// nommés ; la position complète le nom).
// Sur main (ddf71fd) : rouge — quatre renvois, dans SupportRequestPage, MandatoryDocumentPage (deux) et InternshipPage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative, join } from 'node:path';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(racine, 'src');

const HORS = [
  /^pages\/Attendance[^/]*\.vue$/,
  /^components\/attendance\//,
  /^components\/layout\/IOSInstallModal\.vue$/,
];
const MOTIFS = /ci-dessous|ci-dessus|ci-contre|ci-après|plus bas|plus haut|à gauche|à droite|en haut de|en bas de|au-dessus|en dessous|à côté|bouton (?:bleu|vert|rouge)/i;

function fichiers(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : (nom.endsWith('.vue') ? [chemin] : []);
  });
}

test('E8 : aucun texte de l\'espace ne désigne un contrôle par sa place', () => {
  const lus = fichiers(src).filter((f) => !HORS.some((h) => h.test(relative(src, f))));
  assert.ok(lus.length > 50, `trop peu de gabarits lus (${lus.length})`);
  const trouves = [];
  for (const f of lus) {
    const s = readFileSync(f, 'utf8');
    const debut = s.indexOf('<template>');
    if (debut < 0) continue;
    const gabarit = s.slice(debut, s.lastIndexOf('</template>')).replace(/<!--[\s\S]*?-->/g, '');
    gabarit.split('\n').forEach((ligne, i) => {
      if (MOTIFS.test(ligne)) trouves.push(`${relative(src, f)} : ${ligne.trim()}`);
    });
  }
  assert.deepEqual(trouves, []);
});

test('E8 : les quatre renvois nomment le contrôle par son libellé', () => {
  const lire = (f) => readFileSync(resolve(src, f), 'utf8');
  assert.match(lire('pages/SupportRequestPage.vue'), /depuis l’onglet « Nouvelle demande »/);
  const doc = lire('pages/MandatoryDocumentPage.vue');
  // La case est nommée par son libellé EXACT (l'apostrophe droite de son `aria-label` et de son texte).
  const libelle = doc.match(/aria-label="(J'ai lu ce document en entier)"/)?.[1];
  assert.ok(libelle, 'le libellé de la case a changé : la phrase doit le suivre');
  assert.ok(doc.includes(`cochez « ${libelle} » pour continuer`), 'la phrase ne nomme pas la case par son libellé');
  assert.match(doc, /Répondez aux questions de la vérification pour valider votre lecture\./);
  assert.ok(!/Répondez aux 2 questions/.test(doc), 'le « 2 » écrit en dur reste (le serveur rend au moins deux questions)');
  assert.match(lire('pages/InternshipPage.vue'), /Utilisez « Accéder » pour ouvrir la page concernée\./);
});

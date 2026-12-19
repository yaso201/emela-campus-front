import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

// MANDAT-28 (Q-28-11 b, VERDICT-MANDAT-28-PC1) : chaque profil se connecte par la clé d'API d'un compte de test
// (« clé:secret », en-tête `Authorization: token …`), fournie par l'environnement, jamais dans le code ; aucun mot de
// passe (DEC-346, D-SEC-CLAIR-02). Une clé se révoque après le jeu.
const PROFILS = ['etudiant', 'enseignant', 'service_peda', 'responsable_formation', 'assistante_peda'];
const cleDe = (profil) => process.env[`LANEM_ATTENDANCE_TOKEN_${profil.toUpperCase()}`];
const manquantes = PROFILS.filter((profil) => !cleDe(profil));
if (manquantes.length) {
  throw new Error(
    `LANEM_ATTENDANCE_TOKEN_<PROFIL> absente pour ${manquantes.join(', ')} : ce test se connecte par la clé d'API ` +
    "d'un compte de test, fournie par l'environnement, jamais dans le code (DEC-346, D-SEC-CLAIR-02).",
  );
}
const ARTIFACT_DIR = path.resolve('test-results/attendance-p3-finalisation-visual');
const LOCAL_EDGE_URL = process.env.LANEM_ATTENDANCE_EDGE_URL || 'http://127.0.0.1:8003';

const viewports = [
  { name: 'mobile', viewport: { width: 375, height: 812 } },
  { name: 'desktop', viewport: { width: 1366, height: 900 } },
];

const webRoutes = [
  {
    name: 'paper',
    path: '/app-emela/attendance-paper',
    heading: 'Présences papier',
    profil: 'enseignant',
  },
  {
    name: 'kpis',
    path: '/app-emela/attendance-kpis',
    heading: 'KPI présences',
    profil: 'service_peda',
  },
  {
    name: 'corrections',
    path: '/app-emela/attendance-corrections',
    heading: 'Corrections attendance',
    profil: 'enseignant',
  },
  {
    name: 'leaves',
    path: '/app-emela/attendance-leaves',
    heading: 'Leaves attendance',
    profil: 'etudiant',
  },
  {
    name: 'antifraud',
    path: '/app-emela/attendance-antifraud',
    heading: 'Revue antifraude',
    profil: 'responsable_formation',
  },
  {
    name: 'sync-anomalies',
    path: '/app-emela/attendance-sync-anomalies',
    heading: 'Anomalies sync',
    profil: 'assistante_peda',
  },
  {
    name: 'pdfs',
    path: '/app-emela/attendance-pdfs',
    heading: 'PDF attendance',
    profil: 'service_peda',
  },
  {
    name: 'compliance',
    path: '/app-emela/attendance-compliance',
    heading: 'Conformité attendance',
    profil: 'service_peda',
  },
  {
    name: 'observability',
    path: '/app-emela/attendance-observability',
    heading: 'Santé attendance',
    profil: 'service_peda',
  },
];

const localRoutes = [
  {
    name: 'present-lanem',
    path: '/present-lanem',
    heading: 'present-lanem',
  },
  {
    name: 'attendance-teacher',
    path: '/attendance-teacher',
    heading: 'Console enseignant',
  },
];

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
});

for (const viewportCase of viewports) {
  for (const route of webRoutes) {
    test(`${viewportCase.name} web ${route.name}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        extraHTTPHeaders: { Authorization: `token ${cleDe(route.profil)}` },
        viewport: viewportCase.viewport,
      });
      const page = await context.newPage();
      const browserErrors = collectBrowserErrors(page);

      await page.goto(route.path, { waitUntil: 'domcontentloaded' });
      await closeOnboardingIfPresent(page);
      await page.waitForLoadState('networkidle');

      await expect(
        page.locator('main').getByRole('heading', { name: route.heading }).first()
      ).toBeVisible();
      await expect(page.getByText(/indisponible|indisponibles/i)).toHaveCount(0);
      await assertUsableLayout(page);
      expect(browserErrors).toEqual([]);

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `${viewportCase.name}-web-${route.name}.png`),
        fullPage: true,
      });
      await context.close();
    });
  }

  for (const route of localRoutes) {
    test(`${viewportCase.name} local ${route.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        baseURL: LOCAL_EDGE_URL,
        viewport: viewportCase.viewport,
      });
      const page = await context.newPage();
      const browserErrors = collectBrowserErrors(page);

      await page.goto(route.path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle');

      await expect(page.locator('main').getByRole('heading', { name: route.heading }).first()).toBeVisible();
      await assertUsableLayout(page);
      expect(browserErrors).toEqual([]);

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `${viewportCase.name}-local-${route.name}.png`),
        fullPage: true,
      });
      await context.close();
    });
  }
}

function collectBrowserErrors(page) {
  const browserErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      browserErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    browserErrors.push(error.message);
  });
  return browserErrors;
}

async function closeOnboardingIfPresent(page) {
  const closeButton = page.getByLabel('Fermer').first();
  try {
    if (await closeButton.isVisible({ timeout: 1_000 })) {
      await closeButton.click();
    }
  } catch {
    // No onboarding modal on this account/session.
  }
}

async function assertUsableLayout(page) {
  const layout = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    mainCount: document.querySelectorAll('main').length,
    textLength: document.body.innerText.trim().length,
  }));
  expect(layout.mainCount).toBeGreaterThan(0);
  expect(layout.textLength).toBeGreaterThan(20);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 4);
}

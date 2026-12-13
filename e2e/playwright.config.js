import { defineConfig } from '@playwright/test';
import { dbE2e } from './global-setup.js';

const PUERTO = 3100; // distinto del de desarrollo (PORT=3000)

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  workers: 1,
  // JUnit para dev-inspector (cuenta los escenarios E2E).
  reporter: [['list'], ['junit', { outputFile: 'reports/e2e.xml' }]],
  globalSetup: './global-setup.js',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    viewport: { width: 1280, height: 720 },
    video: { mode: 'on', size: { width: 1280, height: 720 } },
    launchOptions: { slowMo: 150 },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    // Playwright arranca el servidor ANTES del globalSetup: la UI abre la BD por request
    // (503 mientras no exista), así que la espera usa la página estática, no la API.
    command: 'npm run build && npm start',
    cwd: '../UI',
    url: `http://127.0.0.1:${PUERTO}/`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { DB_PATH: dbE2e, PORT: String(PUERTO) },
  },
});

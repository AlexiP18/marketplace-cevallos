import { defineConfig, devices } from '@playwright/test';

/**
 * ECOMM-188: suite E2E mínima de la tienda y del dashboard, en Chromium sin interfaz.
 * - E2E_BASE_URL: tienda Next.js en modo producción (`next start`), local o de staging.
 * - E2E_DASHBOARD_URL: origen que sirve `/dashboard`; en producción es el mismo de la tienda, detrás de nginx.
 * Sin E2E_BASE_URL no se ejecuta: `npm run test:e2e` en la raíz levanta el build de producción local y la define.
 */
const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error('Define E2E_BASE_URL o usa `npm run test:e2e` desde la raíz del repositorio.');

export default defineConfig({
    testDir: './e2e',
    testMatch: '*.spec.ts',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 60_000,
    expect: { timeout: 15_000 },
    forbidOnly: !!process.env.CI,
    reporter: [['list'], ['json', { outputFile: process.env.E2E_JSON_REPORT || 'test-results/e2e-report.json' }]],
    use: {
        baseURL,
        locale: 'es-EC',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

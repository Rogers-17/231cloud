import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// DATABASE_URL and MAIL_LOCAL_DIR for the test helpers (docs/DEVELOPMENT.md).
if (existsSync('.env')) process.loadEnvFile('.env');

/**
 * Browser tests (docs/DEVELOPMENT.md): run against a running `pnpm dev` (or a local
 * production build via E2E_BASE_URL). Locally they use the installed Microsoft Edge, so no
 * browser download is needed; CI sets E2E_BROWSER=chromium and runs them through
 * `pnpm test:e2e:run` (scripts/e2e-run.ts).
 */
// Results and reports go outside the repository: files written inside it make `node --watch`
// (API, worker) restart and `next dev` reload open pages mid-test.
const output = join(tmpdir(), '231cloud-playwright');

const channel = process.env.E2E_BROWSER === 'chromium' ? undefined : 'msedge';
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: join(output, 'results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: join(output, 'report'), open: 'never' }],
    // Failures as annotations on the commit in GitHub Actions.
    ...(ci ? [['github'] as const] : []),
  ],
  // A stray test.only must not silently skip the rest of the suite in CI.
  forbidOnly: ci,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 2,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-LR',
    timezoneId: 'Africa/Monrovia',
  },
  projects: [
    {
      name: channel ?? 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
});

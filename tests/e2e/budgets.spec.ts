import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect, signInToDashboard, test } from './support/fixtures.ts';

/**
 * JavaScript budgets (docs/PRODUCT_REQUIREMENTS.md NFR: dashboard initial load ≤ 250 KB gzip).
 * The dashboard is over budget until D-27 (a) lands, so for now these ceilings are the size
 * measured on 19 Dec 2026 plus 5% (X-23; sign-in 211.5 KB, dashboard 328.7 KB): the bundle
 * can't grow unseen. Lower the dashboard to 250 KB when D-27 is done. Sizes are what the
 * browser downloads (compressed), every script counted.
 */
const CEILING_KB = {
  signIn: 222,
  dashboard: 345,
};

test.skip(
  !process.env.E2E_PRODUCTION,
  'needs a production build: run `pnpm test:e2e:run` (next dev ships unminified code)',
);

/** Compressed bytes of every script the page loads, after the network goes quiet. */
async function scriptKilobytes(page: Page, path: string): Promise<number> {
  const sizes: Promise<number>[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() !== 'script') return;
    sizes.push(
      response
        .request()
        .sizes()
        .then((s) => s.responseBodySize),
    );
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  const total = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  return Math.round((total / 1024) * 10) / 10;
}

type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

/** A fresh browser context, so nothing comes from the cache. */
async function freshPage(
  browser: Browser,
  baseURL: string | undefined,
  storageState?: StorageState,
) {
  const context = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    ...(storageState ? { storageState } : {}),
  });
  return { context, page: await context.newPage() };
}

/** One line in the test output (and so in the CI log) with the measured size. */
function report(name: string, kb: number, ceiling: number): void {
  process.stdout.write(`JavaScript budget: ${name} ${kb} KB (ceiling ${ceiling} KB)\n`);
}

test('sign-in page stays within its JavaScript ceiling', async ({ browser, baseURL }) => {
  const { context, page } = await freshPage(browser, baseURL);
  const kb = await scriptKilobytes(page, '/sign-in');
  await context.close();
  report('sign-in', kb, CEILING_KB.signIn);
  expect(kb, 'sign-in JavaScript, KB compressed').toBeLessThanOrEqual(CEILING_KB.signIn);
});

test('dashboard stays within its JavaScript ceiling', async ({
  page,
  user,
  browser,
  baseURL,
}) => {
  await signInToDashboard(page, user);
  const state = await page.context().storageState();
  const fresh = await freshPage(browser, baseURL, state);
  const kb = await scriptKilobytes(fresh.page, `/${user.personalOrganizationId}`);
  await expect(fresh.page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await fresh.context.close();
  report('dashboard', kb, CEILING_KB.dashboard);
  expect(kb, 'dashboard JavaScript, KB compressed').toBeLessThanOrEqual(
    CEILING_KB.dashboard,
  );
});

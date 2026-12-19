/// <reference lib="dom" />
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import { closeDb, createUser, type TestUser } from './db.ts';

interface Fixtures {
  /** Problems the page reported: CSP violations, uncaught errors, React errors. */
  pageProblems: string[];
  /** A verified user created in the database for this test. */
  user: TestUser;
}

/**
 * Every test fails if the page logs a CSP violation, throws, or logs an error. Failed HTTP
 * requests are expected in error-path tests (a wrong password is a 401), so they are ignored.
 */
export const test = base.extend<Fixtures, { dbCleanup: undefined }>({
  pageProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (text.startsWith('Failed to load resource')) return;
        problems.push(`console error: ${text}`);
      });
      await use(problems);
      expect(problems, 'the page reported problems').toEqual([]);
    },
    { auto: true },
  ],
  // Playwright reads fixture dependencies from this pattern: an empty one means none.
  // eslint-disable-next-line no-empty-pattern
  user: async ({}, use) => {
    await use(await createUser({ label: 'user' }));
  },
  dbCleanup: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await use(undefined);
      await closeDb();
    },
    { scope: 'worker', auto: true },
  ],
});

export { expect };

/** Signs in through the form, then waits for the dashboard of the personal organization. */
export async function signIn(
  page: Page,
  user: TestUser,
  path = '/sign-in',
): Promise<void> {
  await page.goto(path);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signInToDashboard(page: Page, user: TestUser): Promise<void> {
  await signIn(page, user);
  await expect(page).toHaveURL(`/${user.personalOrganizationId}`);
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
}

/**
 * Waits for running CSS animations and transitions to end, such as a popover's 100 ms
 * fade-in. axe measured half-transparent text as low contrast on fast CI machines. Endless
 * animations (spinners, skeleton pulses) never end, so they are skipped.
 */
async function animationsSettled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter(
        (animation) => animation.effect?.getComputedTiming().iterations !== Infinity,
      );
    // A cancelled animation rejects `finished`; that is settled too.
    await Promise.all(
      finite.map((animation) => animation.finished.catch(() => undefined)),
    );
  });
}

/** WCAG 2.2 AA checks with axe; returns readable violations (empty when the page passes). */
export async function accessibilityViolations(page: Page): Promise<string[]> {
  await animationsSettled(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(', ')})`,
  );
}

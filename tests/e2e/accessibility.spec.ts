/// <reference lib="dom" />
import type { Page } from '@playwright/test';
import { createTeam } from './support/db.ts';
import {
  accessibilityViolations,
  expect,
  signInToDashboard,
  test,
} from './support/fixtures.ts';

const PUBLIC_PAGES = ['/', '/sign-in', '/sign-up', '/forgot-password', '/reset-password'];

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('public pages pass axe (WCAG 2.2 AA)', async ({ page }) => {
      for (const path of PUBLIC_PAGES) {
        await page.goto(path);
        await expect(page.locator('h1')).toBeVisible();
        expect(await accessibilityViolations(page), path).toEqual([]);
      }
    });

    test('signed-in pages pass axe (WCAG 2.2 AA)', async ({ page, user }) => {
      const teamId = await createTeam(user.id, 'Sample: Harper Fish Market');
      await signInToDashboard(page, user);
      const pages = [
        `/${user.personalOrganizationId}`,
        `/${teamId}/settings`,
        `/${teamId}/settings/members`,
        '/account',
        '/account/sessions',
      ];
      for (const path of pages) {
        await page.goto(path);
        await expect(page.locator('h1').first()).toBeVisible();
        await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
        expect(await accessibilityViolations(page), path).toEqual([]);
      }

      // Open layers too: switcher, account menu, command menu.
      await page.goto(`/${user.personalOrganizationId}`);
      await page.getByRole('button', { name: /switch organization/i }).click();
      expect(await accessibilityViolations(page), 'organization switcher').toEqual([]);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /account menu/i }).click();
      expect(await accessibilityViolations(page), 'account menu').toEqual([]);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Control+k');
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await accessibilityViolations(page), 'command menu').toEqual([]);
    });
  });
}

test.describe('phone width (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });

  test('no page scrolls sideways', async ({ page, user }) => {
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await noHorizontalScroll(page);
    }
    await signInToDashboard(page, user);
    for (const path of [
      `/${user.personalOrganizationId}`,
      `/${user.personalOrganizationId}/settings`,
      '/account',
      '/account/sessions',
    ]) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await noHorizontalScroll(page);
    }
  });
});

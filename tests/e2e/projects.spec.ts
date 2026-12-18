/// <reference lib="dom" />
import type { Page } from '@playwright/test';
import {
  addMember,
  createProject,
  createTeam,
  createUser,
  uniqueSlug,
} from './support/db.ts';
import {
  accessibilityViolations,
  expect,
  signInToDashboard,
  test,
} from './support/fixtures.ts';

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
}

test('create, open, rename and delete a project', async ({ page, user }) => {
  const orgId = user.personalOrganizationId;
  const taken = await createProject(
    (await createUser({ label: 'other' })).personalOrganizationId,
    'Sample: Somebody else',
  );
  await signInToDashboard(page, user);

  await page.getByRole('link', { name: 'Create a project' }).click();
  await expect(page.getByRole('heading', { name: 'New project' })).toBeVisible();

  // The address follows the name until it is edited.
  const address = page.getByLabel('Address', { exact: true });
  await page.getByLabel('Project name').fill('Sample: Gbarnga Tailors');
  await expect(address).toHaveValue('sample-gbarnga-tailors');

  // Live check: taken, reserved, then free.
  await address.fill(taken.slug);
  await expect(page.getByText('That address is taken. Try another.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create project' })).toBeDisabled();
  await address.fill('admin');
  await expect(page.getByText('That address is reserved. Try another.')).toBeVisible();
  const slug = uniqueSlug('tailors');
  await address.fill(slug.toUpperCase());
  await expect(address).toHaveValue(slug);
  await expect(page.getByText('Available', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByText('Sample: Gbarnga Tailors is created.')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/${orgId}/projects/[0-9a-f-]{36}$`));
  await expect(
    page.getByRole('heading', { name: 'Sample: Gbarnga Tailors' }),
  ).toBeVisible();
  await expect(page.getByText(`${slug}.`, { exact: false })).toBeVisible();
  await expect(page.getByText('Not published yet')).toBeVisible();

  // The list shows it, newest first.
  await page.getByRole('link', { name: 'Projects' }).first().click();
  await expect(page.getByRole('link', { name: /Sample: Gbarnga Tailors/ })).toBeVisible();
  await page.getByRole('link', { name: /Sample: Gbarnga Tailors/ }).click();

  // Rename.
  await page.getByRole('link', { name: 'Settings' }).click();
  const name = page.getByLabel('Name', { exact: true });
  await name.fill('Sample: Gbarnga Tailors & Sons');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText('Renamed to Sample: Gbarnga Tailors & Sons.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Sample: Gbarnga Tailors & Sons' }),
  ).toBeVisible();

  // Delete: the button stays off until the address is typed.
  await page.getByRole('button', { name: 'Delete project' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  expect(await accessibilityViolations(page), 'delete dialog').toEqual([]);
  const confirm = dialog.getByRole('button', { name: 'Delete project' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Address').fill('wrong-address');
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Address').fill(slug);
  await confirm.click();
  await expect(
    page.getByText('Sample: Gbarnga Tailors & Sons is deleted.'),
  ).toBeVisible();
  await expect(page).toHaveURL(`/${orgId}`);
  await expect(page.getByText('No projects yet')).toBeVisible();
});

test('an unknown project shows "Project not found"', async ({ page, user }) => {
  await signInToDashboard(page, user);
  await page.goto(
    `/${user.personalOrganizationId}/projects/01900000-0000-7000-8000-000000000000`,
  );
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible();
});

test('roles: editors cannot delete, billing members cannot create', async ({
  browser,
  page,
  user,
}) => {
  const owner = await createUser({ label: 'owner' });
  const teamId = await createTeam(owner.id, 'Sample: Voinjama Rice Mill');
  const project = await createProject(teamId, 'Sample: Rice Mill site');

  await addMember(teamId, user.id, 'editor');
  await signInToDashboard(page, user);
  await page.goto(`/${teamId}`);
  await expect(page.getByRole('link', { name: 'New project' })).toBeVisible();
  await page.goto(`/${teamId}/projects/${project.id}/settings`);
  await expect(page.getByLabel('Name', { exact: true })).toBeEditable();
  await expect(page.getByRole('button', { name: 'Delete project' })).toHaveCount(0);

  const billing = await createUser({ label: 'billing' });
  await addMember(teamId, billing.id, 'billing');
  // A separate browser context, so nothing of the editor's session carries over.
  const context = await browser.newContext();
  const billingPage = await context.newPage();
  await signInToDashboard(billingPage, billing);
  await billingPage.goto(`/${teamId}`);
  await expect(
    billingPage.getByRole('link', { name: /Sample: Rice Mill site/ }),
  ).toBeVisible();
  await expect(billingPage.getByRole('link', { name: 'New project' })).toHaveCount(0);
  await billingPage.goto(`/${teamId}/projects/${project.id}/settings`);
  await expect(billingPage.getByLabel('Name', { exact: true })).toHaveAttribute(
    'readonly',
    '',
  );
  await expect(billingPage.getByRole('button', { name: 'Save' })).toHaveCount(0);
  await context.close();
});

test('the command menu lists projects', async ({ page, user }) => {
  const project = await createProject(
    user.personalOrganizationId,
    'Sample: Kakata Bakery',
  );
  await signInToDashboard(page, user);
  await page.keyboard.press('Control+k');
  await page.getByRole('option', { name: 'Sample: Kakata Bakery' }).click();
  await expect(page).toHaveURL(`/${user.personalOrganizationId}/projects/${project.id}`);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`project pages pass axe in the ${colorScheme} theme`, async ({ page, user }) => {
    test.slow(); // four pages, each scanned by axe
    await page.emulateMedia({ colorScheme });
    const orgId = user.personalOrganizationId;
    const project = await createProject(orgId, 'Sample: Buchanan Fish Shop');
    await signInToDashboard(page, user);
    for (const path of [
      `/${orgId}`,
      `/${orgId}/new`,
      `/${orgId}/projects/${project.id}`,
      `/${orgId}/projects/${project.id}/settings`,
    ]) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
      expect(await accessibilityViolations(page), path).toEqual([]);
    }
  });
}

test.describe('on a 360 px phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('project pages do not scroll sideways', async ({ page, user }) => {
    const orgId = user.personalOrganizationId;
    const project = await createProject(
      orgId,
      'Sample: Monrovia Central Pharmacy and Medical Supplies',
      uniqueSlug('a-very-long-pharmacy-name'),
    );
    await signInToDashboard(page, user);
    for (const path of [
      `/${orgId}`,
      `/${orgId}/new`,
      `/${orgId}/projects/${project.id}`,
      `/${orgId}/projects/${project.id}/settings`,
    ]) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
      await noHorizontalScroll(page);
    }
  });
});

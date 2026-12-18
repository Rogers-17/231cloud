import { addMember, createTeam, createUser } from './support/db.ts';
import { expect, signInToDashboard, test } from './support/fixtures.ts';

test('create a team from the switcher, switch, rename it, see its members', async ({
  page,
  user,
}) => {
  await signInToDashboard(page, user);

  await page.getByRole('button', { name: /switch organization/i }).click();
  await page.getByRole('option', { name: 'Create team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create a team' });
  await dialog.getByRole('button', { name: 'Create team' }).click();
  await expect(dialog.getByText(/at least 1 character|Too small/i)).toBeVisible();
  await dialog.getByLabel('Team name').fill('Sample: Paynesville Youth Choir');
  await dialog.getByRole('button', { name: 'Create team' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Sample: Paynesville Youth Choir is ready.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Sample: Paynesville Youth Choir/ }),
  ).toBeVisible();
  const teamUrl = page.url();

  // Switch back to the personal organization and to the team again.
  await page.getByRole('button', { name: /switch organization/i }).click();
  await page.getByRole('option', { name: user.name }).click();
  await expect(page).toHaveURL(`/${user.personalOrganizationId}`);
  await page.getByRole('button', { name: /switch organization/i }).click();
  await page.getByRole('option', { name: 'Sample: Paynesville Youth Choir' }).click();
  await expect(page).toHaveURL(teamUrl);

  // /dashboard remembers the last organization.
  await page.goto('/dashboard');
  await expect(page).toHaveURL(teamUrl);

  await page
    .getByRole('navigation', { name: 'Organization' })
    .getByRole('link', { name: 'Settings' })
    .click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  const name = page.getByLabel('Name', { exact: true });
  await name.fill('Sample: Paynesville Choir');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Renamed to Sample: Paynesville Choir.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Sample: Paynesville Choir/ }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Members' }).click();
  const main = page.getByRole('main');
  await expect(main.getByText(user.email)).toBeVisible();
  await expect(main.getByText('Owner', { exact: true })).toBeVisible();
  await expect(main.getByText('You', { exact: true })).toBeVisible();
});

test("an editor can't rename the team; outsiders see 'Organization not found'", async ({
  page,
  user,
}) => {
  const owner = await createUser({ label: 'owner' });
  const teamId = await createTeam(owner.id, 'Sample: Gbarnga Bakery');
  await addMember(teamId, user.id, 'editor');
  const strangersTeam = await createTeam(owner.id, 'Sample: Private Team');

  await signInToDashboard(page, user);
  await page.goto(`/${teamId}/settings`);
  await expect(page.getByLabel('Name', { exact: true })).toHaveAttribute('readonly', '');
  await expect(
    page.getByText('Only owners and admins can rename this organization.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);

  await page.goto(`/${teamId}/settings/members`);
  const main = page.getByRole('main');
  await expect(main.getByText(owner.email)).toBeVisible();
  await expect(main.getByText('Editor', { exact: true })).toBeVisible();

  for (const id of [strangersTeam, '0190a1b2-0000-7000-8000-00000000dead', 'not-an-id']) {
    await page.goto(`/${id}`);
    await expect(
      page.getByRole('heading', { name: 'Organization not found' }),
    ).toBeVisible();
  }
});

test('account: name, phone in Liberian format, time zone', async ({ page, user }) => {
  await signInToDashboard(page, user);
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: 'Account settings' }).click();
  await expect(page).toHaveURL('/account');

  await page.getByLabel('Name', { exact: true }).fill('Sample: Mamie Tailoring');
  await page.getByRole('button', { name: 'Save' }).first().click();
  await expect(page.getByText('Name saved.')).toBeVisible();

  const phone = page.getByLabel('Phone', { exact: true });
  await phone.fill('12');
  await phone.press('Enter');
  await expect(
    page.getByText('Enter a phone number like +231 77 000 0000.'),
  ).toBeVisible();
  await phone.fill('0770000000');
  await phone.press('Enter');
  await expect(page.getByText('Phone number saved.')).toBeVisible();
  await expect(phone).toHaveValue('+231 77 000 0000');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Phone number removed.')).toBeVisible();
  await expect(phone).toHaveValue('');

  const zone = page.getByLabel('Time zone', { exact: true });
  await expect(zone).toHaveValue('Africa/Monrovia');
  await zone.fill('Lagos');
  await page.getByRole('option', { name: 'Africa/Lagos' }).click();
  const zoneCard = page.locator('[data-slot=card]').filter({ hasText: 'Time zone' });
  await zoneCard.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Time zone saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Time zone', { exact: true })).toHaveValue('Africa/Lagos');
});

test('sessions: see this device, sign out the others', async ({
  page,
  browser,
  user,
}) => {
  const other = await browser.newContext();
  await signInToDashboard(await other.newPage(), user);

  await signInToDashboard(page, user);
  await page.goto('/account/sessions');
  const rows = page.getByTestId('session-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'This device' })).toHaveCount(1);
  await expect(rows.first()).toContainText(/on Windows|Unknown device/);
  await expect(
    page
      .getByText(/last active \d{1,2} \w{3} \d{4}, \d{1,2}:\d{2} [AP]M \(Monrovia time\)/)
      .first(),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Sign out of other sessions' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Sign out others' })
    .click();
  await expect(page.getByText('Signed out of all other sessions.')).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: 'Sign out of other sessions' }),
  ).toBeDisabled();
  await other.close();
});

test('command menu works from the keyboard', async ({ page, user }) => {
  await signInToDashboard(page, user);
  await page.keyboard.press('Control+k');
  const menu = page.getByRole('dialog');
  await expect(menu.getByPlaceholder('Type a command or search…')).toBeFocused();
  await page.keyboard.type('sessions');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/account/sessions');
  await expect(menu).toBeHidden();

  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('sign out: back to sign-in, and Back shows no account data', async ({
  page,
  user,
}) => {
  await signInToDashboard(page, user);
  await page.goto('/account');
  await expect(page.getByText(user.email).first()).toBeVisible();
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');
  await page.goBack();
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByText(user.email)).toHaveCount(0);
});

test('the theme choice survives a reload', async ({ page, user }) => {
  await signInToDashboard(page, user);
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitemradio', { name: 'Light' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

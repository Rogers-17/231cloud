/// <reference lib="dom" />
import { createUser, uniqueEmail } from './support/db.ts';
import { expect, signIn, signInToDashboard, test } from './support/fixtures.ts';
import { emailLink } from './support/mail.ts';

test('sign up, confirm the email from the link, sign in, land on the dashboard', async ({
  page,
}) => {
  const email = uniqueEmail('journey');
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL('/sign-up');
  await expect(page).toHaveTitle('Create your account | 231Cloud');

  // Client-side validation from the shared contracts, before anything is sent.
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your name.')).toBeVisible();

  await page.getByLabel('Your name').fill("Sample: Kollie's Cookshop");
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Use at least 10 characters.')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();

  await page.getByLabel('Password', { exact: true }).fill('palm wine at sunrise 231');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'type',
    'text',
  );
  await page.getByRole('button', { name: 'Create account' }).click();
  // Password hashing is deliberately slow; give it room on a busy machine.
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(email)).toBeVisible();

  // Sign in before confirming: the dashboard shows the banner.
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('palm wine at sunrise 231');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await expect(page.getByText('Confirm your email to publish sites')).toBeVisible();
  await expect(page.getByText('No projects yet')).toBeVisible();
  // An unconfirmed email can still create drafts (decision X-22).
  await expect(page.getByRole('link', { name: 'Create a project' })).toBeVisible();

  // The link from the email: the token leaves the address bar straight away.
  await page.goto(await emailLink(email, 'verify-email'));
  await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();
  await expect(page).not.toHaveURL(/token/);
  await page.getByRole('link', { name: 'Continue to your dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await expect(page.getByText('Confirm your email to publish sites')).toHaveCount(0);

  // The link works once.
  await page.goto(await emailLink(email, 'verify-email'));
  await expect(
    page.getByRole('heading', { name: "We couldn't confirm your email" }),
  ).toBeVisible();
});

test('a wrong password shows the generic message and clears the password', async ({
  page,
  user,
}) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('not the password at all');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('[data-slot=alert]')).toContainText(/email or password/i);
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page).toHaveURL('/sign-in');
});

test('forgot password: the link sets a new password and signs out everywhere', async ({
  page,
  browser,
  user,
}) => {
  // A second browser that is signed in already.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signInToDashboard(otherPage, user);

  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  // Password hashing is deliberately slow; give it room on a busy machine.
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible({
    timeout: 30_000,
  });

  await page.goto(await emailLink(user.email, 'reset-password'));
  await expect(page).not.toHaveURL(/token/);
  const newPassword = 'new cassava leaf password 2026';
  await page.getByLabel('New password').fill(newPassword);
  await page.getByLabel('Type it again').fill('something different entirely');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText("The passwords don't match.")).toBeVisible();
  await page.getByLabel('Type it again').fill(newPassword);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('heading', { name: 'Password changed' })).toBeVisible();

  // The other browser's session was revoked: its next page goes to sign-in.
  await otherPage.goto('/account');
  await expect(otherPage).toHaveURL(/\/sign-in/);
  await other.close();

  await signInToDashboard(page, { ...user, password: newPassword });
});

test('a reset link without its token explains what to do', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(
    page.getByRole('heading', { name: 'This link is incomplete' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Send a new link' })).toHaveAttribute(
    'href',
    '/forgot-password',
  );
});

test('protected pages send you to sign-in and back again', async ({ page, user }) => {
  await page.goto('/account/sessions');
  await expect(page).toHaveURL('/sign-in?next=%2Faccount%2Fsessions');
  await signIn(page, user, page.url());
  await expect(page).toHaveURL('/account/sessions');
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible();
});

for (const next of [
  '//evil.example',
  '/\\evil.example',
  'https://evil.example',
  'javascript:alert(1)',
]) {
  test(`sign-in never sends you off-site: next=${next}`, async ({ page, user }) => {
    await signIn(page, user, `/sign-in?next=${encodeURIComponent(next)}`);
    await expect(page).toHaveURL(`/${user.personalOrganizationId}`);
  });
}

test('an encoded double slash stays on this site', async ({ page, user, baseURL }) => {
  await signIn(page, user, `/sign-in?next=${encodeURIComponent('/%2F%2Fevil.example')}`);
  await expect(
    page.getByRole('heading', { name: 'Organization not found' }),
  ).toBeVisible();
  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? '').origin);
});

test('a stale session cookie costs one trip to sign-in, not a loop', async ({
  page,
  context,
}) => {
  await page.goto('/status');
  // A cookie the API doesn't know, as a browser would keep after the session expired.
  await page.evaluate(() => {
    document.cookie = `__Host-sid=${'x'.repeat(43)}; Path=/; Secure; SameSite=Lax`;
  });
  expect((await context.cookies()).some((c) => c.name === '__Host-sid')).toBe(true);
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('heading', { name: 'Sign in to 231Cloud' })).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === '__Host-sid')).toBeUndefined();
});

test('signed-in people skip the landing and sign-in pages', async ({ page }) => {
  const person = await createUser({ label: 'skip' });
  await signInToDashboard(page, person);
  await page.goto('/');
  await expect(page).toHaveURL(`/${person.personalOrganizationId}`);
  await page.goto('/sign-in');
  await expect(page).toHaveURL(`/${person.personalOrganizationId}`);
});

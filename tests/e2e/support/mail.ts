import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';

/** The file mail driver's folder (`MAIL_DRIVER=file`): nothing is sent during tests. */
const MAIL_DIR = process.env.MAIL_LOCAL_DIR ?? '.data/mail';

async function findMessage(to: string, subject: RegExp): Promise<string | null> {
  const files = (await readdir(MAIL_DIR).catch(() => [] as string[]))
    .filter((name) => name.endsWith('.eml'))
    .sort()
    .reverse();
  for (const file of files.slice(0, 200)) {
    const text = await readFile(join(MAIL_DIR, file), 'utf8');
    const header = text.slice(0, text.indexOf('\n\n') > 0 ? text.indexOf('\n\n') : 2000);
    if (header.includes(`To: ${to}`) && subject.test(header)) return text;
  }
  return null;
}

/**
 * Waits for the worker to write the email, then returns the link's path and fragment
 * (`/verify-email#token=…`), to open on whatever origin the test runs against.
 */
export async function emailLink(
  to: string,
  page: 'verify-email' | 'reset-password',
): Promise<string> {
  const subject =
    page === 'verify-email' ? /^Subject: Confirm your email/m : /^Subject: Reset/m;
  let message: string | null = null;
  await expect
    .poll(
      async () => {
        message = await findMessage(to, subject);
        return message !== null;
      },
      { message: `email to ${to} (is the worker running?)`, timeout: 30_000 },
    )
    .toBe(true);
  const match = new RegExp(`/${page}#token=[A-Za-z0-9_-]{43}`).exec(message ?? '');
  if (!match) throw new Error(`no ${page} link in the email to ${to}`);
  return match[0];
}

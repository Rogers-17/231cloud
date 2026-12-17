import { createAccount } from '@231cloud/db/accounts';
import { createDb, createPool } from '@231cloud/db/client';
import { emailTokens } from '@231cloud/db/schema/email-tokens';
import { users } from '@231cloud/db/schema/users';
import { consumeEmailToken, hashToken } from '@231cloud/db/tokens';
import { QUEUE_OPTIONS, QUEUES } from '@231cloud/jobs/queues';
import type { MailMessage, Mailer } from '@231cloud/providers/mail/types';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it, vi } from 'vitest';
import { sendAuthEmail, type AuthEmailDeps } from '../src/jobs/auth-email.ts';

const pool = createPool(inject('databaseUrl'), { max: 2 });
const db = createDb(pool);

afterAll(async () => {
  await pool.end();
});

class MemoryMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  async send(message: MailMessage) {
    this.sent.push(message);
    return { id: randomUUID() };
  }
}

async function makeUser(verified = false) {
  const created = await db.transaction((tx) =>
    createAccount(tx, {
      email: `worker-${randomUUID()}@example.com`,
      name: 'Sample: Worker Test',
      passwordHash: '!no-password-set',
      ...(verified ? { emailVerifiedAt: new Date() } : {}),
    }),
  );
  if (!created) throw new Error('user exists');
  return created.user;
}

function deps(mailer: Mailer): AuthEmailDeps {
  return {
    db,
    mailer,
    appUrl: 'https://app.231cloud.online',
    logger: { info: vi.fn(), warn: vi.fn() },
  };
}

function tokenFrom(text: string, page: string): string {
  const match = new RegExp(
    `https://app\\.231cloud\\.online/${page}#token=([A-Za-z0-9_-]{43})`,
  ).exec(text);
  if (!match?.[1]) throw new Error(`no ${page} link in: ${text}`);
  return match[1];
}

describe('email.auth job', () => {
  it('sends a verification link whose token (in the URL fragment) matches the stored hash', async () => {
    const user = await makeUser();
    const mailer = new MemoryMailer();
    await sendAuthEmail(deps(mailer), { kind: 'verify_email', userId: user.id });
    const [message] = mailer.sent;
    expect(message?.to).toBe(user.email);
    expect(message?.subject).toBe('Confirm your email for 231Cloud');
    expect(message?.text).toContain('Hi Sample: Worker Test,');
    expect(message?.text).toContain('expires in 24 hours');
    const token = tokenFrom(message?.text ?? '', 'verify-email');
    const [row] = await db
      .select()
      .from(emailTokens)
      .where(eq(emailTokens.userId, user.id));
    expect(row?.tokenHash.equals(hashToken(token))).toBe(true);
    expect(row?.purpose).toBe('verify_email');
    expect(await consumeEmailToken(db, { token, purpose: 'verify_email' })).toEqual({
      userId: user.id,
      email: user.email,
    });
  });

  it('sends a 1-hour reset link', async () => {
    const user = await makeUser(true);
    const mailer = new MemoryMailer();
    await sendAuthEmail(deps(mailer), { kind: 'password_reset', userId: user.id });
    const text = mailer.sent[0]?.text ?? '';
    expect(mailer.sent[0]?.subject).toBe('Reset your 231Cloud password');
    expect(text).toContain('expires in 1 hour');
    const token = tokenFrom(text, 'reset-password');
    const [row] = await db
      .select()
      .from(emailTokens)
      .where(eq(emailTokens.tokenHash, hashToken(token)));
    const ttl = (row?.expiresAt.getTime() ?? 0) - (row?.createdAt.getTime() ?? 0);
    expect(Math.abs(ttl - 60 * 60 * 1000)).toBeLessThan(5_000);
  });

  it('sends "account exists" without any token', async () => {
    const user = await makeUser(true);
    const mailer = new MemoryMailer();
    await sendAuthEmail(deps(mailer), { kind: 'account_exists', userId: user.id });
    expect(mailer.sent[0]?.subject).toBe('You already have a 231Cloud account');
    expect(mailer.sent[0]?.text).not.toContain('#token=');
    expect(
      await db.select().from(emailTokens).where(eq(emailTokens.userId, user.id)),
    ).toEqual([]);
  });

  it('skips deleted, suspended and already-verified users', async () => {
    const mailer = new MemoryMailer();
    await sendAuthEmail(deps(mailer), { kind: 'verify_email', userId: randomUUID() });
    const verified = await makeUser(true);
    await sendAuthEmail(deps(mailer), { kind: 'verify_email', userId: verified.id });
    const suspended = await makeUser();
    await db.update(users).set({ status: 'suspended' }).where(eq(users.id, suspended.id));
    await sendAuthEmail(deps(mailer), { kind: 'password_reset', userId: suspended.id });
    expect(mailer.sent).toEqual([]);
  });

  it('retries 4 times with backoff, then dead-letters', () => {
    const queue = QUEUE_OPTIONS.find((q) => q.name === QUEUES.authEmail);
    expect(queue?.options).toMatchObject({
      retryLimit: 4,
      retryBackoff: true,
      deadLetter: QUEUES.emailDeadLetter,
    });
    const names = QUEUE_OPTIONS.map((q) => q.name);
    expect(names.indexOf(QUEUES.emailDeadLetter)).toBeLessThan(
      names.indexOf(QUEUES.authEmail),
    );
  });
});

import { randomUUID } from 'node:crypto';
import type { OrganizationRole } from '@231cloud/contracts/organizations';
import { createAccount } from '@231cloud/db/accounts';
import { createDb, createPool, type Db } from '@231cloud/db/client';
import { memberships } from '@231cloud/db/schema/memberships';
import { organizations } from '@231cloud/db/schema/organizations';
import type { User } from '@231cloud/db/schema/users';
import { createBoss, type JobSender } from '@231cloud/jobs/boss';
import type { Express } from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, inject } from 'vitest';
import { createApp, type AppDeps } from '../src/app.ts';
import { SESSION_COOKIE } from '../src/auth/cookies.ts';
import { hashPassword } from '../src/auth/password.ts';
import { memoryLimiterFactory } from '../src/rate-limit/limiter.ts';

export const silentLogger = pino({ level: 'silent' });
export const TEST_SESSION_SECRET = 'test-session-secret-0123456789abcdef';
export const TEST_APP_URL = 'http://localhost:3000';
export const TEST_PASSWORD = 'a long test password';

export const okChecks: AppDeps['health']['checks'] = {
  database: async () => {},
  jobs: async () => {},
};

let pool: ReturnType<typeof createPool> | undefined;
let db: Db | undefined;
type Boss = ReturnType<typeof createBoss>;
let boss: Boss | undefined;
let bossStarted: Promise<unknown> | undefined;

/** Drizzle on the throwaway test database (one pool per test file). */
export function testDb(): Db {
  pool ??= createPool(inject('databaseUrl'), { max: 4 });
  db ??= createDb(pool);
  return db;
}

/** pg-boss, started on first use. */
export async function testBoss(): Promise<Boss> {
  boss ??= createBoss(inject('databaseUrl'), {
    supervise: false,
    schedule: false,
    registerInstance: false,
    max: 2,
  });
  bossStarted ??= boss.start();
  await bossStarted;
  return boss;
}

const jobs = {
  send: async (...args: Parameters<JobSender['send']>) =>
    (await testBoss()).send(...(args as [string, object, object])),
} as JobSender;

afterAll(async () => {
  if (boss) await boss.stop({ graceful: false });
  await pool?.end();
});

/** An app on the test database with in-process rate limits, unless overridden. */
export function testApp(overrides: Partial<AppDeps> = {}) {
  return createApp({
    logger: silentLogger,
    health: { version: '0.1.0', checks: okChecks },
    limiterFactory: memoryLimiterFactory,
    db: testDb(),
    jobs,
    sessionSecret: TEST_SESSION_SECRET,
    appUrl: TEST_APP_URL,
    ...overrides,
  });
}

export function uniqueEmail(label = 'user'): string {
  return `${label}-${randomUUID()}@example.com`;
}

/** Creates an account straight in the database (verified unless told otherwise). */
export async function createTestUser(
  options: { email?: string; password?: string; name?: string; verified?: boolean } = {},
): Promise<User> {
  const passwordHash = await hashPassword(options.password ?? TEST_PASSWORD);
  const created = await testDb().transaction((tx) =>
    createAccount(tx, {
      email: options.email ?? uniqueEmail(),
      name: options.name ?? 'Sample: Test User',
      passwordHash,
      ...(options.verified === false ? {} : { emailVerifiedAt: new Date() }),
    }),
  );
  if (!created) throw new Error('test user already exists');
  return created.user;
}

/** A team organization owned by `ownerId`, created straight in the database. */
export async function createTestOrganization(
  ownerId: string,
  name = 'Sample: Test Team',
): Promise<string> {
  return testDb().transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({ name, kind: 'team' })
      .returning({ id: organizations.id });
    if (!org) throw new Error('organization insert returned nothing');
    await tx
      .insert(memberships)
      .values({ organizationId: org.id, userId: ownerId, role: 'owner' });
    return org.id;
  });
}

/** Adds a member directly (invitations don't exist yet). */
export async function addTestMember(
  organizationId: string,
  userId: string,
  role: OrganizationRole,
): Promise<void> {
  await testDb().insert(memberships).values({ organizationId, userId, role });
}

/** `__Host-sid=…` from a response, for the Cookie header of later requests. */
export function sessionCookieFrom(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) throw new Error('no session cookie in the response');
  return cookie.split(';')[0] ?? '';
}

export interface SignedIn {
  cookie: string;
  csrfToken: string;
  userId: string;
}

export async function signIn(
  app: Express,
  email: string,
  password = TEST_PASSWORD,
): Promise<SignedIn> {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`sign-in failed: ${res.status} ${res.text}`);
  return {
    cookie: sessionCookieFrom(res),
    csrfToken: res.body.data.csrfToken as string,
    userId: res.body.data.user.id as string,
  };
}

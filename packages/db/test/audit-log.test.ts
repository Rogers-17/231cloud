import { eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { auditLogs } from '../src/schema/audit-logs.ts';
import { pgErrorCode, rollbackRunner } from './helpers.ts';

const { withRollback, end } = rollbackRunner(inject('databaseUrl'));
afterAll(end);

const INSUFFICIENT_PRIVILEGE = '42501';

describe('audit_logs is append-only', () => {
  it('accepts new entries', () =>
    withRollback(async (tx) => {
      const [entry] = await tx
        .insert(auditLogs)
        .values({
          actorType: 'system',
          action: 'user.registered',
          targetType: 'user',
          targetId: 'x',
          ip: '197.231.1.1',
          requestId: 'req-1',
        })
        .returning();
      expect(entry?.occurredAt).toBeInstanceOf(Date);
    }));

  it('refuses UPDATE, DELETE and TRUNCATE', () =>
    withRollback(async (tx) => {
      const [entry] = await tx
        .insert(auditLogs)
        .values({ actorType: 'admin', action: 'site.taken_down' })
        .returning();
      const id = entry?.id ?? '';
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .update(auditLogs)
            .set({ action: 'site.restored' })
            .where(eq(auditLogs.id, id)),
        ),
      ).toBe(INSUFFICIENT_PRIVILEGE);
      expect(
        await pgErrorCode(tx, (sp) => sp.delete(auditLogs).where(eq(auditLogs.id, id))),
      ).toBe(INSUFFICIENT_PRIVILEGE);
      expect(await pgErrorCode(tx, (sp) => sp.execute(sql`truncate audit_logs`))).toBe(
        INSUFFICIENT_PRIVILEGE,
      );
    }));

  it('allows DELETE only for a retention purge that says so', () =>
    withRollback(async (tx) => {
      const [entry] = await tx
        .insert(auditLogs)
        .values({ actorType: 'system', action: 'session.revoked' })
        .returning();
      const id = entry?.id ?? '';
      expect(
        await pgErrorCode(tx, async (sp) => {
          await sp.execute(sql`set local app.audit_purge = 'on'`);
          await sp.delete(auditLogs).where(eq(auditLogs.id, id));
        }),
      ).toBeNull();
    }));

  it.each(['Deleted User', 'user', 'user.', 'User.Registered'])(
    'rejects action %j',
    (action) =>
      withRollback(async (tx) => {
        expect(
          await pgErrorCode(tx, (sp) =>
            sp.insert(auditLogs).values({ actorType: 'system', action }),
          ),
        ).toBe('23514');
      }),
  );
});

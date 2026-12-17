import { sql } from 'drizzle-orm';
import { check, index, inet, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { primaryId, timestamptz } from './types.ts';

export const AUDIT_ACTOR_TYPES = ['user', 'admin', 'system', 'provider'] as const;

/**
 * Who did what, when (ADM-6). Append-only: a trigger (migration 0002) rejects UPDATE, and
 * DELETE unless the transaction sets `app.audit_purge = 'on'` (retention job, D-25).
 * No foreign keys, so deleting a user neither fails nor rewrites history.
 * `before`/`after` must already be redacted by the caller.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: primaryId(),
    occurredAt: timestamptz().notNull().defaultNow(),
    actorType: text({ enum: AUDIT_ACTOR_TYPES }).notNull(),
    actorUserId: uuid(),
    organizationId: uuid(),
    action: text().notNull(),
    targetType: text(),
    targetId: text(),
    before: jsonb(),
    after: jsonb(),
    ip: inet(),
    requestId: text(),
  },
  (t) => [
    index('audit_logs_organization_idx').on(t.organizationId, t.occurredAt.desc()),
    index('audit_logs_actor_idx').on(t.actorUserId, t.occurredAt.desc()),
    index('audit_logs_target_idx').on(t.targetType, t.targetId),
    check(
      'audit_logs_actor_type',
      sql`${t.actorType} in ('user', 'admin', 'system', 'provider')`,
    ),
    check('audit_logs_action_format', sql`${t.action} ~ '^[a-z_]+(\\.[a-z_]+)+$'`),
  ],
);

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;

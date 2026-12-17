import type { DbExecutor } from '@231cloud/db/client';
import { auditLogs, type NewAuditLog } from '@231cloud/db/schema/audit-logs';

export interface AuditEntry {
  action: string;
  actorUserId: string;
  organizationId?: string | null;
  targetType?: string;
  targetId?: string;
  /** Already redacted: only the fields a reviewer needs, never secrets. */
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string | null;
  requestId?: string | null;
}

/** Appends one row to `audit_logs` (append-only table) as the signed-in user. */
export async function insertAuditLog(db: DbExecutor, entry: AuditEntry): Promise<void> {
  const row: NewAuditLog = { actorType: 'user', ...entry };
  await db.insert(auditLogs).values(row);
}

declare const tenantScopeBrand: unique symbol;

/**
 * Proof that the caller may act on one organization's data. Repository functions for
 * tenant-owned tables take a `TenantScope` as their first argument and filter by its
 * `organizationId`, so a query without an organization doesn't compile.
 *
 * In the API only the membership check creates one (`apps/api/src/tenancy/`); the worker
 * creates one from an organization id it read from the database. ESLint refuses
 * `tenantScope` imports anywhere else (docs/CONVENTIONS.md §4).
 */
export interface TenantScope {
  readonly organizationId: string;
  readonly [tenantScopeBrand]: true;
}

/** Wraps an organization id that has already been authorized. Restricted by ESLint. */
export function tenantScope(organizationId: string): TenantScope {
  return { organizationId } as TenantScope;
}

/**
 * Every table is either tenant-owned (an `organization_id` column, NOT NULL and indexed,
 * and queried only through a `TenantScope`) or global. A test fails when a table is in
 * neither list, so a new table can't skip the decision.
 */
export const TENANT_TABLES: readonly string[] = ['projects'];

/** Global tables, with why each one isn't scoped by organization. */
export const GLOBAL_TABLES: Readonly<Record<string, string>> = {
  users: 'people exist across organizations; reached through memberships',
  sessions: 'belong to a user; always filtered by user id',
  email_tokens: 'belong to a user; always filtered by user id',
  organizations: 'the tenants themselves; reached through the membership check',
  memberships: 'the link between users and tenants; read by the membership check',
  audit_logs: 'append-only record across tenants; organization_id kept for filtering',
  rate_limits: 'rate-limit counters, never read by application queries',
  slug_reservations:
    'site addresses are global hostnames; a held row names the organization that may reuse it',
};

import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations.ts';
import { createdAt, primaryId, updatedAt } from './types.ts';
import { users } from './users.ts';

export const PROJECT_STATUSES = [
  'draft',
  'published',
  'unpublished',
  'suspended',
] as const;

/**
 * A site in an organization (PUB-1). The slug is its hostname label under the sites domain,
 * unique across all organizations. Files, deployments and the active deployment arrive in
 * Phase 2; until then every project is a draft.
 */
export const projects = pgTable(
  'projects',
  {
    id: primaryId(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    slug: text().notNull(),
    status: text({ enum: PROJECT_STATUSES }).notNull().default('draft'),
    createdByUserId: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('projects_slug_key').on(t.slug),
    index('projects_organization_idx').on(t.organizationId, t.createdAt.desc()),
    check('projects_name_length', sql`char_length(${t.name}) between 1 and 60`),
    check(
      'projects_slug_format',
      sql`${t.slug} ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' and ${t.slug} not like '%--%'`,
    ),
    check(
      'projects_status',
      sql`${t.status} in ('draft', 'published', 'unpublished', 'suspended')`,
    ),
  ],
);

export type ProjectRow = typeof projects.$inferSelect;
export type NewProjectRow = typeof projects.$inferInsert;

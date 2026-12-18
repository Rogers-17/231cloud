import type { DbExecutor } from '@231cloud/db/client';
import { organizations } from '@231cloud/db/schema/organizations';
import { projects, type ProjectRow } from '@231cloud/db/schema/projects';
import { slugReservations } from '@231cloud/db/schema/slug-reservations';
import type { TenantScope } from '@231cloud/db/tenant';
import { and, count, desc, eq } from 'drizzle-orm';

export interface Page {
  page: number;
  pageSize: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The organization a project belongs to: the one unscoped lookup, used only by the route
 * resolver before the membership check. Returns nothing else about the project.
 */
export async function findProjectOrganizationId(
  db: DbExecutor,
  projectId: string,
): Promise<string | null> {
  if (!UUID.test(projectId)) return null;
  const [row] = await db
    .select({ organizationId: projects.organizationId })
    .from(projects)
    .where(eq(projects.id, projectId));
  return row?.organizationId ?? null;
}

/** Projects of one organization, newest first. */
export async function listProjects(
  db: DbExecutor,
  scope: TenantScope,
  { page, pageSize }: Page,
): Promise<{ rows: ProjectRow[]; total: number }> {
  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.organizationId, scope.organizationId))
    .orderBy(desc(projects.createdAt), desc(projects.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [total] = await db
    .select({ n: count() })
    .from(projects)
    .where(eq(projects.organizationId, scope.organizationId));
  return { rows, total: total?.n ?? 0 };
}

export async function getProject(
  db: DbExecutor,
  scope: TenantScope,
  projectId: string,
): Promise<ProjectRow | null> {
  const [row] = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.id, projectId), eq(projects.organizationId, scope.organizationId)),
    );
  return row ?? null;
}

/**
 * Locks the organization row so two parallel creates can't both pass the project limit,
 * then counts its projects. Call inside a transaction.
 */
export async function lockAndCountProjects(
  tx: DbExecutor,
  scope: TenantScope,
): Promise<number> {
  await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, scope.organizationId))
    .for('update');
  const [row] = await tx
    .select({ n: count() })
    .from(projects)
    .where(eq(projects.organizationId, scope.organizationId));
  return row?.n ?? 0;
}

/** Is a project using this slug (in any organization)? Global by nature: hostnames are. */
export async function slugInUse(db: DbExecutor, slug: string): Promise<boolean> {
  const [row] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.slug, slug));
  return Boolean(row);
}

export async function findSlugReservation(db: DbExecutor, slug: string) {
  const [row] = await db
    .select()
    .from(slugReservations)
    .where(eq(slugReservations.slug, slug));
  return row ?? null;
}

export async function deleteSlugReservation(db: DbExecutor, slug: string): Promise<void> {
  await db.delete(slugReservations).where(eq(slugReservations.slug, slug));
}

export async function insertProject(
  tx: DbExecutor,
  scope: TenantScope,
  values: { name: string; slug: string; createdByUserId: string },
): Promise<ProjectRow> {
  const [row] = await tx
    .insert(projects)
    .values({ organizationId: scope.organizationId, ...values })
    .returning();
  if (!row) throw new Error('project insert returned nothing');
  return row;
}

export async function renameProject(
  db: DbExecutor,
  scope: TenantScope,
  projectId: string,
  name: string,
): Promise<ProjectRow | null> {
  const [row] = await db
    .update(projects)
    .set({ name })
    .where(
      and(eq(projects.id, projectId), eq(projects.organizationId, scope.organizationId)),
    )
    .returning();
  return row ?? null;
}

export async function deleteProject(
  db: DbExecutor,
  scope: TenantScope,
  projectId: string,
): Promise<ProjectRow | null> {
  const [row] = await db
    .delete(projects)
    .where(
      and(eq(projects.id, projectId), eq(projects.organizationId, scope.organizationId)),
    )
    .returning();
  return row ?? null;
}

/** Holds a deleted project's slug for its organization until `until` (replaces any old hold). */
export async function holdSlug(
  db: DbExecutor,
  scope: TenantScope,
  slug: string,
  until: Date,
): Promise<void> {
  await db
    .insert(slugReservations)
    .values({ slug, reason: 'held', organizationId: scope.organizationId, until })
    .onConflictDoUpdate({
      target: slugReservations.slug,
      set: { reason: 'held', organizationId: scope.organizationId, until },
      // Never weaken a takedown into a hold.
      setWhere: eq(slugReservations.reason, 'held'),
    });
}

import type { ListMeta, PaginationQuery } from '@231cloud/contracts/pagination';
import {
  MAX_PROJECTS_PER_ORGANIZATION,
  type CreateProjectBody,
  type Project,
  type SlugAvailability,
  type UpdateProjectBody,
} from '@231cloud/contracts/projects';
import {
  isReservedSlug,
  isValidSlug,
  normalizeSlug,
  SLUG_HOLD_DAYS,
  SLUG_REASON_MESSAGES,
  type SlugUnavailableReason,
} from '@231cloud/contracts/slugs';
import type { Db, DbExecutor } from '@231cloud/db/client';
import { isUniqueViolation } from '@231cloud/db/errors';
import type { ProjectRow } from '@231cloud/db/schema/projects';
import type { TenantScope } from '@231cloud/db/tenant';
import { AppError } from '../../errors.ts';
import type { AuthContext } from '../../http/define-route.ts';
import type { RequestInfo } from '../../http/request-info.ts';
import { Guard } from '../../rate-limit/guard.ts';
import type { LimiterFactory } from '../../rate-limit/limiter.ts';
import type { OrgContext } from '../../tenancy/membership.ts';
import { insertAuditLog } from '../audit/repo.ts';
import { PROJECT_LIMITS } from './limits.ts';
import * as repo from './repo.ts';

export const projectNotFound = () => new AppError(404, 'NOT_FOUND', 'Project not found.');

function slugUnavailable(reason: SlugUnavailableReason): AppError {
  const message = SLUG_REASON_MESSAGES[reason];
  return new AppError(409, 'SLUG_UNAVAILABLE', message, [{ path: 'body.slug', message }]);
}

export function createProjectService({
  db,
  limiterFactory,
  sitesDomain,
  now,
}: {
  db: Db;
  limiterFactory: LimiterFactory;
  sitesDomain: string;
  now: () => Date;
}) {
  const createGuard = new Guard(limiterFactory, PROJECT_LIMITS.createUser);
  const slugCheckGuard = new Guard(limiterFactory, PROJECT_LIMITS.slugCheckUser);

  function toProject(row: ProjectRow): Project {
    return {
      id: row.id,
      organizationId: row.organizationId,
      name: row.name,
      slug: row.slug,
      url: `https://${row.slug}.${sitesDomain}`,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /**
   * Why `slug` can't be used by this organization, or null if it can. A slug held after a
   * delete is free for the organization that held it. Never says who has a slug.
   */
  async function unavailableReason(
    executor: DbExecutor,
    scope: TenantScope,
    slug: string,
  ): Promise<SlugUnavailableReason | null> {
    if (!isValidSlug(slug)) return 'invalid';
    if (isReservedSlug(slug)) return 'reserved';
    if (await repo.slugInUse(executor, slug)) return 'taken';
    const reservation = await repo.findSlugReservation(executor, slug);
    if (!reservation) return null;
    if (reservation.reason === 'takedown') return 'reserved';
    const active = reservation.until !== null && reservation.until > now();
    if (active && reservation.organizationId !== scope.organizationId) return 'taken';
    return null;
  }

  return {
    async list(
      org: OrgContext,
      query: PaginationQuery,
    ): Promise<{ data: Project[]; meta: ListMeta }> {
      const { rows, total } = await repo.listProjects(db, org.scope, query);
      return {
        data: rows.map(toProject),
        meta: { page: query.page, pageSize: query.pageSize, total },
      };
    },

    /** A hint for the form; `create` checks again inside its transaction. */
    async checkSlug(
      auth: AuthContext,
      org: OrgContext,
      input: string,
    ): Promise<SlugAvailability> {
      await slugCheckGuard.take(auth.user.id);
      const slug = normalizeSlug(input);
      const reason = await unavailableReason(db, org.scope, slug);
      return reason ? { slug, available: false, reason } : { slug, available: true };
    },

    async create(
      auth: AuthContext,
      org: OrgContext,
      body: CreateProjectBody,
      info: RequestInfo,
    ): Promise<Project> {
      await createGuard.take(auth.user.id);
      try {
        return await db.transaction(async (tx) => {
          const existing = await repo.lockAndCountProjects(tx, org.scope);
          if (existing >= MAX_PROJECTS_PER_ORGANIZATION) {
            throw new AppError(
              409,
              'PROJECT_LIMIT_REACHED',
              `This organization has ${MAX_PROJECTS_PER_ORGANIZATION} projects, the most allowed for now. Delete one to make room.`,
            );
          }
          const reason = await unavailableReason(tx, org.scope, body.slug);
          if (reason) throw slugUnavailable(reason);
          // Reusing this organization's own held slug (or an expired hold): release it.
          await repo.deleteSlugReservation(tx, body.slug);
          const row = await repo.insertProject(tx, org.scope, {
            name: body.name,
            slug: body.slug,
            createdByUserId: auth.user.id,
          });
          await insertAuditLog(tx, {
            action: 'project.created',
            actorUserId: auth.user.id,
            organizationId: org.scope.organizationId,
            targetType: 'project',
            targetId: row.id,
            after: { name: row.name, slug: row.slug },
            ip: info.ip,
            requestId: info.requestId,
          });
          return toProject(row);
        });
      } catch (error) {
        // Two people chose the same free address at the same moment.
        if (isUniqueViolation(error, 'projects_slug_key')) throw slugUnavailable('taken');
        throw error;
      }
    },

    async get(org: OrgContext, projectId: string): Promise<Project> {
      const row = await repo.getProject(db, org.scope, projectId);
      if (!row) throw projectNotFound();
      return toProject(row);
    },

    async rename(
      auth: AuthContext,
      org: OrgContext,
      projectId: string,
      body: UpdateProjectBody,
      info: RequestInfo,
    ): Promise<Project> {
      return db.transaction(async (tx) => {
        const before = await repo.getProject(tx, org.scope, projectId);
        if (!before) throw projectNotFound();
        const row = await repo.renameProject(tx, org.scope, projectId, body.name);
        if (!row) throw projectNotFound();
        await insertAuditLog(tx, {
          action: 'project.updated',
          actorUserId: auth.user.id,
          organizationId: org.scope.organizationId,
          targetType: 'project',
          targetId: row.id,
          before: { name: before.name },
          after: { name: row.name },
          ip: info.ip,
          requestId: info.requestId,
        });
        return toProject(row);
      });
    },

    /** Deletes the project and holds its address for this organization (X-22). */
    async remove(
      auth: AuthContext,
      org: OrgContext,
      projectId: string,
      info: RequestInfo,
    ): Promise<void> {
      await db.transaction(async (tx) => {
        const row = await repo.deleteProject(tx, org.scope, projectId);
        if (!row) throw projectNotFound();
        const until = new Date(now().getTime() + SLUG_HOLD_DAYS * 24 * 60 * 60 * 1000);
        await repo.holdSlug(tx, org.scope, row.slug, until);
        await insertAuditLog(tx, {
          action: 'project.deleted',
          actorUserId: auth.user.id,
          organizationId: org.scope.organizationId,
          targetType: 'project',
          targetId: row.id,
          before: { name: row.name, slug: row.slug },
          after: { slugHeldUntil: until.toISOString() },
          ip: info.ip,
          requestId: info.requestId,
        });
      });
    },
  };
}

export type ProjectService = ReturnType<typeof createProjectService>;

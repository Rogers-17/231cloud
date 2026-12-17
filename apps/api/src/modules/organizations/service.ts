import {
  MAX_OWNED_TEAM_ORGANIZATIONS,
  type CreateOrganizationBody,
  type Member,
  type OrganizationSummary,
  type UpdateOrganizationBody,
} from '@231cloud/contracts/organizations';
import type { ListMeta, PaginationQuery } from '@231cloud/contracts/pagination';
import type { Db } from '@231cloud/db/client';
import { AppError } from '../../errors.ts';
import type { AuthContext } from '../../http/define-route.ts';
import type { RequestInfo } from '../../http/request-info.ts';
import { Guard } from '../../rate-limit/guard.ts';
import type { LimiterFactory } from '../../rate-limit/limiter.ts';
import type { OrgContext } from '../../tenancy/membership.ts';
import { insertAuditLog } from '../audit/repo.ts';
import { ORGANIZATION_LIMITS } from './limits.ts';
import * as repo from './repo.ts';

function toSummary(
  organization: Omit<repo.OrganizationWithRole, 'role'>,
  role: repo.OrganizationWithRole['role'],
): OrganizationSummary {
  return {
    id: organization.id,
    name: organization.name,
    kind: organization.kind,
    status: organization.status,
    role,
    createdAt: organization.createdAt.toISOString(),
  };
}

export function createOrganizationService({
  db,
  limiterFactory,
}: {
  db: Db;
  limiterFactory: LimiterFactory;
}) {
  const createGuard = new Guard(limiterFactory, ORGANIZATION_LIMITS.createUser);

  return {
    async list(
      auth: AuthContext,
      query: PaginationQuery,
    ): Promise<{ data: OrganizationSummary[]; meta: ListMeta }> {
      const { rows, total } = await repo.listForUser(db, auth.user.id, query);
      return {
        data: rows.map((row) => toSummary(row, row.role)),
        meta: { page: query.page, pageSize: query.pageSize, total },
      };
    },

    /** A team organization owned by the caller (ACC-5). */
    async create(
      auth: AuthContext,
      body: CreateOrganizationBody,
      info: RequestInfo,
    ): Promise<OrganizationSummary> {
      if (!auth.user.emailVerifiedAt) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Confirm your email before creating an organization.',
        );
      }
      await createGuard.take(auth.user.id);
      return db.transaction(async (tx) => {
        const owned = await repo.lockAndCountOwnedTeams(tx, auth.user.id);
        if (owned >= MAX_OWNED_TEAM_ORGANIZATIONS) {
          throw new AppError(
            403,
            'FORBIDDEN',
            `You can own up to ${MAX_OWNED_TEAM_ORGANIZATIONS} team organizations.`,
          );
        }
        const organization = await repo.insertTeamOrganization(
          tx,
          body.name,
          auth.user.id,
        );
        await insertAuditLog(tx, {
          action: 'organization.created',
          actorUserId: auth.user.id,
          organizationId: organization.id,
          targetType: 'organization',
          targetId: organization.id,
          after: { name: organization.name, kind: organization.kind },
          ip: info.ip,
          requestId: info.requestId,
        });
        return toSummary(organization, organization.role);
      });
    },

    get(org: OrgContext): OrganizationSummary {
      return toSummary(org.organization, org.role);
    },

    async rename(
      auth: AuthContext,
      org: OrgContext,
      body: UpdateOrganizationBody,
      info: RequestInfo,
    ): Promise<OrganizationSummary> {
      return db.transaction(async (tx) => {
        const organization = await repo.renameOrganization(tx, org.scope, body.name);
        await insertAuditLog(tx, {
          action: 'organization.updated',
          actorUserId: auth.user.id,
          organizationId: organization.id,
          targetType: 'organization',
          targetId: organization.id,
          before: { name: org.organization.name },
          after: { name: organization.name },
          ip: info.ip,
          requestId: info.requestId,
        });
        return toSummary(organization, org.role);
      });
    },

    async members(
      org: OrgContext,
      query: PaginationQuery,
    ): Promise<{ data: Member[]; meta: ListMeta }> {
      const { rows, total } = await repo.listMembers(db, org.scope, query);
      return {
        data: rows.map((row) => ({
          id: row.id,
          user: { id: row.userId, name: row.name, email: row.email },
          role: row.role,
          createdAt: row.createdAt.toISOString(),
        })),
        meta: { page: query.page, pageSize: query.pageSize, total },
      };
    },
  };
}

export type OrganizationService = ReturnType<typeof createOrganizationService>;

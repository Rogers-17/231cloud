import { describe, expect, it } from 'vitest';
import {
  can,
  createOrganizationBody,
  ORGANIZATION_ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  type OrganizationRole,
  type Permission,
} from '../src/organizations.ts';

/** The matrix from docs/DECISIONS.md X-19, written out so a change to it is deliberate. */
const EXPECTED: Record<Permission, OrganizationRole[]> = {
  'organization.read': ['owner', 'admin', 'editor', 'billing'],
  'organization.update': ['owner', 'admin'],
  'organization.delete': ['owner'],
  'members.read': ['owner', 'admin', 'editor', 'billing'],
  'members.manage': ['owner', 'admin'],
  'projects.read': ['owner', 'admin', 'editor', 'billing'],
  'projects.write': ['owner', 'admin', 'editor'],
  'projects.delete': ['owner', 'admin'],
  'domains.manage': ['owner', 'admin'],
  'billing.read': ['owner', 'admin', 'billing'],
  'billing.manage': ['owner', 'billing'],
};

describe('permission matrix', () => {
  it.each(PERMISSIONS)('%s goes to the agreed roles', (permission) => {
    const allowed = ORGANIZATION_ROLES.filter((role) => can(role, permission));
    expect(allowed).toEqual(EXPECTED[permission]);
  });

  it('owners can do everything', () => {
    expect([...ROLE_PERMISSIONS.owner].sort()).toEqual([...PERMISSIONS].sort());
  });

  it('lists no permission twice for a role', () => {
    for (const role of ORGANIZATION_ROLES) {
      const list = ROLE_PERMISSIONS[role];
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe('organization bodies', () => {
  it('trims the name and allows 1–100 characters', () => {
    expect(createOrganizationBody.parse({ name: '  Sample: Choir  ' })).toEqual({
      name: 'Sample: Choir',
    });
    expect(createOrganizationBody.safeParse({ name: '   ' }).success).toBe(false);
    expect(createOrganizationBody.safeParse({ name: 'x'.repeat(101) }).success).toBe(
      false,
    );
    expect(createOrganizationBody.safeParse({ name: 'x'.repeat(100) }).success).toBe(
      true,
    );
  });

  it('rejects unknown fields', () => {
    expect(
      createOrganizationBody.safeParse({ name: 'A', kind: 'personal' }).success,
    ).toBe(false);
  });
});

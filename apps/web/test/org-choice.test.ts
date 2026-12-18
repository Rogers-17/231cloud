import { describe, expect, it } from 'vitest';
import { chooseOrganization } from '@/lib/org-choice';

const PERSONAL = '0190a1b2-0000-7000-8000-000000000001';
const TEAM = '0190a1b2-0000-7000-8000-000000000002';
const orgs = [{ id: PERSONAL }, { id: TEAM }];

describe('chooseOrganization', () => {
  it('opens the last organization used', () => {
    expect(chooseOrganization(orgs, TEAM, PERSONAL)).toBe(TEAM);
  });

  it('falls back to the personal organization when the last one is gone', () => {
    expect(
      chooseOrganization(orgs, '0190a1b2-0000-7000-8000-00000000dead', PERSONAL),
    ).toBe(PERSONAL);
    expect(chooseOrganization(orgs, null, PERSONAL)).toBe(PERSONAL);
  });
});

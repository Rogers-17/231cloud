import { describe, expect, it } from 'vitest';
import { normalizePhone, updateProfileBody } from '../src/profile.ts';

describe('normalizePhone', () => {
  it.each([
    ['+231 77 000 0000', '+231770000000'],
    ['0770 000 000', '+231770000000'],
    ['0886-123-456', '+231886123456'],
    ['00231 77 000 0000', '+231770000000'],
    ['+1 (202) 555-0143', '+12025550143'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(['12345', '+0 770 000 000', 'call me', '+231'])('rejects %s', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('updateProfileBody', () => {
  it('needs at least one field and knows real time zones', () => {
    expect(updateProfileBody.safeParse({}).success).toBe(false);
    expect(updateProfileBody.safeParse({ timeZone: 'Africa/Monrovia' }).success).toBe(
      true,
    );
    expect(updateProfileBody.safeParse({ timeZone: 'Africa/Gotham' }).success).toBe(
      false,
    );
  });
});

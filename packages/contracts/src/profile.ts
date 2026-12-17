import { z } from 'zod';
import { personNameSchema } from './auth.ts';

const E164 = /^\+[1-9][0-9]{7,14}$/;

/**
 * Normalises a phone number to E.164. Spaces, dashes, dots and brackets are ignored;
 * `00…` becomes `+…`; a local Liberian number starting with `0` becomes `+231…`.
 * Returns null when the result isn't a valid E.164 number.
 */
export function normalizePhone(input: string): string | null {
  let value = input.replace(/[\s().-]/g, '');
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  else if (value.startsWith('0')) value = `+231${value.slice(1)}`;
  return E164.test(value) ? value : null;
}

export const phoneSchema = z
  .string()
  .max(32, 'Enter a phone number like +231 77 000 0000.')
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (phone) return phone;
    ctx.addIssue({
      code: 'custom',
      message: 'Enter a phone number like +231 77 000 0000.',
    });
    return z.NEVER;
  });

const TIME_ZONES = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC']);

export const timeZoneSchema = z
  .string()
  .max(64)
  .refine((tz) => TIME_ZONES.has(tz), 'Choose a time zone from the list.');

/** `PATCH /me`. `phone: null` removes the number. At least one field. */
export const updateProfileBody = z
  .strictObject({
    name: personNameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    timeZone: timeZoneSchema.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'Change at least one field.');
export type UpdateProfileBody = z.infer<typeof updateProfileBody>;

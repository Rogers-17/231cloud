import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const emailSchema = z
  .string()
  .trim()
  .max(254, 'Use at most 254 characters.')
  .pipe(z.email('Enter a valid email address.'));

/** New passwords (sign-up, reset). Used exactly as typed: no trimming. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`);

export const personNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your name.')
  .max(100, 'Use at most 100 characters.');

/** Random 32-byte token, base64url (43 characters). */
export const emailLinkTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, 'Invalid link.');

export const registerBody = z.strictObject({
  name: personNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterBody = z.infer<typeof registerBody>;

/** Sign-in doesn't apply the password rules (they would hint at the policy); only a bound. */
export const loginBody = z.strictObject({
  email: z.string().trim().min(1, 'Enter your email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(1024),
});
export type LoginBody = z.infer<typeof loginBody>;

export const verifyEmailBody = z.strictObject({ token: emailLinkTokenSchema });
export const passwordResetBody = z.strictObject({ email: emailSchema });
export const passwordResetConfirmBody = z.strictObject({
  token: emailLinkTokenSchema,
  password: newPasswordSchema,
});

export const checkEmailSchema = z
  .object({ status: z.literal('check_email') })
  .meta({ id: 'CheckEmail' });
export const emailVerifiedSchema = z
  .object({ emailVerified: z.literal(true) })
  .meta({ id: 'EmailVerified' });
export const passwordResetDoneSchema = z
  .object({ passwordReset: z.literal(true) })
  .meta({ id: 'PasswordResetDone' });

export const meSchema = z
  .object({
    user: z.object({
      id: z.uuid(),
      email: z.string(),
      name: z.string(),
      phone: z.string().nullable(),
      timeZone: z.string(),
      emailVerified: z.boolean(),
      createdAt: z.iso.datetime(),
    }),
    personalOrganizationId: z.uuid(),
    /** Send back as `X-CSRF-Token` on every POST, PUT, PATCH and DELETE. */
    csrfToken: z.string(),
  })
  .meta({ id: 'Me' });
export type Me = z.infer<typeof meSchema>;

export const sessionSummarySchema = z
  .object({
    id: z.uuid(),
    current: z.boolean(),
    userAgent: z.string().nullable(),
    ip: z.string().nullable(),
    createdAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime(),
  })
  .meta({ id: 'SessionSummary' });
export type SessionSummary = z.infer<typeof sessionSummarySchema>;

import {
  checkEmailSchema,
  emailVerifiedSchema,
  loginBody,
  meSchema,
  passwordResetBody,
  passwordResetConfirmBody,
  passwordResetDoneSchema,
  registerBody,
  verifyEmailBody,
} from '@231cloud/contracts/auth';
import { z } from 'zod';
import { clearSessionCookie, setSessionCookie } from '../../auth/cookies.ts';
import type { ApiRouter } from '../../http/define-route.ts';
import { requestInfo } from '../../http/request-info.ts';
import type { AuthService } from './service.ts';

const tags = ['auth'];

export function registerAuthRoutes(api: ApiRouter, auth: AuthService): void {
  api.route({
    method: 'post',
    path: '/auth/register',
    summary: 'Create an account (always answers "check your email")',
    tags,
    request: { body: registerBody },
    response: { schema: checkEmailSchema, statuses: { 202: 'Check your email' } },
    handler: async ({ body, req, res }) => {
      await auth.register(body, requestInfo(req, res));
      return { data: { status: 'check_email' as const } };
    },
  });

  api.route({
    method: 'post',
    path: '/auth/login',
    summary: 'Sign in; sets the __Host-sid cookie',
    tags,
    request: { body: loginBody },
    response: { schema: meSchema, statuses: { 200: 'Signed in' } },
    handler: async ({ body, req, res }) => {
      const result = await auth.login(body, requestInfo(req, res));
      setSessionCookie(res, result.token, result.maxAgeSeconds);
      return { data: result.me };
    },
  });

  api.route({
    method: 'post',
    path: '/auth/logout',
    summary: 'Sign out of this session',
    tags,
    auth: 'optional',
    response: { schema: z.null(), statuses: { 204: 'Signed out' } },
    handler: async ({ auth: session, req, res }) => {
      await auth.logout(session, requestInfo(req, res));
      clearSessionCookie(res);
      return { status: 204, data: null };
    },
  });

  api.route({
    method: 'post',
    path: '/auth/verify-email',
    summary: 'Confirm an email address with the token from the link',
    tags,
    request: { body: verifyEmailBody },
    response: { schema: emailVerifiedSchema, statuses: { 200: 'Email verified' } },
    handler: async ({ body, req, res }) => {
      await auth.verifyEmail(body.token, requestInfo(req, res));
      return { data: { emailVerified: true as const } };
    },
  });

  api.route({
    method: 'post',
    path: '/auth/verify-email/resend',
    summary: 'Send the verification email again',
    tags,
    auth: 'required',
    response: {
      schema: z.union([checkEmailSchema, emailVerifiedSchema]),
      statuses: { 202: 'Check your email', 200: 'Already verified' },
    },
    handler: async ({ auth: session }) =>
      (await auth.resendVerification(session))
        ? { status: 202, data: { status: 'check_email' as const } }
        : { status: 200, data: { emailVerified: true as const } },
  });

  api.route({
    method: 'post',
    path: '/auth/password-reset',
    summary: 'Email a password reset link (always answers "check your email")',
    tags,
    request: { body: passwordResetBody },
    response: { schema: checkEmailSchema, statuses: { 202: 'Check your email' } },
    handler: async ({ body, req, res }) => {
      await auth.requestPasswordReset(body.email, requestInfo(req, res));
      return { data: { status: 'check_email' as const } };
    },
  });

  api.route({
    method: 'post',
    path: '/auth/password-reset/confirm',
    summary: 'Set a new password with the token from the link; signs out every session',
    tags,
    request: { body: passwordResetConfirmBody },
    response: { schema: passwordResetDoneSchema, statuses: { 200: 'Password changed' } },
    handler: async ({ body, req, res }) => {
      await auth.confirmPasswordReset(body, requestInfo(req, res));
      return { data: { passwordReset: true as const } };
    },
  });
}

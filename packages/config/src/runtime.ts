import { z } from 'zod';
import {
  envString,
  isPlaceholder,
  logLevelSchema,
  nodeEnvSchema,
  parseEnv,
} from './env.ts';

/**
 * Settings shared by the API and the worker. Production refuses mocks, local drivers and
 * placeholder secrets, so a misconfigured deploy fails at start-up instead of taking fake
 * payments (docs/SECURITY.md, docs/CONVENTIONS.md §7).
 */
export const runtimeEnvSchema = z
  .object({
    NODE_ENV: nodeEnvSchema,
    LOG_LEVEL: logLevelSchema,
    /** Where people use the web app: email links and the Origin check. */
    APP_URL: z.url().default('http://localhost:3000'),
    DATABASE_URL: envString.required.refine(
      (v) => /^postgres(ql)?:\/\//.test(v),
      'must be a postgres:// URL',
    ),
    SESSION_SECRET: envString.optional,
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('.data/storage'),
    MAIL_DRIVER: z.enum(['file', 'ses']).default('file'),
    MAIL_LOCAL_DIR: z.string().default('.data/mail'),
    AI_PROVIDER: z.enum(['mock', 'gemini']).default('mock'),
    GEMINI_API_KEY: envString.optional,
    GEMINI_MODEL: z.string().default('gemini-4-hydrogen'),
    PAYMENT_MODE: z.enum(['mock', 'test', 'live']).default('mock'),
    WINAGGREGATOR_BASE_URL: z.url().default('https://winaggregator.com/api/v1'),
    WINAGGREGATOR_API_KEY: envString.optional,
    WINAGGREGATOR_WEBHOOK_SECRET: envString.optional,
    REGISTRAR_MODE: z.enum(['mock', 'route53']).default('mock'),
  })
  .superRefine((env, ctx) => {
    const fail = (variable: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [variable], message });

    if (env.AI_PROVIDER === 'gemini' && isPlaceholder(env.GEMINI_API_KEY)) {
      fail('GEMINI_API_KEY', 'is required when AI_PROVIDER=gemini');
    }
    if (env.PAYMENT_MODE !== 'mock') {
      const prefix = env.PAYMENT_MODE === 'live' ? 'wk_live_' : 'wk_test_';
      if (!env.WINAGGREGATOR_API_KEY?.startsWith(prefix)) {
        fail(
          'WINAGGREGATOR_API_KEY',
          `must start with ${prefix} when PAYMENT_MODE=${env.PAYMENT_MODE}`,
        );
      }
      if (isPlaceholder(env.WINAGGREGATOR_WEBHOOK_SECRET)) {
        fail(
          'WINAGGREGATOR_WEBHOOK_SECRET',
          `is required when PAYMENT_MODE=${env.PAYMENT_MODE}`,
        );
      }
    }

    if (env.NODE_ENV !== 'production') return;
    const notInProduction: [string, string, string][] = [
      ['PAYMENT_MODE', env.PAYMENT_MODE, 'mock'],
      ['AI_PROVIDER', env.AI_PROVIDER, 'mock'],
      ['STORAGE_DRIVER', env.STORAGE_DRIVER, 'local'],
      ['MAIL_DRIVER', env.MAIL_DRIVER, 'file'],
      ['REGISTRAR_MODE', env.REGISTRAR_MODE, 'mock'],
    ];
    for (const [variable, value, forbidden] of notInProduction) {
      if (value === forbidden)
        fail(variable, `must not be "${forbidden}" when NODE_ENV=production`);
    }
    if (!env.APP_URL.startsWith('https://')) {
      fail('APP_URL', 'must start with https:// when NODE_ENV=production');
    }
    if (isPlaceholder(env.SESSION_SECRET) || (env.SESSION_SECRET ?? '').length < 32) {
      fail(
        'SESSION_SECRET',
        'must be a random value of at least 32 characters in production',
      );
    }
  });

export type RuntimeEnv = z.infer<typeof runtimeEnvSchema>;

export function loadRuntimeEnv(
  env: Record<string, string | undefined> = process.env,
): RuntimeEnv {
  return parseEnv(runtimeEnvSchema, env);
}

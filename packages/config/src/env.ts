import { z } from 'zod';

/** Thrown when configuration is invalid. The message names variables, never their values. */
export class ConfigError extends Error {
  readonly variables: string[];

  constructor(problems: { variable: string; reason: string }[]) {
    super(
      `Invalid configuration:\n${problems.map((p) => `  - ${p.variable}: ${p.reason}`).join('\n')}`,
    );
    this.name = 'ConfigError';
    this.variables = problems.map((p) => p.variable);
  }
}

const PLACEHOLDER_PATTERN = /change-me|placeholder|^x+$|^todo$/i;

/** True for empty strings and the placeholder values used in `.env.example`. */
export function isPlaceholder(value: string | undefined): boolean {
  return value === undefined || value.trim() === '' || PLACEHOLDER_PATTERN.test(value);
}

/** Empty strings in the environment mean "not set". */
const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : v.trim()));

export const envString = {
  optional: optionalString,
  required: z.string().trim().min(1, 'is required'),
};

/**
 * Parses `env` with `schema`. Errors list each variable and the reason; values are never
 * included, so secrets can't leak into logs.
 */
export function parseEnv<S extends z.ZodType>(
  schema: S,
  env: Record<string, string | undefined>,
): z.output<S> {
  const result = schema.safeParse(env);
  if (result.success) return result.data;
  throw new ConfigError(
    result.error.issues.map((issue) => ({
      variable: issue.path.map(String).join('.') || '(root)',
      reason: issue.code === 'invalid_type' ? 'is required' : issue.message,
    })),
  );
}

export const nodeEnvSchema = z
  .enum(['development', 'test', 'production'])
  .default('development');
export type NodeEnv = z.infer<typeof nodeEnvSchema>;

export const logLevelSchema = z
  .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
  .default('info');

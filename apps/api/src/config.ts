import { z } from 'zod';
import { parseEnv } from '@231cloud/config/env';
import { runtimeEnvSchema } from '@231cloud/config/runtime';

const apiEnvSchema = runtimeEnvSchema.and(
  z.object({
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    // 127.0.0.1 locally; 0.0.0.0 in a container behind the load balancer (Phase 2).
    API_HOST: z.union([z.ipv4(), z.literal('localhost')]).default('127.0.0.1'),
  }),
);

export type ApiConfig = z.infer<typeof apiEnvSchema>;

export function loadApiConfig(
  env: Record<string, string | undefined> = process.env,
): ApiConfig {
  return parseEnv(apiEnvSchema, env);
}

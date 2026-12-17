import { z } from 'zod';
import { parseEnv } from '@231cloud/config/env';
import { runtimeEnvSchema } from '@231cloud/config/runtime';

const apiEnvSchema = runtimeEnvSchema.and(
  z.object({
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    // 127.0.0.1 locally; 0.0.0.0 in a container behind the load balancer (Phase 2).
    API_HOST: z.union([z.ipv4(), z.literal('localhost')]).default('127.0.0.1'),
    // Proxies in front of the API whose X-Forwarded-For is trusted for the client IP.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  }),
);

export type ApiConfig = z.infer<typeof apiEnvSchema>;

export function loadApiConfig(
  env: Record<string, string | undefined> = process.env,
): ApiConfig {
  return parseEnv(apiEnvSchema, env);
}

import { loadRuntimeEnv, type RuntimeEnv } from '@231cloud/config/runtime';

export type WorkerConfig = RuntimeEnv;

export function loadWorkerConfig(
  env: Record<string, string | undefined> = process.env,
): WorkerConfig {
  return loadRuntimeEnv(env);
}

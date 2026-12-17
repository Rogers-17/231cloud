import { describe, expect, it } from 'vitest';
import { ConfigError } from '../src/env.ts';
import { loadRuntimeEnv } from '../src/runtime.ts';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5433/db' };

function errorOf(env: Record<string, string>): ConfigError {
  try {
    loadRuntimeEnv(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('expected a ConfigError');
}

describe('loadRuntimeEnv', () => {
  it('uses safe development defaults', () => {
    const env = loadRuntimeEnv(base);
    expect(env.NODE_ENV).toBe('development');
    expect(env.PAYMENT_MODE).toBe('mock');
    expect(env.AI_PROVIDER).toBe('mock');
    expect(env.GEMINI_MODEL).toBe('gemini-4-hydrogen');
  });

  it('requires DATABASE_URL', () => {
    expect(errorOf({}).variables).toContain('DATABASE_URL');
  });

  it('refuses mock payments in production and names the variable', () => {
    const error = errorOf({ ...base, NODE_ENV: 'production', PAYMENT_MODE: 'mock' });
    expect(error.variables).toEqual(
      expect.arrayContaining([
        'PAYMENT_MODE',
        'AI_PROVIDER',
        'STORAGE_DRIVER',
        'MAIL_DRIVER',
        'REGISTRAR_MODE',
        'SESSION_SECRET',
      ]),
    );
    expect(error.message).toContain(
      'PAYMENT_MODE: must not be "mock" when NODE_ENV=production',
    );
  });

  it('accepts a complete production configuration', () => {
    const env = loadRuntimeEnv({
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://app.231cloud.online',
      SESSION_SECRET: 'q'.repeat(20) + 'Z7k2mP9xL4vB8nR1sT6w',
      STORAGE_DRIVER: 's3',
      MAIL_DRIVER: 'ses',
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'AIza-test-key-value',
      PAYMENT_MODE: 'live',
      WINAGGREGATOR_API_KEY: 'wk_live_abc123',
      WINAGGREGATOR_WEBHOOK_SECRET: 'whsec-real-value',
      REGISTRAR_MODE: 'route53',
    });
    expect(env.PAYMENT_MODE).toBe('live');
  });

  it('requires https for APP_URL in production', () => {
    const error = errorOf({
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'http://app.231cloud.online',
    });
    expect(error.message).toContain(
      'APP_URL: must start with https:// when NODE_ENV=production',
    );
  });

  it('rejects a test key in live mode and never prints it', () => {
    const error = errorOf({
      ...base,
      PAYMENT_MODE: 'live',
      WINAGGREGATOR_API_KEY: 'wk_test_secret999',
      WINAGGREGATOR_WEBHOOK_SECRET: 'whsec-real-value',
    });
    expect(error.variables).toEqual(['WINAGGREGATOR_API_KEY']);
    expect(error.message).not.toContain('secret999');
  });

  it('requires a Gemini key when the Gemini provider is on', () => {
    expect(errorOf({ ...base, AI_PROVIDER: 'gemini' }).variables).toEqual([
      'GEMINI_API_KEY',
    ]);
  });
});

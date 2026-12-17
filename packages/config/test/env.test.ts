import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ConfigError, envString, isPlaceholder, parseEnv } from '../src/env.ts';

describe('parseEnv', () => {
  const schema = z.object({ SECRET_KEY: envString.required, PORT: z.coerce.number() });

  it('returns typed values', () => {
    expect(parseEnv(schema, { SECRET_KEY: 'abc', PORT: '4000' })).toEqual({
      SECRET_KEY: 'abc',
      PORT: 4000,
    });
  });

  it('names the variable but never prints its value', () => {
    let error: unknown;
    try {
      parseEnv(schema, { SECRET_KEY: '', PORT: 'super-secret-value' });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ConfigError);
    const message = (error as ConfigError).message;
    expect(message).toContain('SECRET_KEY');
    expect(message).toContain('PORT');
    expect(message).not.toContain('super-secret-value');
  });
});

describe('isPlaceholder', () => {
  it.each(['', '  ', 'change-me-to-64-random-characters', undefined])(
    '%s is a placeholder',
    (v) => {
      expect(isPlaceholder(v)).toBe(true);
    },
  );

  it('accepts a real-looking value', () => {
    expect(isPlaceholder('k3v9aZ0q-Real-Random-Value')).toBe(false);
  });
});

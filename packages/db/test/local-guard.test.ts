import { describe, expect, it } from 'vitest';
import { assertLocalDatabaseUrl } from '../src/local-guard.ts';

describe('assertLocalDatabaseUrl', () => {
  it.each(['postgres://u:p@localhost:5433/db', 'postgres://u:p@127.0.0.1:5433/db'])(
    'accepts %s',
    (url) => {
      expect(assertLocalDatabaseUrl(url).port).toBe('5433');
    },
  );

  it.each([
    'postgres://u:p@prod.abc.eu-west-1.rds.amazonaws.com:5432/db',
    'postgres://u:p@localhost.evil.com/db',
    'not a url',
  ])('refuses %s', (url) => {
    expect(() => assertLocalDatabaseUrl(url)).toThrow();
  });
});

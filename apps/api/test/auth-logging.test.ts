import { Writable } from 'node:stream';
import { issueEmailToken } from '@231cloud/db/tokens';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger.ts';
import {
  createTestUser,
  testApp,
  testDb,
  TEST_PASSWORD,
  uniqueEmail,
} from './helpers.ts';

describe('logs never contain secrets', () => {
  it('redacts passwords, tokens, cookies and CSRF tokens across a full account run', async () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const { app } = testApp({ logger: createLogger('trace', sink) });
    const secrets: string[] = [TEST_PASSWORD, 'a different long password'];

    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Log Test', email: uniqueEmail('log'), password: TEST_PASSWORD });
    const user = await createTestUser();
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'a different long password' });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD });
    const cookie =
      String((login.headers['set-cookie'] as unknown as string[])[0]).split(';')[0] ?? '';
    secrets.push(cookie.split('=')[1] ?? '', login.body.data.csrfToken);
    await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', login.body.data.csrfToken)
      .send({ name: 'Renamed' });
    const token = await issueEmailToken(testDb(), {
      userId: user.id,
      purpose: 'reset_password',
      email: user.email,
    });
    secrets.push(token);
    await request(app)
      .post('/api/v1/auth/password-reset/confirm')
      .send({ token, password: 'yet another long password' });
    secrets.push('yet another long password');

    const output = lines.join('');
    expect(output).toContain('request completed');
    for (const secret of secrets) {
      expect(secret.length).toBeGreaterThan(8);
      expect(output).not.toContain(secret);
    }
    expect(output).not.toContain('$argon2');
    expect(output).toContain('[redacted]');
  });
});

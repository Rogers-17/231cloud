import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FileMailer } from '../src/mail/file.ts';
import { LocalObjectStorage } from '../src/storage/local.ts';

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), '231cloud-providers-'));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('LocalObjectStorage', () => {
  it('stores, reads and deletes an object', async () => {
    const storage = new LocalObjectStorage(path.join(dir, 'storage'));
    const key = 'd/0193f1d2/index.html';
    await storage.put(key, new TextEncoder().encode('<h1>Hi</h1>'), 'text/html');
    expect(await storage.exists(key)).toBe(true);
    expect(new TextDecoder().decode((await storage.get(key)) ?? new Uint8Array())).toBe(
      '<h1>Hi</h1>',
    );
    await storage.delete(key);
    expect(await storage.get(key)).toBeNull();
  });

  it.each(['../escape.txt', '/etc/passwd', 'a/../../b', 'a\\b', ''])(
    'rejects unsafe key %j',
    async (key) => {
      const storage = new LocalObjectStorage(path.join(dir, 'storage'));
      await expect(storage.put(key, new Uint8Array(), 'text/plain')).rejects.toThrow(
        'Invalid storage key',
      );
    },
  );
});

describe('FileMailer', () => {
  it('writes an .eml file and strips header injection', async () => {
    const mailDir = path.join(dir, 'mail');
    const mailer = new FileMailer(mailDir);
    await mailer.send({
      to: 'kollie@example.com\r\nBcc: evil@example.com',
      subject: 'Your site is live',
      text: 'Hello',
    });
    const files = await readdir(mailDir);
    expect(files).toHaveLength(1);
    const content = await readFile(path.join(mailDir, files[0] ?? ''), 'utf8');
    expect(content).toContain('Subject: Your site is live');
    expect(content).not.toMatch(/^Bcc:/m);
  });
});

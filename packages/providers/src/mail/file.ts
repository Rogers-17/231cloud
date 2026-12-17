import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { MailMessage, Mailer } from './types.ts';

const FROM = '231Cloud <no-reply@231cloud.online>';

function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, ' ');
}

/** Development driver: writes each email to `<dir>/<timestamp>-<id>.eml`. Sends nothing. */
export class FileMailer implements Mailer {
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
  }

  async send(message: MailMessage): Promise<{ id: string }> {
    const id = randomUUID();
    await mkdir(this.dir, { recursive: true });
    const eml = [
      `From: ${FROM}`,
      `To: ${headerSafe(message.to)}`,
      `Subject: ${headerSafe(message.subject)}`,
      `Message-ID: <${id}@local.231cloud>`,
      `Date: ${new Date().toUTCString()}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      message.text,
      '',
    ].join('\r\n');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await writeFile(path.join(this.dir, `${stamp}-${id}.eml`), eml, 'utf8');
    return { id };
  }
}

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileMailer } from '@231cloud/providers/mail/file';
import type { Mailer } from '@231cloud/providers/mail/types';
import type { WorkerConfig } from './config.ts';

/** Repository root: relative paths in `.env` (e.g. `.data/mail`) are relative to it. */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export function createMailer(
  config: Pick<WorkerConfig, 'MAIL_DRIVER' | 'MAIL_LOCAL_DIR'>,
): Mailer {
  if (config.MAIL_DRIVER === 'file') {
    return new FileMailer(path.resolve(ROOT, config.MAIL_LOCAL_DIR));
  }
  // SES arrives with the AWS setup (Phase 2, D-13). Fail at start-up, not at the first email.
  throw new Error('MAIL_DRIVER=ses is not implemented yet: use MAIL_DRIVER=file');
}
